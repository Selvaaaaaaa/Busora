// BusTrackingDashboard.tsx
// New dashboard layout as per requirements
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import {
  MapPin,
  Bus,
  Clock,
  Users,
  Navigation,
  RefreshCw,
  Search,
  CheckCircle,
  // ChevronDoubleDown, // Not available in lucide-react
  // ChevronDoubleUp,   // Not available in lucide-react
} from 'lucide-react';
import { busAPI, routeAPI, userAPI, reverseGeocodeAPI, busLocationAPI } from '../../lib/api';
import { Bus as BusType, Route, User } from '../../types';
import LiveBusMap from './LiveBusMap';
import MobileBusMap from './MobileBusMap';
import EtaCard from './EtaCard';
import { useEtaCardData } from './useEtaCardData';
import { useBusLocationWebSocket } from '../../lib/useBusLocationWebSocket';
import { BUS_ACTIVE_THRESHOLD_MS, WS_BASE_URL } from '../../config';

type RealtimeLocation = {
  bus_id?: string;
  id?: string;
  latitude?: number;
  longitude?: number;
  speed?: number;
  timestamp?: number | string | null;
  driver_id?: string;
};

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

async function reverseGeocode(lat: number, lon: number) {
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
        "";
      let district = data.address.county || data.address.state_district || "";
      const state = data.address.state || "";
      const country = data.address.country || "";
      if (name && district && name.toLowerCase() === district.toLowerCase()) {
        district = "";
      }
      return [name, district, state, country].filter(Boolean).join(", ");
    }
    return data.display_name;
  } catch (err) {
    console.error("Reverse geocode error:", err);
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
    if (typeof window === 'undefined') {
      return false;
    }
    return window.innerWidth < breakpointPx;
  });

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const onResize = () => setIsMobile(window.innerWidth < breakpointPx);
    window.addEventListener('resize', onResize);
    onResize();
    return () => window.removeEventListener('resize', onResize);
  }, [breakpointPx]);

  return isMobile;
}

