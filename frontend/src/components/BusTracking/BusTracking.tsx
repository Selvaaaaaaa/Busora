// BusTracking.tsx — Improved dashboard matching the screenshot layout
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, Navigation } from 'lucide-react';
import { busAPI, routeAPI, reverseGeocodeAPI, busLocationAPI } from '../../lib/api';
import { Route, User } from '../../types';
import LiveBusMap from './LiveBusMap';
import MobileBusMap from './MobileBusMap';
import { useEtaCardData } from './useEtaCardData';
import { useBusLocationWebSocket } from '../../lib/useBusLocationWebSocket';
import { BUS_ACTIVE_THRESHOLD_MS, WS_BASE_URL } from '../../config';

// ─── Types ───────────────────────────────────────────────────────────────────

type RealtimeLocation = {
  bus_id?: string;
  id?: string;
  latitude?: number;
  longitude?: number;
  speed?: number;
  timestamp?: number | string | null;
  driver_id?: string;
};

// ─── Utilities ───────────────────────────────────────────────────────────────

function normalizeTimestampMs(timestamp: RealtimeLocation['timestamp']): number | null {
  if (timestamp == null) return null;
  if (typeof timestamp === 'number') {
    return Math.abs(timestamp) < 100_000_000_000 ? timestamp * 1000 : timestamp;
  }
  const text = String(timestamp).trim();
  if (!text) return null;
  if (/^\d+$/.test(text)) {
    const value = Number(text);
    return Math.abs(value) < 100_000_000_000 ? value * 1000 : value;
  }
  const parsed = Date.parse(text);
  return Number.isNaN(parsed) ? null : parsed;
}

function computeHeartbeatStatus(timestamp: RealtimeLocation['timestamp'], nowMs: number): 'active' | 'inactive' {
  const normalized = normalizeTimestampMs(timestamp);
  if (normalized == null) return 'inactive';
  return nowMs - normalized <= BUS_ACTIVE_THRESHOLD_MS ? 'active' : 'inactive';
}

async function reverseGeocode(lat: number, lon: number): Promise<string | null> {
  if (!lat || !lon) return null;
  try {
    const data = await reverseGeocodeAPI.getAddress(lat, lon);
    if (data.address) {
      const name =
        data.address.bus_station ||
        data.address.suburb ||
        data.address.town ||
        data.address.city ||
        data.address.village ||
        '';
      let district = data.address.county || data.address.state_district || '';
      const state = data.address.state || '';
      const country = data.address.country || '';
      if (name && district && name.toLowerCase() === district.toLowerCase()) {
        district = '';
      }
      return [name, district, state, country].filter(Boolean).join(', ');
    }
    return data.display_name;
  } catch {
    return null;
  }
}

function formatStopLabel(stop: unknown): string {
  if (typeof stop === 'string') return stop;
  if (stop && typeof stop === 'object') {
    const maybeStop = stop as {
      name?: string;
      latitude?: number;
      longitude?: number;
      lat?: number;
      lng?: number;
    };
    if (maybeStop.name) return maybeStop.name;
    const lat = typeof maybeStop.latitude === 'number' ? maybeStop.latitude : maybeStop.lat;
    const lng = typeof maybeStop.longitude === 'number' ? maybeStop.longitude : maybeStop.lng;
    if (typeof lat === 'number' && typeof lng === 'number') {
      return `${lat}, ${lng}`;
    }
  }
  return '';
}

function getDriverDisplayName(driver?: User | null, bus?: any): string {
  if (driver) {
    const name = [driver.firstName, driver.lastName].filter(Boolean).join(' ');
    if (name) return name;
  }
  const busDriver = bus?.driver;
  if (busDriver) {
    const name = busDriver.name || [busDriver.firstName, busDriver.lastName].filter(Boolean).join(' ');
    if (name) return name;
  }
  return bus?.driverName || bus?.driver_name || '';
}

function getBusDisplayLabel(bus?: { busNumber?: string; number?: string } | null): string {
  return bus?.busNumber?.trim() || bus?.number?.trim() || '-';
}

