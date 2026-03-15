// BusTrackingDashboard.tsx
// New dashboard layout as per requirements
import React, { useState, useEffect } from 'react';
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

const BusTrackingDashboard: React.FC = () => {
  const { t } = useTranslation();
  const TRACKING_DEBUG = import.meta.env.DEV || import.meta.env.VITE_TRACKING_DEBUG === 'true';
  // State for buses, routes, filters, selection
  const [buses, setBuses] = useState<any[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [drivers, setDrivers] = useState<User[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedRouteId, setSelectedRouteId] = useState<string>('all');
  const [selectedBusId, setSelectedBusId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [realtimeLocationsByBusId, setRealtimeLocationsByBusId] = useState<Record<string, RealtimeLocation>>({});
  const [heartbeatNowMs, setHeartbeatNowMs] = useState(() => Date.now());


  // Fetch buses and routes
  useEffect(() => {
    setLoading(true);
    Promise.all([
      busAPI.getBuses(),
      routeAPI.getRoutes(),
      userAPI.getDrivers(),
    ]).then(([busList, routeList, driverList]) => {
      setBuses(busList);
      setRoutes(routeList);
      setDrivers(driverList);
      // No auto-select
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let cancelled = false;

    const fetchRealtimeLocations = async (): Promise<void> => {
      try {
        const locations = await busLocationAPI.getAllLocations();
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
        setRealtimeLocationsByBusId(nextLocations);
      } catch {
        if (!cancelled) {
          setRealtimeLocationsByBusId({});
        }
      }
    };

    fetchRealtimeLocations();
    const interval = setInterval(fetchRealtimeLocations, 10000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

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
      console.debug('[BusTracking] heartbeat status:', {
        bus_id: bus.id,
        timestamp: bus.heartbeatTimestamp,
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

  // Stats
  const totalBuses = trackedBuses.length;
  const activeBuses = trackedBuses.filter(b => b.status === 'active').length;
  const inactiveBuses = trackedBuses.filter(b => b.status === 'inactive').length;
  const avgLoad = trackedBuses.length ? `${Math.round(trackedBuses.reduce((acc, b) => acc + (b.currentOccupancy / b.capacity) * 100, 0) / trackedBuses.length)}%` : '0%';

  // --- ETA Card Data for mobile ---
  const etaCardData = useEtaCardData(selectedBus, selectedRoute);


  // Use reusable hook for live bus location
  const wsUrlBase = WS_BASE_URL;
  const liveBusLocation = useBusLocationWebSocket(selectedBusId, wsUrlBase);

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
        <header className="bg-dark-card flex items-center px-6 py-4 border-b border-dark-border">
          <h1 className="text-xl font-bold text-white mr-8 leading-tight">{t('bus_tracking.dashboard_title', 'Bus Tracking Dashboard')}</h1>
          <div className="flex-1 flex flex-col md:flex-row md:items-center gap-3 md:gap-4 flex-wrap">
            <div className="relative w-full md:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6B6B] w-5 h-5" />
              <input
                type="text"
                placeholder={t('bus_tracking.search_placeholder', 'Search bus, route...')}
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-dark-border rounded-lg bg-dark focus:ring-2 focus:ring-[#E2231A] text-white text-sm placeholder:text-[#6B6B6B]"
              />
            </div>
            <div className="w-full md:w-auto flex flex-col md:flex-row gap-3 md:gap-2">
              <StatusFilterDropdown value={selectedStatus} onChange={setSelectedStatus} />
              <RouteFilterDropdown routes={routes} value={selectedRouteId} onChange={setSelectedRouteId} />
              {selectedRouteId !== 'all' && (
                <div className="w-full md:w-auto">
                  {busesForSelectedRoute.length > 0 ? (
                    <select
                      className="w-full md:w-auto px-3 py-3 border border-dark-border rounded-lg bg-dark text-white focus:ring-2 focus:ring-[#E2231A] mt-2 md:mt-0 text-sm"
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
                  ) : <span className="text-[#6B6B6B] ml-2">{t('bus_tracking.no_buses_for_route', 'No buses for this route')}</span>}
                </div>
              )}
            </div>
            <button
              className="w-full md:w-auto flex items-center justify-center px-4 py-3 bg-[#E2231A] text-white rounded-lg hover:bg-[#CC1F17] transition-colors text-sm"
              onClick={() => {
                setLoading(true);
                Promise.all([
                  busAPI.getBuses(),
                  routeAPI.getRoutes(),
                ]).then(([busList, routeList]) => {
                  setBuses(busList);
                  setRoutes(routeList);
                }).finally(() => setLoading(false));
              }}
              disabled={loading}
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              {t('bus_tracking.refresh', 'Refresh')}
            </button>
          </div>
        </header>
        {/* Stats Overview */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-4 p-6">
          <StatsCard icon={<Bus className="w-5 h-5 text-[#E2231A] flex-shrink-0" />} label={t('bus_tracking.total_buses', 'Total Buses')} value={totalBuses} />
          <StatsCard icon={<CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />} label={t('bus_tracking.active_buses', 'Active Buses')} value={activeBuses} />
          <StatsCard icon={<Clock className="w-5 h-5 text-orange-500 flex-shrink-0" />} label={t('bus_tracking.inactive_buses', 'Inactive Buses')} value={inactiveBuses} />
          <StatsCard icon={<Users className="w-5 h-5 text-[#E2231A] flex-shrink-0" />} label={t('bus_tracking.passenger_load', 'Passenger Load')} value={avgLoad} />
        </section>
        <main className="flex-1 flex flex-col md:flex-row gap-6 px-6 pb-6">
          {/* Map Section - Google Maps like card, clean and modern */}
          <section className="flex-1 flex flex-col">
            {/* ETA Card for mobile, above map */}
            {selectedRouteId !== 'all' && selectedBusId && (
              <div className="md:hidden w-full flex justify-center mb-4">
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
            <div className="bg-dark-card rounded-2xl p-0 flex flex-col h-full relative border border-dark-border transition-all z-0">
              <div className="flex items-center gap-2 px-4 md:px-6 pt-4 md:pt-6 pb-2">
                <MapPin className="w-5 h-5 text-[#4285F4] flex-shrink-0" />
                <span className="text-lg md:text-xl font-bold text-white tracking-tight">{t('bus_tracking.live_map', 'Live Map')}</span>
              </div>
              <div className="map-container-wrapper flex-1 relative rounded-2xl overflow-hidden min-h-[400px] md:min-h-[500px] aspect-[16/9] m-2 md:m-0 border border-dark-border">
                {selectedRouteId === 'all' || !selectedBusId ? (
                  <div className="flex items-center justify-center h-full text-[#A0A0A0] text-base md:text-lg font-semibold px-2 text-center">
                    <span className="bg-dark-card/90 rounded-xl px-4 py-3 border border-dark-border text-[#A0A0A0]">
                      {selectedRouteId === 'all'
                        ? t('bus_tracking.select_route_to_view_map', 'Please select a route to view the map.')
                        : t('bus_tracking.select_bus_to_view_map', 'Please select a bus to view the map.')}
                    </span>
                  </div>
                ) : (
                  <>
                    {/* Desktop Map */}
                    <div className="hidden md:block h-full w-full">
                      <LiveBusMap
                        key={`live-${selectedBus?.id || selectedBusId}`}
                        busId={selectedBus?.id || selectedBusId}
                        route={selectedRoute || undefined}
                        bus={selectedBus || undefined}
                      />
                    </div>
                    {/* Mobile Map */}
                    <div className="block md:hidden h-full w-full">
                      <MobileBusMap
                        key={`mobile-${selectedBus?.id || selectedBusId}`}
                        busId={selectedBus?.id || selectedBusId}
                        route={selectedRoute || undefined}
                        bus={selectedBus || undefined}
                        defaultZoom={12}
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          </section>
          {/* Route Details Section */}
          <section className="w-full md:w-96 bg-dark-card rounded-2xl border border-dark-border p-0 flex flex-col">
            <div className="bg-dark-secondary/50 rounded-t-2xl px-6 py-4 border-b border-dark-border flex items-center gap-2">
              <Navigation className="w-5 h-5 text-[#E2231A] flex-shrink-0" />
              <span className="text-lg font-bold text-white">{t('bus_tracking.route_details', 'Route Details')}</span>
            </div>
            <div className="flex-1 px-6 py-6">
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
    <motion.div whileHover={{ scale: 1.04 }} className="bg-dark-card rounded-xl border border-dark-border p-4 flex flex-col items-center gap-2 transition-all">
      <div className="w-10 h-10 flex items-center justify-center rounded-full bg-dark-secondary mb-1">{icon}</div>
      <div className="text-2xl font-bold text-white">{value}</div>
      <div className="text-xs text-[#A0A0A0] font-medium uppercase tracking-wider">{label}</div>
    </motion.div>
  );
}

// --- Status Filter Dropdown ---
function StatusFilterDropdown({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation();
  return (
    <select
      className="px-3 py-2 border border-dark-border rounded-lg bg-dark text-white focus:ring-2 focus:ring-[#E2231A] text-sm"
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
      className="px-3 py-2 border border-dark-border rounded-lg bg-dark text-white focus:ring-2 focus:ring-[#E2231A] text-sm"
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
      <div className="flex flex-col gap-1">
        <span className="block text-xs text-[#6B6B6B] font-medium uppercase tracking-wider mb-1">{t('bus_tracking.route_name', 'Route Name')}</span>
        <span className="font-bold text-[#E2231A] text-lg">{route.route_name}</span>
      </div>
      <div className="flex flex-col gap-1">
        <span className="block text-xs text-[#6B6B6B] font-medium uppercase tracking-wider mb-1">{t('bus_tracking.start_location', 'Start Location')}</span>
        <span className="font-medium text-white">{startAddress}</span>
      </div>
      <div className="flex flex-col gap-1">
        <span className="block text-xs text-[#6B6B6B] font-medium uppercase tracking-wider mb-1">{t('bus_tracking.end_location', 'End Location')}</span>
        <span className="font-medium text-white">{endAddress}</span>
      </div>
      <div className="flex flex-row gap-6">
        <div className="flex flex-col gap-1">
          <span className="block text-xs text-[#6B6B6B] font-medium uppercase tracking-wider mb-1">{t('bus_tracking.speed_limit', 'Speed Limit')}</span>
          <span className="font-medium text-white">{route.speed_limit} {t('bus_tracking.km_per_hour', 'km/h')}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="block text-xs text-[#6B6B6B] font-medium uppercase tracking-wider mb-1">{t('bus_tracking.distance', 'Distance')}</span>
          <span className="font-medium text-white">{route.total_distance_km?.toFixed(2) || '-'} {t('bus_tracking.km', 'km')}</span>
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <span className="block text-xs text-[#6B6B6B] font-medium uppercase tracking-wider mb-1">{t('bus_tracking.stops', 'Stops')}</span>
        <span className="font-medium text-white">{stopLabels.length > 0 ? stopLabels.join(', ') : '-'}</span>
      </div>
    </div>
  );
}

export default BusTrackingDashboard;