const BusTrackingDashboard: React.FC = () => {
  const { t } = useTranslation();
  const TRACKING_DEBUG = import.meta.env.VITE_TRACKING_DEBUG === 'true';
  // State for buses, routes, filters, selection
  const [buses, setBuses] = useState<any[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [drivers, setDrivers] = useState<User[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedRouteId, setSelectedRouteId] = useState<string>('all');
  const [selectedBusId, setSelectedBusId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [followSelectedBus, setFollowSelectedBus] = useState(true);
  const [realtimeLocationsByBusId, setRealtimeLocationsByBusId] = useState<Record<string, RealtimeLocation>>({});
  const [heartbeatNowMs, setHeartbeatNowMs] = useState(() => Date.now());
  const isMobile = useIsMobile();
  const selectedBusForWs = buses.find((bus) => String(bus.id) === String(selectedBusId));
  const liveBusLocation = useBusLocationWebSocket(selectedBusId, WS_BASE_URL, {
    busNumber: getBusDisplayLabel(selectedBusForWs),
  });

  const fetchDashboardData = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    try {
      const [busList, routeList, driverList] = await Promise.all([
        busAPI.getBuses({ forceRefresh, maxResults: 50 }),
        routeAPI.getRoutes({ forceRefresh, maxResults: 50 }),
        userAPI.getDrivers(),
      ]);
      setBuses(busList);
      setRoutes(routeList);
      setDrivers(driverList);
    } finally {
      setLoading(false);
    }
  }, []);


  // Fetch buses and routes
  useEffect(() => {
    fetchDashboardData(false);
  }, [fetchDashboardData]);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let failureCount = 0;
    const baseDelayMs = 30000;
    const maxDelayMs = 60000;
    const websocketHasSelectedBusLocation = Boolean(selectedBusId && liveBusLocation?.latitude && liveBusLocation?.longitude);

    const candidateBusIds = websocketHasSelectedBusLocation
      ? []
      : buses
        .map((bus) => String(bus.id || '').trim())
        .filter(Boolean)
        .slice(0, 50);

    const fetchRealtimeLocations = async (): Promise<void> => {
      if (candidateBusIds.length === 0) {
        timer = setTimeout(fetchRealtimeLocations, baseDelayMs);
        return;
      }

      try {
        const locations = await busLocationAPI.getAllLocations({
          maxResults: candidateBusIds.length,
          busIds: candidateBusIds,
        });
        if (cancelled) {
          return;
        }
        const nextLocations = (locations || []).reduce((acc: Record<string, RealtimeLocation>, location: RealtimeLocation) => {
          const key = String(location.bus_id || location.id || '');
          if (key) {
            acc[key] = location;
          }
          return acc;
        }, {});
        setRealtimeLocationsByBusId((prev) => ({ ...prev, ...nextLocations }));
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
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [buses, liveBusLocation?.latitude, liveBusLocation?.longitude, selectedBusId]);

  useEffect(() => {
    if (!selectedBusId || !liveBusLocation?.latitude || !liveBusLocation?.longitude) {
      return;
    }
    setRealtimeLocationsByBusId((prev) => ({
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

  const trackedBuses = buses.map((bus) => {
    const realtimeLocation = realtimeLocationsByBusId[String(bus.id)] || null;
    const normalizedTimestamp = normalizeTimestampMs(realtimeLocation?.timestamp);
    const computedStatus = computeHeartbeatStatus(realtimeLocation?.timestamp, heartbeatNowMs);
    const ageSeconds = normalizedTimestamp == null
      ? null
      : Math.max(0, Math.floor((heartbeatNowMs - normalizedTimestamp) / 1000));

    return {
      ...bus,
      status: computedStatus,
      realtimeLocation,
      heartbeatTimestamp: normalizedTimestamp,
      heartbeatAgeSeconds: ageSeconds,
    };
  });

  useEffect(() => {
    if (!TRACKING_DEBUG) {
      return;
    }
    trackedBuses.forEach((bus) => {
      const realtimeEntry = bus.realtimeLocation || null;
      console.debug('[BusTracking] heartbeat status:', {
        bus_id: bus.id,
        busNumber: getBusDisplayLabel(bus),
        realtime_entry_bus_id: realtimeEntry?.bus_id,
        realtime_entry_id: realtimeEntry?.id,
        realtime_entry_timestamp: realtimeEntry?.timestamp ?? null,
        normalized_timestamp: bus.heartbeatTimestamp,
        ageSeconds: bus.heartbeatAgeSeconds,
        computedStatus: bus.status,
      });
    });
  }, [TRACKING_DEBUG, trackedBuses]);



  // Filtered buses: only those on selected route (if any)
  const _filteredBuses = trackedBuses.filter(bus => {
    const busDisplayLabel = getBusDisplayLabel(bus).toLowerCase();
    const statusMatch = selectedStatus === 'all' || bus.status === selectedStatus;
    const routeMatch = selectedRouteId === 'all' || (bus.routeIds && bus.routeIds.includes(selectedRouteId));
    const searchMatch =
      !search ||
      busDisplayLabel.includes(search.toLowerCase()) ||
      (bus.route && bus.route.toLowerCase().includes(search.toLowerCase()));
    return statusMatch && routeMatch && searchMatch;
  });

  // Selected route and bus
  const selectedRoute = routes.find(r => r.id === (selectedRouteId !== 'all' ? selectedRouteId : (_filteredBuses.find(b => b.id === selectedBusId)?.routeIds?.[0] || trackedBuses.find(b => b.id === selectedBusId)?.routeIds?.[0] || ''))) || null;
  // Only allow selecting a bus if a route is selected
  const busesForSelectedRoute = selectedRouteId !== 'all' ? _filteredBuses.filter(b => b.routeIds && b.routeIds.includes(selectedRouteId)) : [];
  const selectedBus = trackedBuses.find(b => b.id === selectedBusId) || null;
  // Find driver for selectedBus
  const selectedDriver = selectedBus && selectedBus.driverId ? drivers.find(d => d.id === selectedBus.driverId) : null;

  // Clear selectedBusId when route changes, but do not auto-select any bus
  useEffect(() => {
    setSelectedBusId('');
  }, [selectedRouteId]);

  useEffect(() => {
    if (!TRACKING_DEBUG) {
      return;
    }
    if (selectedBusId) {
      console.debug('[BusTracking] switched selectedBusId:', selectedBusId);
    }
  }, [TRACKING_DEBUG, selectedBusId]);

  useEffect(() => {
    if (selectedBusId) {
      setFollowSelectedBus(true);
    }
  }, [selectedBusId]);

  // Stats
  const totalBuses = trackedBuses.length;
  const activeBuses = trackedBuses.filter(b => b.status === 'active').length;
  const inactiveBuses = trackedBuses.filter(b => b.status === 'inactive').length;
  const avgLoad = trackedBuses.length ? `${Math.round(trackedBuses.reduce((acc, b) => acc + (b.currentOccupancy / b.capacity) * 100, 0) / trackedBuses.length)}%` : '0%';

  // --- ETA Card Data for mobile ---
  const etaCardData = useEtaCardData(selectedBus, selectedRoute);


  // --- Offline cache logic ---
  const CACHE_KEY = `bustracking_last_location_${selectedBusId}`;
  // Save to cache whenever liveBusLocation updates (and online)
  useEffect(() => {
    if (navigator.onLine && liveBusLocation && liveBusLocation.latitude && liveBusLocation.longitude) {
      localStorage.setItem(CACHE_KEY, JSON.stringify(liveBusLocation));
    }
  }, [liveBusLocation, selectedBusId, CACHE_KEY]);

  // If offline, load from cache
  const [_offlineLocation, setOfflineLocation] = useState<any>(null);
  useEffect(() => {
    function handleOffline() {
      try {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) setOfflineLocation(JSON.parse(cached));
      } catch { /* ignored */ }
    }
    function handleOnline() {
      setOfflineLocation(null);
    }
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    if (!navigator.onLine) handleOffline();
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [selectedBusId, CACHE_KEY]);
  // You can use liveBusLocation to update map marker, show in UI, etc.
  // Example: console.log('Live location:', liveBusLocation);


  return (
    <div className="min-h-screen flex flex-col bg-dark">
      {/* Main Content (no sidebar) */}
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Top Navbar */}
        <header className="sticky top-0 z-20 border-b border-dark-border bg-dark-card/95 px-4 py-4 backdrop-blur md:static md:z-auto md:bg-dark-card md:px-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <h1 className="max-w-full text-lg font-bold leading-tight text-white md:mr-8 md:text-xl">{t('bus_tracking.dashboard_title', 'Bus Tracking Dashboard')}</h1>
            <div className="flex-1 flex flex-col gap-3 md:flex-row md:items-center md:gap-4 md:flex-wrap">
            <div className="relative w-full md:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6B6B] w-5 h-5" />
              <input
                type="text"
                placeholder={t('bus_tracking.search_placeholder', 'Search bus, route...')}
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-dark-border bg-dark py-3 pl-10 pr-4 text-sm text-white placeholder:text-[#6B6B6B] focus:ring-2 focus:ring-[#E2231A]"
              />
            </div>
            <div className="w-full md:w-auto flex flex-col gap-3 md:flex-row md:gap-2">
              <StatusFilterDropdown value={selectedStatus} onChange={setSelectedStatus} />
              <RouteFilterDropdown routes={routes} value={selectedRouteId} onChange={setSelectedRouteId} />
              {selectedRouteId !== 'all' && (
                <div className="w-full md:w-auto">
                  {busesForSelectedRoute.length > 0 ? (
                    <select
                      className="mt-0 min-h-[44px] w-full rounded-xl border border-dark-border bg-dark px-4 py-3 text-sm text-white focus:ring-2 focus:ring-[#E2231A] md:mt-0 md:w-auto"
                      value={selectedBusId}
                      onChange={e => setSelectedBusId(e.target.value)}
                    >
                      <option value="">{t('bus_tracking.select_bus', 'Select Bus')}</option>
                      {busesForSelectedRoute.map(bus => {
                        const driver = drivers.find(d => d.id === bus.driverId);
                        const driverName = getDriverDisplayName(driver, bus);
                        return (
                          <option key={bus.id} value={bus.id}>
                            {getBusDisplayLabel(bus)} | {String(bus.status || 'inactive').toUpperCase()}
                            {driverName ? ` | Driver: ${driverName}` : ''}
                            {typeof bus.currentOccupancy === 'number' && typeof bus.capacity === 'number' ? ` | ${bus.currentOccupancy}/${bus.capacity}` : ''}
                          </option>
                        );
                      })}
                    </select>
                  ) : <span className="block rounded-xl border border-dark-border bg-dark px-4 py-3 text-sm text-[#6B6B6B]">{t('bus_tracking.no_buses_for_route', 'No buses for this route')}</span>}
                </div>
              )}
            </div>
            <button
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#E2231A] px-4 py-3 text-sm text-white transition-colors hover:bg-[#CC1F17] md:w-auto"
              onClick={() => fetchDashboardData(true)}
              disabled={loading}
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              {t('bus_tracking.refresh', 'Refresh')}
            </button>
            </div>
          </div>
        </header>
        {/* Stats Overview */}
        <section className="grid grid-cols-2 gap-3 px-4 py-4 md:grid-cols-4 md:gap-4 md:p-6">
          <StatsCard icon={<Bus className="w-5 h-5 text-[#E2231A] flex-shrink-0" />} label={t('bus_tracking.total_buses', 'Total Buses')} value={totalBuses} />
          <StatsCard icon={<CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />} label={t('bus_tracking.active_buses', 'Active Buses')} value={activeBuses} />
          <StatsCard icon={<Clock className="w-5 h-5 text-orange-500 flex-shrink-0" />} label={t('bus_tracking.inactive_buses', 'Inactive Buses')} value={inactiveBuses} />
          <StatsCard icon={<Users className="w-5 h-5 text-[#E2231A] flex-shrink-0" />} label={t('bus_tracking.passenger_load', 'Passenger Load')} value={avgLoad === 'NaN%' ? 'N/A' : avgLoad} />
        </section>
        <main className="flex-1 flex flex-col gap-4 px-4 pb-4 md:flex-row md:gap-6 md:px-6 md:pb-6">
          {/* Map Section - Google Maps like card, clean and modern */}
          <section className="flex-1 flex flex-col">
            {/* ETA Card for mobile, above map */}
            {selectedRouteId !== 'all' && selectedBusId && (
              <div className="mb-3 flex w-full justify-center md:hidden">
                <EtaCard
                  eta={etaCardData.eta}
                  busNumber={getBusDisplayLabel(selectedBus)}
                  busId={selectedBus?.id || selectedBusId}
                  nextStop={etaCardData.upcomingStop}
                  location={etaCardData.busAddress}
                  status={(() => {
                    if (etaCardData.busStatus === 'not_started') return 'Not started';
                    if (etaCardData.busStatus === 'just_started') return 'Just started';
                    if (etaCardData.busStatus === 'en_route') return 'En route';
                    if (etaCardData.busStatus === 'reached_destination') return 'Reached';
                    return '-';
                  })()}
                  driverName={getDriverDisplayName(selectedDriver, selectedBus) || 'N/A'}
                  avgSpeed={etaCardData.avgSpeed}
                />
              </div>
            )}
            <div className="relative z-0 flex h-full flex-col overflow-hidden rounded-2xl border border-dark-border bg-dark-card p-0 transition-all">
              <div className="flex items-center gap-2 px-4 pb-3 pt-4 md:px-6 md:pb-2 md:pt-6">
                <MapPin className="w-5 h-5 text-[#4285F4] flex-shrink-0" />
                <span className="text-lg md:text-xl font-bold text-white tracking-tight">{t('bus_tracking.live_map', 'Live Map')}</span>
                {selectedBusId && (
                  <label className="ml-auto flex items-center gap-2 text-xs md:text-sm text-[#A0A0A0]">
                    <input
                      type="checkbox"
                      checked={followSelectedBus}
                      onChange={(event) => setFollowSelectedBus(event.target.checked)}
                    />
                    {t('bus_tracking.follow_bus', 'Follow bus')}
                  </label>
                )}
              </div>
              <div className="map-container-wrapper relative m-2 h-[56vh] min-h-[50vh] max-h-[70vh] overflow-hidden rounded-2xl border border-dark-border md:m-0 md:h-full md:max-h-none md:min-h-[500px] md:aspect-[16/9]">
                {selectedRouteId === 'all' || !selectedBusId ? (
                  <div className="flex h-full items-center justify-center px-4 text-center text-base font-semibold text-[#A0A0A0] md:px-2 md:text-lg">
                    <span className="bg-dark-card/90 rounded-xl px-4 py-3 border border-dark-border text-[#A0A0A0]">
                      {selectedRouteId === 'all'
                        ? t('bus_tracking.select_route_to_view_map', 'Please select a route to view the map.')
                        : t('bus_tracking.select_bus_to_view_map', 'Please select a bus to view the map.')}
                    </span>
                  </div>
                ) : (
                  <>
                    {isMobile ? (
                      <div className="h-full w-full">
                        <MobileBusMap
                          key={`mobile-${selectedBus?.id || selectedBusId}`}
                          busId={selectedBus?.id || selectedBusId}
                          route={selectedRoute || undefined}
                          bus={selectedBus || undefined}
                          defaultZoom={12}
                          followSelectedBus={followSelectedBus}
                        />
                      </div>
                    ) : (
                      <div className="h-full w-full">
                        <LiveBusMap
                          key={`live-${selectedBus?.id || selectedBusId}`}
                          busId={selectedBus?.id || selectedBusId}
                          route={selectedRoute || undefined}
                          bus={selectedBus || undefined}
                          followSelectedBus={followSelectedBus}
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </section>
          {/* Route Details Section */}
          <section className="w-full overflow-hidden rounded-2xl border border-dark-border bg-dark-card p-0 md:w-96">
            <div className="flex items-center gap-2 border-b border-dark-border bg-dark-secondary/50 px-4 py-4 md:px-6">
              <Navigation className="w-5 h-5 text-[#E2231A] flex-shrink-0" />
              <span className="text-lg font-bold text-white">{t('bus_tracking.route_details', 'Route Details')}</span>
            </div>
            <div className="flex-1 px-4 py-4 md:px-6 md:py-6">
              <RouteDetailsPanel bus={selectedBus || undefined} route={selectedRoute || undefined} />
            </div>
          </section>
        </main>
        {/* Route Timeline removed as per request */}
      </div>
    </div>
  );
};


// --- Stats Card ---
function StatsCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <motion.div whileHover={{ scale: 1.04 }} className="flex min-h-[108px] flex-col items-start gap-2 rounded-xl border border-dark-border bg-dark-card p-3 text-left transition-all md:items-center md:p-4 md:text-center">
      <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-full bg-dark-secondary">{icon}</div>
      <div className="break-words text-2xl font-bold leading-none text-white">{value}</div>
      <div className="text-[11px] font-medium uppercase tracking-wider text-[#A0A0A0] md:text-xs">{label}</div>
    </motion.div>
  );
}

// --- Status Filter Dropdown ---
function StatusFilterDropdown({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation();
  return (
    <select
      className="min-h-[44px] w-full rounded-xl border border-dark-border bg-dark px-4 py-3 text-sm text-white focus:ring-2 focus:ring-[#E2231A] md:w-auto"
      value={value}
      onChange={e => onChange(e.target.value)}
    >
      <option value="all">{t('bus_tracking.status_all', 'All Status')}</option>
      <option value="active" className="text-green-600">{t('bus_tracking.status_active', 'Active')}</option>
      <option value="inactive" className="text-[#6B6B6B]">{t('bus_tracking.status_inactive', 'Inactive')}</option>
    </select>
  );
}

// --- Route Filter Dropdown ---
function RouteFilterDropdown({ routes, value, onChange }: { routes: Route[]; value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation();
  return (
    <select
      className="min-h-[44px] w-full rounded-xl border border-dark-border bg-dark px-4 py-3 text-sm text-white focus:ring-2 focus:ring-[#E2231A] md:w-auto"
      value={value}
      onChange={e => onChange(e.target.value)}
    >
      <option value="all">{t('bus_tracking.all_routes', 'All Routes')}</option>
      {routes.map(route => (
        <option key={route.id} value={route.id || ''}>{route.route_name}</option>
      ))}
    </select>
  );
}

// --- Route Details Panel ---
function RouteDetailsPanel({ bus, route }: { bus?: BusType; route?: Route }) {
  const { t } = useTranslation();
  const [startAddress, setStartAddress] = useState<string>('');
  const [endAddress, setEndAddress] = useState<string>('');

  useEffect(() => {
    if (!route) {
      setStartAddress('');
      setEndAddress('');
      return;
    }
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

  if (!route || !bus) {
    return <div className="text-[#6B6B6B] text-center py-8 text-base font-semibold">{t('bus_tracking.select_route_and_bus', 'Please select a route and bus to see details.')}</div>;
  }
  const stops = route.stops || [];
  const stopLabels = stops
    .map(formatStopLabel)
    .filter(Boolean);
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-1 break-words rounded-xl bg-dark-secondary/20 p-3 md:bg-transparent md:p-0">
        <span className="block text-xs text-[#6B6B6B] font-medium uppercase tracking-wider mb-1">{t('bus_tracking.route_name', 'Route Name')}</span>
        <span className="break-words text-lg font-bold text-[#E2231A]">{route.route_name}</span>
      </div>
      <div className="flex flex-col gap-1 break-words rounded-xl bg-dark-secondary/20 p-3 md:bg-transparent md:p-0">
        <span className="block text-xs text-[#6B6B6B] font-medium uppercase tracking-wider mb-1">{t('bus_tracking.start_location', 'Start Location')}</span>
        <span className="break-words text-sm font-medium text-white md:text-base">{startAddress}</span>
      </div>
      <div className="flex flex-col gap-1 break-words rounded-xl bg-dark-secondary/20 p-3 md:bg-transparent md:p-0">
        <span className="block text-xs text-[#6B6B6B] font-medium uppercase tracking-wider mb-1">{t('bus_tracking.end_location', 'End Location')}</span>
        <span className="break-words text-sm font-medium text-white md:text-base">{endAddress}</span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1 rounded-xl bg-dark-secondary/20 p-3 md:bg-transparent md:p-0">
          <span className="block text-xs text-[#6B6B6B] font-medium uppercase tracking-wider mb-1">{t('bus_tracking.speed_limit', 'Speed Limit')}</span>
          <span className="text-sm font-medium text-white md:text-base">{route.speed_limit} {t('bus_tracking.km_per_hour', 'km/h')}</span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl bg-dark-secondary/20 p-3 md:bg-transparent md:p-0">
          <span className="block text-xs text-[#6B6B6B] font-medium uppercase tracking-wider mb-1">{t('bus_tracking.distance', 'Distance')}</span>
          <span className="text-sm font-medium text-white md:text-base">{route.total_distance_km?.toFixed(2) || '-'} {t('bus_tracking.km', 'km')}</span>
        </div>
      </div>
      <div className="flex flex-col gap-1 rounded-xl bg-dark-secondary/20 p-3 md:bg-transparent md:p-0">
        <span className="block text-xs text-[#6B6B6B] font-medium uppercase tracking-wider mb-1">{t('bus_tracking.stops', 'Stops')}</span>
        <span className="break-words text-sm font-medium text-white md:text-base">{stopLabels.length > 0 ? stopLabels.join(', ') : '-'}</span>
      </div>
    </div>
  );
}

export default BusTrackingDashboard;