function useIsMobile(breakpointPx = 768): boolean {
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < breakpointPx;
  });
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setIsMobile(window.innerWidth < breakpointPx);
    window.addEventListener('resize', onResize);
    onResize();
    return () => window.removeEventListener('resize', onResize);
  }, [breakpointPx]);
  return isMobile;
}

// ─── Main Component ───────────────────────────────────────────────────────────

const BusTrackingDashboard: React.FC = () => {
  const { t } = useTranslation();
  const TRACKING_DEBUG = import.meta.env.VITE_TRACKING_DEBUG === 'true';

  const [buses, setBuses] = useState<any[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string>('all');
  const [selectedBusId, setSelectedBusId] = useState<string>('');
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [followSelectedBus, setFollowSelectedBus] = useState(true);
  const [realtimeLocationsByBusId, setRealtimeLocationsByBusId] = useState<Record<string, RealtimeLocation>>({});
  const [heartbeatNowMs, setHeartbeatNowMs] = useState(() => Date.now());
  const isMobile = useIsMobile();

  const selectedBusForWs = buses.find((bus) => String(bus.id) === String(selectedBusId));
  const liveBusLocation = useBusLocationWebSocket(selectedBusId, WS_BASE_URL, {
    busNumber: getBusDisplayLabel(selectedBusForWs),
  });

  // ── Data Fetching ──────────────────────────────────────────────────────────

  const fetchDashboardData = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setLoadError(false);
    try {
      const [busList, routeList] = await Promise.all([
        busAPI.getBuses({ forceRefresh, maxResults: 50 }),
        routeAPI.getRoutes({ forceRefresh, maxResults: 50 }),
      ]);
      setBuses(busList);
      setRoutes(routeList);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchDashboardData(false); }, [fetchDashboardData]);

  // ── Realtime locations polling ─────────────────────────────────────────────

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let failureCount = 0;
    const baseDelayMs = 30000;
    const maxDelayMs = 60000;
    // A socket for one bus cannot refresh the rest of the fleet.
    const candidateBusIds = buses.map(bus => String(bus.id || '').trim()).filter(Boolean).slice(0, 50);

    const fetchRealtimeLocations = async (): Promise<void> => {
      if (candidateBusIds.length === 0) {
        timer = setTimeout(fetchRealtimeLocations, baseDelayMs);
        return;
      }
      try {
        const locations = await busLocationAPI.getAllLocations({ maxResults: candidateBusIds.length, busIds: candidateBusIds });
        if (cancelled) return;
        const nextLocations: Record<string, RealtimeLocation> = (locations || []).reduce((acc: Record<string, RealtimeLocation>, location: RealtimeLocation) => {
          const key = String(location.bus_id || location.id || '');
          if (key) acc[key] = location;
          return acc;
        }, {});
        setRealtimeLocationsByBusId(prev => {
          const merged = { ...prev };
          for (const [id, fix] of Object.entries(nextLocations)) {
            if ((normalizeTimestampMs(fix.timestamp) ?? 0) >= (normalizeTimestampMs(prev[id]?.timestamp) ?? 0)) merged[id] = fix;
          }
          return merged;
        });
        failureCount = 0;
      } catch {
        failureCount += 1;
      } finally {
        if (!cancelled) {
          const jitter = Math.floor(Math.random() * 500);
          const nextDelay = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, Math.min(failureCount, 3))) + jitter;
          timer = setTimeout(fetchRealtimeLocations, nextDelay);
        }
      }
    };

    fetchRealtimeLocations();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [buses]);

  useEffect(() => {
    if (!selectedBusId || liveBusLocation?.latitude == null || liveBusLocation.longitude == null) return;
    setRealtimeLocationsByBusId(prev => (normalizeTimestampMs(prev[selectedBusId]?.timestamp) ?? 0) >
      (normalizeTimestampMs(liveBusLocation.timestamp) ?? 0) ? prev : ({
      ...prev,
      [String(selectedBusId)]: {
        bus_id: String(selectedBusId),
        id: String(selectedBusId),
        latitude: liveBusLocation.latitude,
        longitude: liveBusLocation.longitude,
        speed: liveBusLocation.speed,
        timestamp: liveBusLocation.timestamp,
      },
    }));
  }, [liveBusLocation?.latitude, liveBusLocation?.longitude, liveBusLocation?.speed, liveBusLocation?.timestamp, selectedBusId]);

  useEffect(() => {
    const interval = setInterval(() => setHeartbeatNowMs(Date.now()), 5000);
    return () => clearInterval(interval);
  }, []);

  // ── Computed data ──────────────────────────────────────────────────────────

  const trackedBuses = buses.map((bus) => {
    const realtimeLocation = realtimeLocationsByBusId[String(bus.id)] || null;
    const normalizedTimestamp = normalizeTimestampMs(realtimeLocation?.timestamp);
    const computedStatus = computeHeartbeatStatus(realtimeLocation?.timestamp, heartbeatNowMs);
    const ageSeconds = normalizedTimestamp == null
      ? null
      : Math.max(0, Math.floor((heartbeatNowMs - normalizedTimestamp) / 1000));
    return { ...bus, status: computedStatus, realtimeLocation, heartbeatTimestamp: normalizedTimestamp, heartbeatAgeSeconds: ageSeconds };
  });

  const busesForSelectedRoute = selectedRouteId !== 'all'
    ? trackedBuses.filter((b) => b.routeIds && b.routeIds.includes(selectedRouteId))
    : [];

  const selectedRoute = routes.find((r) => {
    if (selectedRouteId !== 'all') return r.id === selectedRouteId;
    const busRouteId = trackedBuses.find((b) => b.id === selectedBusId)?.routeIds?.[0];
    return r.id === busRouteId;
  }) || null;

  const selectedBus = trackedBuses.find((b) => b.id === selectedBusId) || null;
  const selectedDriver = selectedBus?.driver ?? null;

  // Debug logging
  useEffect(() => {
    if (!TRACKING_DEBUG) return;
    trackedBuses.forEach((bus) => {
      const realtimeEntry = bus.realtimeLocation || null;
      console.debug('[BusTracking] heartbeat status:', {
        bus_id: bus.id,
        busNumber: getBusDisplayLabel(bus),
        realtime_entry_timestamp: realtimeEntry?.timestamp ?? null,
        normalized_timestamp: bus.heartbeatTimestamp,
        ageSeconds: bus.heartbeatAgeSeconds,
        computedStatus: bus.status,
      });
    });
  }, [TRACKING_DEBUG, trackedBuses]);

  useEffect(() => { setSelectedBusId(''); }, [selectedRouteId]);

  useEffect(() => {
    if (selectedBusId) setFollowSelectedBus(true);
  }, [selectedBusId]);

  // ── Stats ──────────────────────────────────────────────────────────────────

  const totalBuses = trackedBuses.length;
  const activeBuses = trackedBuses.filter((b) => b.status === 'active').length;
  const inactiveBuses = trackedBuses.filter((b) => b.status === 'inactive').length;
  const passengerLoad = (() => {
    const validBuses = trackedBuses.filter((b) => typeof b.currentOccupancy === 'number' && typeof b.capacity === 'number' && b.capacity > 0);
    if (!validBuses.length) return 'N/A';
    const avg = Math.round(validBuses.reduce((acc, b) => acc + (b.currentOccupancy / b.capacity) * 100, 0) / validBuses.length);
    return `${avg}%`;
  })();

  // ── ETA Card data ──────────────────────────────────────────────────────────

  const etaCardData = useEtaCardData(selectedBus, selectedRoute);

  // ── Offline cache ──────────────────────────────────────────────────────────

  const CACHE_KEY = `bustracking_last_location_${selectedBusId}`;
  useEffect(() => {
    if (navigator.onLine && liveBusLocation?.latitude && liveBusLocation?.longitude) {
      localStorage.setItem(CACHE_KEY, JSON.stringify(liveBusLocation));
    }
  }, [liveBusLocation, selectedBusId, CACHE_KEY]);

  const [, setOfflineLocation] = useState<any>(null);
  useEffect(() => {
    function handleOffline() {
      try {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) setOfflineLocation(JSON.parse(cached));
      } catch { /* ignored */ }
    }
    function handleOnline() { setOfflineLocation(null); }
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    if (!navigator.onLine) handleOffline();
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [selectedBusId, CACHE_KEY]);

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen flex flex-col bg-[#0D0D0D]">

      {loadError && <p role="alert">Could not load buses and routes. Please refresh.</p>}
      {/* ── Stats Row ────────────────────────────────────────────────────────── */}
      <section className="grid grid-cols-2 gap-3 px-4 pt-4 pb-2 md:grid-cols-4 md:gap-4 md:px-6 md:pt-6 md:pb-3">
        <StatsCard
          label={t('bus_tracking.total_buses', 'TOTAL BUSES')}
          value={loading ? '…' : totalBuses}
        />
        <StatsCard
          label={t('bus_tracking.active_buses', 'ACTIVE BUSES')}
          value={loading ? '…' : activeBuses}
        />
        <StatsCard
          label={t('bus_tracking.inactive_buses', 'INACTIVE BUSES')}
          value={loading ? '…' : inactiveBuses}
        />
        <StatsCard
          label={t('bus_tracking.passenger_load', 'PASSENGER LOAD')}
          value={loading ? '…' : passengerLoad}
        />
      </section>

      {/* ── Route & Bus Selectors ─────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-3 px-4 pb-3 md:px-6">
        <RouteFilterDropdown routes={routes} value={selectedRouteId} onChange={setSelectedRouteId} />
        {selectedRouteId !== 'all' && (
          <div>
            {busesForSelectedRoute.length > 0 ? (
              <select
                className="min-h-[36px] rounded-lg border border-[#2E2E2E] bg-[#1A1A1A] px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#E2231A]"
                value={selectedBusId}
                onChange={(e) => setSelectedBusId(e.target.value)}
              >
                <option value="">{t('bus_tracking.select_bus', 'Select Bus')}</option>
                {busesForSelectedRoute.map((bus) => {
                  const driver = bus.driver;
                  const driverName = getDriverDisplayName(driver, bus);
                  return (
                    <option key={bus.id} value={bus.id}>
                      {getBusDisplayLabel(bus)} | {String(bus.status || 'inactive').toUpperCase()}
                      {driverName ? ` | Driver: ${driverName}` : ''}
                    </option>
                  );
                })}
              </select>
            ) : (
              <span className="block rounded-lg border border-[#2E2E2E] bg-[#1A1A1A] px-3 py-2 text-sm text-[#6B6B6B]">
                {t('bus_tracking.no_buses_for_route', 'No buses for this route')}
              </span>
            )}
          </div>
        )}
        <button
          className="ml-auto flex items-center gap-2 rounded-lg bg-[#E2231A] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#CC1F17] disabled:opacity-50"
          onClick={() => fetchDashboardData(true)}
          disabled={loading}
        >
          <svg className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          {t('bus_tracking.refresh', 'Refresh')}
        </button>
      </div>

      {/* ── Main Content: Map + Route Details ─────────────────────────────────── */}
      <main className="flex flex-1 flex-col gap-4 px-4 pb-4 md:flex-row md:gap-4 md:px-6 md:pb-0">

        {/* Live Map Panel */}
        <section className="flex flex-1 flex-col overflow-hidden rounded-xl border border-[#2E2E2E] bg-[#1A1A1A]">
          {/* Map header */}
          <div className="flex items-center gap-2 px-4 py-3 md:px-5">
            <MapPin className="h-5 w-5 text-[#4285F4] flex-shrink-0" />
            <span className="text-base font-bold text-white">{t('bus_tracking.live_map', 'Live Map')}</span>
            {selectedRouteId !== 'all' && (
              <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm text-[#A0A0A0] select-none">
                <input
                  type="checkbox"
                  checked={followSelectedBus}
                  onChange={(e) => setFollowSelectedBus(e.target.checked)}
                  className="h-4 w-4 cursor-pointer accent-[#E2231A]"
                />
                {t('bus_tracking.follow_bus', 'Follow bus')}
              </label>
            )}
          </div>

          {/* Map area */}
          <div className="map-container-wrapper relative mx-2 mb-2 flex-1 overflow-hidden rounded-xl border border-[#2E2E2E]"
            style={{ minHeight: 300, height: isMobile ? '56vw' : undefined }}>
            {selectedRouteId === 'all' || !selectedBusId ? (
              <div className="flex h-full min-h-[300px] items-center justify-center text-center text-sm text-[#6B6B6B] md:text-base">
                <span className="rounded-xl border border-[#2E2E2E] bg-[#0D0D0D]/70 px-4 py-3">
                  {selectedRouteId === 'all'
                    ? t('bus_tracking.select_route_to_view_map', 'Please select a route to view the map.')
                    : t('bus_tracking.select_bus_to_view_map', 'Please select a bus to view the map.')}
                </span>
              </div>
            ) : (
              <div className="h-full w-full">
                {isMobile ? (
                  <MobileBusMap
                    key={`mobile-${selectedBus?.id || selectedBusId}`}
                    busId={selectedBus?.id || selectedBusId}
                    route={selectedRoute || undefined}
                    bus={selectedBus || undefined}
                    defaultZoom={12}
                    followSelectedBus={followSelectedBus}
                  />
                ) : (
                  <LiveBusMap
                    key={`live-${selectedBus?.id || selectedBusId}`}
                    busId={selectedBus?.id || selectedBusId}
                    route={selectedRoute || undefined}
                    bus={selectedBus || undefined}
                    followSelectedBus={followSelectedBus}
                  />
                )}
              </div>
            )}
          </div>

          {/* Bottom Bus Info Bar (matches screenshot) */}
          {selectedBusId && selectedRouteId !== 'all' && (
            <BusInfoBar
              selectedBus={selectedBus}
              selectedDriver={selectedDriver}
              etaCardData={etaCardData}
              liveBusLocation={liveBusLocation}
            />
          )}
        </section>

        {/* Route Details Panel */}
        <section className="w-full overflow-hidden rounded-xl border border-[#2E2E2E] bg-[#1A1A1A] md:w-80 lg:w-96 flex flex-col flex-shrink-0">
          <div className="flex items-center gap-2 border-b border-[#2E2E2E] px-4 py-3 md:px-5">
            <Navigation className="h-4 w-4 text-[#E2231A] flex-shrink-0" />
            <span className="text-base font-bold text-white">{t('bus_tracking.route_details', 'Route Details')}</span>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-4 md:px-5">
            <RouteDetailsPanel route={selectedRoute || undefined} />
          </div>
        </section>
      </main>

      {/* Spacer for mobile bottom */}
      <div className="h-4 md:h-6" />
    </div>
  );
};

// ─── Stats Card ───────────────────────────────────────────────────────────────

function StatsCard({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[#2E2E2E] bg-[#1A1A1A] px-4 py-5 text-center">
      <span className="text-3xl font-bold leading-none text-white md:text-4xl">{value}</span>
      <span className="mt-1 text-[10px] font-semibold uppercase tracking-widest text-[#6B6B6B] md:text-xs">{label}</span>
    </div>
  );
}

// ─── Route Filter Dropdown ────────────────────────────────────────────────────

function RouteFilterDropdown({ routes, value, onChange }: { routes: Route[]; value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation();
  return (
    <select
      className="min-h-[36px] rounded-lg border border-[#2E2E2E] bg-[#1A1A1A] px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#E2231A]"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="all">{t('bus_tracking.all_routes', 'All Routes')}</option>
      {routes.map((route) => (
        <option key={route.id} value={route.id || ''}>{route.route_name}</option>
      ))}
    </select>
  );
}

// ─── Route Details Panel ──────────────────────────────────────────────────────

function RouteDetailsPanel({ route }: { route?: Route }) {
  const { t } = useTranslation();
  const [startAddress, setStartAddress] = useState<string>('');
  const [endAddress, setEndAddress] = useState<string>('');

  useEffect(() => {
    if (!route) { setStartAddress(''); setEndAddress(''); return; }
    async function fetchAddresses() {
      if (!route) return;
      if (route.start_latitude && route.start_longitude) {
        const addr = await reverseGeocode(route.start_latitude, route.start_longitude);
        setStartAddress(addr || `${route.start_latitude}, ${route.start_longitude}`);
      }
      if (route.end_latitude && route.end_longitude) {
        const addr = await reverseGeocode(route.end_latitude, route.end_longitude);
        setEndAddress(addr || `${route.end_latitude}, ${route.end_longitude}`);
      }
    }
    fetchAddresses();
  }, [route]);

  if (!route) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Navigation className="mb-3 h-8 w-8 text-[#3A3A3A]" />
        <p className="text-sm font-medium text-[#6B6B6B]">{t('bus_tracking.select_route_to_see_details', 'Select a route to see details.')}</p>
      </div>
    );
  }

  const stops = Array.isArray(route.stops) ? route.stops : [];
  const stopLabels = stops.map(formatStopLabel).filter(Boolean);

  return (
    <div className="space-y-5">
      {/* Route Name */}
      <div>
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#6B6B6B]">
          {t('bus_tracking.route_name', 'ROUTE NAME')}
        </p>
        <p className="text-lg font-bold text-[#E2231A]">{route.route_name}</p>
      </div>

      {/* Divider */}
      <div className="border-t border-[#2E2E2E]" />

      {/* Start Location */}
      <div>
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#6B6B6B]">
          {t('bus_tracking.start_location', 'START LOCATION')}
        </p>
        <p className="text-sm font-medium leading-snug text-white">
          {startAddress || (route.start_latitude ? `${route.start_latitude}, ${route.start_longitude}` : '—')}
        </p>
      </div>

      {/* End Location */}
      <div>
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#6B6B6B]">
          {t('bus_tracking.end_location', 'END LOCATION')}
        </p>
        <p className="text-sm font-medium leading-snug text-white">
          {endAddress || (route.end_latitude ? `${route.end_latitude}, ${route.end_longitude}` : '—')}
        </p>
      </div>

      {/* Speed Limit + Distance */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#6B6B6B]">
            {t('bus_tracking.speed_limit', 'SPEED LIMIT')}
          </p>
          <p className="text-sm font-medium text-white">
            {route.speed_limit != null ? `${route.speed_limit} km/h` : '—'}
          </p>
        </div>
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#6B6B6B]">
            {t('bus_tracking.distance', 'DISTANCE')}
          </p>
          <p className="text-sm font-medium text-white">
            {route.total_distance_km != null ? `${route.total_distance_km.toFixed(2)} km` : '—'}
          </p>
        </div>
      </div>

      {/* Stops */}
      <div>
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#6B6B6B]">
          {t('bus_tracking.stops', 'STOPS')}
        </p>
        <p className="text-sm font-medium leading-snug text-white">
          {stopLabels.length > 0 ? stopLabels.join(', ') : '—'}
        </p>
      </div>
    </div>
  );
}

// ─── Bottom Bus Info Bar ──────────────────────────────────────────────────────

type BusInfoBarProps = {
  selectedBus: any;
  selectedDriver: User | null | undefined;
  etaCardData: ReturnType<typeof useEtaCardData>;
  liveBusLocation: any;
};

function BusInfoBar({ selectedBus, selectedDriver, etaCardData, liveBusLocation }: BusInfoBarProps) {
  const { t } = useTranslation();
  const driverName = getDriverDisplayName(selectedDriver, selectedBus) || 'N/A';
  const busNumber = getBusDisplayLabel(selectedBus);

  const lastUpdateTimestamp = liveBusLocation?.timestamp ?? null;
  const lastUpdateLabel = lastUpdateTimestamp
    ? new Date(lastUpdateTimestamp).toLocaleTimeString()
    : t('livebusmap.waiting_location', 'Waiting for location...');

  const getStatusText = (status: string): string => {
    switch (status) {
      case 'not_started': return t('livebusmap.not_started', 'Not started');
      case 'just_started': return t('livebusmap.just_started', 'Just started');
      case 'en_route': return t('livebusmap.en_route', 'En route');
      case 'reached_destination': return t('livebusmap.reached', 'Reached');
      default: return t('livebusmap.waiting_location', 'Waiting for location...');
    }
  };

  return (
    <div className="border-t border-[#2E2E2E] bg-[#141414]">
      {/* Top row: ETA badge + Bus number */}
      <div className="flex items-center justify-between px-4 py-3 md:px-5">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E2231A]/10">
            <svg className="h-5 w-5 text-[#E2231A]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3" />
            </svg>
          </span>
          <span className="text-xl font-extrabold tracking-tight text-[#E2231A]">{etaCardData.eta}</span>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[#6B6B6B]">BUS</p>
          <p className="text-base font-bold leading-none text-[#E2231A]">{busNumber}</p>
        </div>
      </div>

      {/* Info row 1: Next Stop, Location, Status, Driver */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#2E2E2E] px-4 py-3 md:grid-cols-4 md:px-5">
        <InfoCell
          icon={
            <svg className="h-3.5 w-3.5 text-[#E2231A]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17l-5-5m0 0l-5-5m5 5V3" />
            </svg>
          }
          label={t('livebusmap.next_stop', 'NEXT STOP')}
          value={etaCardData.upcomingStop || '—'}
        />
        <InfoCell
          icon={
            <svg className="h-3.5 w-3.5 text-[#E2231A]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657A8 8 0 1112 4v4l4 2-4 2v4a8 8 0 005.657-1.343z" />
            </svg>
          }
          label={t('livebusmap.location', 'LOCATION')}
          value={etaCardData.busAddress || '—'}
        />
        <InfoCell
          icon={
            <svg className="h-3.5 w-3.5 text-[#E2231A]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m4 4h-1v-4h-1" />
            </svg>
          }
          label={t('livebusmap.status', 'STATUS')}
          value={getStatusText(etaCardData.busStatus)}
        />
        <InfoCell
          icon={
            <svg className="h-3.5 w-3.5 text-[#E2231A]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          }
          label={t('livebusmap.driver', 'DRIVER')}
          value={driverName}
        />
      </div>

      {/* Info row 2: Avg Speed, Tracking address, Last update, Tracking status */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[#2E2E2E] px-4 py-3 md:grid-cols-4 md:px-5">
        <InfoCell
          icon={
            <svg className="h-3.5 w-3.5 text-[#E2231A]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m4 4h-1v-4h-1" />
            </svg>
          }
          label={t('livebusmap.avg_speed', 'AVG SPEED')}
          value={etaCardData.avgSpeed || '—'}
        />
        <InfoCell
          icon={
            <svg className="h-3.5 w-3.5 text-[#E2231A]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11c0-1.104.896-2 2-2s2 .896 2 2-.896 2-2 2-2-.896-2-2z" />
            </svg>
          }
          label={t('livebusmap.tracking', 'TRACKING')}
          value={etaCardData.busAddress || '—'}
        />
        <InfoCell
          label={t('livebusmap.last_update', 'LAST UPDATE')}
          value={lastUpdateLabel}
        />
        <InfoCell
          label={t('livebusmap.tracking_status', 'TRACKING STATUS')}
          value={String(selectedBus?.status || 'inactive').toUpperCase()}
        />
      </div>
    </div>
  );
}

function InfoCell({ icon, label, value }: { icon?: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-[#6B6B6B]">
        {icon}
        {label}
      </span>
      <span className="truncate text-sm font-semibold text-white">{value}</span>
    </div>
  );
}

export default BusTrackingDashboard;
