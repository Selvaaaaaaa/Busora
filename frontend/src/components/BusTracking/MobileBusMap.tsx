import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { useBusLocationWebSocket } from '../../lib/useBusLocationWebSocket';
import { useTranslation } from 'react-i18next';
import L from 'leaflet';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import busMarkerUrl from '../../assets/bus-marker.svg';
import startIconUrl from '../../assets/start-marker.png';
import endIconUrl from '../../assets/end-marker.png';
import { MapContainer, TileLayer, Marker, Polyline, ZoomControl, Popup, useMap } from 'react-leaflet';
import type { BusLocation } from '../../lib/useBusLocationWebSocket';
import { busLocationAPI, reverseGeocodeAPI } from '../../lib/api';
import api from '../../lib/api';

const API = import.meta.env.VITE_API_BASE_URL;

interface MobileBusMapProps {
  busId: string;
  route?: any;
  bus?: any;
  defaultZoom?: number;
}

const fallbackCenter: [number, number] = [28.6139, 77.2090]; // Delhi as fallback

// --- Haversine distance helper (meters) ---
function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (x: number) => (x * Math.PI) / 180;
  const R = 6371e3;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// --- Format stop label (supports string & object stops) ---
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

// --- Get lat/lng from a stop object ---
function getStopCoords(stop: any): { lat: number; lng: number } | null {
  if (!stop) return null;
  const lat = typeof stop.latitude === 'number' ? stop.latitude : typeof stop.lat === 'number' ? stop.lat : null;
  const lng = typeof stop.longitude === 'number' ? stop.longitude : typeof stop.lng === 'number' ? stop.lng : null;
  if (lat !== null && lng !== null) return { lat, lng };
  return null;
}

// --- OSRM road-snapped route fetcher ---
async function getRoadRoute(
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number
): Promise<[number, number][]> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;
    const response = await fetch(url);
    const data = await response.json();
    if (data.routes && data.routes[0]) {
      return data.routes[0].geometry.coordinates.map(
        ([lng, lat]: [number, number]) => [lat, lng]
      );
    }
    return [];
  } catch {
    return [];
  }
}

// --- Leaflet icons (created once outside component) ---
const liveBusIcon = new L.Icon({
  iconUrl: busMarkerUrl,
  iconSize: [40, 40],
  iconAnchor: [20, 40],
  popupAnchor: [0, -36],
  shadowUrl: markerShadow,
  shadowSize: [41, 41],
  shadowAnchor: [13, 41],
});

const startIcon = new L.Icon({
  iconUrl: startIconUrl,
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -28],
});
const endIcon = new L.Icon({
  iconUrl: endIconUrl,
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -28],
});

// --- Throttle hook: only invokes callback at most once per `delay` ms ---
function useThrottledEffect(callback: () => void, deps: any[], delay: number) {
  const lastRun = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const now = Date.now();
    const remaining = delay - (now - lastRun.current);

    if (remaining <= 0) {
      lastRun.current = now;
      callback();
    } else {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        lastRun.current = Date.now();
        callback();
      }, remaining);
    }

    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

// --- Child component that uses useMap() to control the Leaflet map instance ---
const MapAutoFocus: React.FC<{
  busLocation: BusLocation | null;
  routePoints: [number, number][];
}> = ({ busLocation, routePoints }) => {
  const map = useMap();
  const hasFitRoute = useRef(false);
  const lastFocusTime = useRef(0);

  // Auto-center on bus when location updates (throttled to max once per 3s)
  useEffect(() => {
    if (!busLocation) return;
    const now = Date.now();
    if (now - lastFocusTime.current < 3000) return;
    lastFocusTime.current = now;
    map.setView([busLocation.latitude, busLocation.longitude], 15, { animate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busLocation?.latitude, busLocation?.longitude, map]);

  // Fit to route bounds once when no bus location yet
  useEffect(() => {
    if (busLocation || hasFitRoute.current) return;
    if (routePoints.length > 1) {
      const validPoints = routePoints.filter(pt => pt.every(n => typeof n === 'number' && !isNaN(n)));
      if (validPoints.length > 1) {
        const bounds = L.latLngBounds(validPoints as [number, number][]);
        map.fitBounds(bounds, { padding: [40, 40], animate: true });
        hasFitRoute.current = true;
      }
    }
  }, [busLocation, routePoints, map]);

  return null;
};

const MobileBusMap: React.FC<MobileBusMapProps> = ({ busId, route, bus, defaultZoom = 12 }) => {
  const { t } = useTranslation();

  // --- WebSocket live bus location ---
  const wsUrlBase = API.replace(/\/api\/?$/, '').replace(/^http/, 'ws');
  const [wsFailed, setWsFailed] = useState(false);
  const busLocation = useBusLocationWebSocket(busId, wsUrlBase, {
    onError: () => setWsFailed(true)
  });

  // --- Loading state: turns off when we get data, route loads, or after timeout ---
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (busLocation) setLoading(false);
  }, [busLocation]);
  // Clear loading once route data is available (map has something to show)
  useEffect(() => {
    if (route && (route.start_latitude || (route.stops && route.stops.length > 0))) {
      setLoading(false);
    }
  }, [route]);
  // Failsafe timeout (reduced from 8s → 4s)
  useEffect(() => {
    const timeout = setTimeout(() => setLoading(false), 4000);
    return () => clearTimeout(timeout);
  }, []);

  // --- Offline cache logic ---
  const CACHE_KEY = `mobilebusmap_last_location_${busId}`;
  useEffect(() => {
    if (navigator.onLine && busLocation && busLocation.latitude && busLocation.longitude) {
      localStorage.setItem(CACHE_KEY, JSON.stringify(busLocation));
    }
  }, [busLocation, CACHE_KEY]);

  const [offlineLocation, setOfflineLocation] = useState<any>(null);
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
  }, [busId, CACHE_KEY]);

  // --- Display state ---
  const [busAddress, setBusAddress] = useState<string>("");
  const [busStatus, setBusStatus] = useState<string>("");
  const [upcomingStop, setUpcomingStop] = useState<string>("");
  const [eta, setEta] = useState<string>('N/A');
  const [avgSpeed, setAvgSpeed] = useState<string>('N/A');
  const [routeCoords, setRouteCoords] = useState<[number, number][]>([]);

  // --- Throttled ETA fetch (at most once every 10s, not on every WS tick) ---
  useThrottledEffect(() => {
    if (!busLocation || !route) {
      setEta('N/A');
      setAvgSpeed('N/A');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await api.post(`${API}/bus-eta`, {
          bus_lat: busLocation.latitude,
          bus_lon: busLocation.longitude,
          speed: bus?.speed,
          route_id: route.id || bus?.route,
        });
        if (cancelled) return;
        if (res.data && typeof res.data.eta_minutes !== 'undefined' && res.data.eta_minutes !== null) {
          setEta(res.data.eta_minutes + ' min');
          setAvgSpeed(res.data.used_speed ? res.data.used_speed + ' km/h' : 'N/A');
        } else {
          setEta('N/A');
          setAvgSpeed('N/A');
        }
      } catch {
        if (!cancelled) {
          setEta('N/A');
          setAvgSpeed('N/A');
        }
      }
    })();
    return () => { cancelled = true; };
  }, [busLocation?.latitude, busLocation?.longitude, route?.id, bus?.speed], 10000);

  // --- Memoize route points so it doesn't change every render ---
  const routePoints: [number, number][] = useMemo(() => {
    let points: [number, number][] = [];
    if (route && Array.isArray(route.stops) && route.stops.length > 1 && route.stops.every((stop: any) => stop && (stop.lat || stop.latitude) && (stop.lng || stop.longitude))) {
      points = route.stops.map((stop: any) => [
        Number(stop.lat ?? stop.latitude),
        Number(stop.lng ?? stop.longitude)
      ]) as [number, number][];
    } else if (route && route.start_latitude && route.start_longitude && route.end_latitude && route.end_longitude) {
      points = [
        [Number(route.start_latitude), Number(route.start_longitude)],
        [Number(route.end_latitude), Number(route.end_longitude)],
      ];
    }
    return points.filter(pt => Array.isArray(pt) && pt.length === 2 && pt.every(n => typeof n === 'number' && !isNaN(n)));
  }, [route]);

  // --- Bus status & upcoming stop detection ---
  useEffect(() => {
    if (!route || !busLocation) {
      setBusStatus("");
      setUpcomingStop("");
      return;
    }

    const hasStart = typeof route.start_latitude === 'number' && typeof route.start_longitude === 'number';
    const hasEnd = typeof route.end_latitude === 'number' && typeof route.end_longitude === 'number';

    if (!hasStart || !hasEnd) {
      setBusStatus("en_route");
      setUpcomingStop("");
      return;
    }

    const startDist = haversine(busLocation.latitude, busLocation.longitude, route.start_latitude, route.start_longitude);
    const endDist = haversine(busLocation.latitude, busLocation.longitude, route.end_latitude, route.end_longitude);

    // Thresholds in meters
    const NEAR_THRESHOLD = 200;

    if (endDist < NEAR_THRESHOLD) {
      setBusStatus("reached_destination");
      setUpcomingStop("");
    } else if (startDist < NEAR_THRESHOLD) {
      setBusStatus("just_started");
      setUpcomingStop(formatStopLabel(route.stops?.[0]) || "");
    } else {
      // Determine if bus hasn't left the origin area (within 2x threshold of start AND far from end)
      const routeDist = haversine(route.start_latitude, route.start_longitude, route.end_latitude, route.end_longitude);
      const progressRatio = routeDist > 0 ? 1 - (endDist / routeDist) : 0;

      if (progressRatio < 0.02 && startDist < NEAR_THRESHOLD * 5) {
        setBusStatus("not_started");
        setUpcomingStop("");
      } else {
        setBusStatus("en_route");

        // Find the nearest UPCOMING stop (one that is ahead of the bus, not behind it)
        if (route.stops && route.stops.length > 0) {
          let bestStop = "";
          let bestDist = Infinity;

          for (const stop of route.stops) {
            const coords = getStopCoords(stop);
            if (!coords) continue;
            const distToStop = haversine(busLocation.latitude, busLocation.longitude, coords.lat, coords.lng);
            // Only consider stops that are ahead (closer to end than the bus is to the end, or within reason)
            const stopDistToEnd = haversine(coords.lat, coords.lng, route.end_latitude, route.end_longitude);
            if (stopDistToEnd < endDist && distToStop < bestDist) {
              bestDist = distToStop;
              bestStop = formatStopLabel(stop);
            }
          }
          // Fallback: if no "ahead" stop found, pick the nearest one
          if (!bestStop) {
            for (const stop of route.stops) {
              const coords = getStopCoords(stop);
              if (!coords) continue;
              const distToStop = haversine(busLocation.latitude, busLocation.longitude, coords.lat, coords.lng);
              if (distToStop < bestDist) {
                bestDist = distToStop;
                bestStop = formatStopLabel(stop);
              }
            }
          }
          setUpcomingStop(bestStop);
        } else {
          setUpcomingStop("");
        }
      }
    }
  }, [route, busLocation]);

  // --- Fetch road-snapped route from OSRM, fallback to straight routePoints ---
  useEffect(() => {
    let cancelled = false;
    if (
      route?.start_latitude &&
      route?.start_longitude &&
      route?.end_latitude &&
      route?.end_longitude
    ) {
      getRoadRoute(
        route.start_latitude,
        route.start_longitude,
        route.end_latitude,
        route.end_longitude
      ).then(coords => {
        if (cancelled) return;
        if (coords.length > 0) {
          setRouteCoords(coords);
        } else {
          // Fallback: use straight-line routePoints if OSRM fails
          setRouteCoords(routePoints);
        }
      });
    }
    return () => { cancelled = true; };
  }, [route, routePoints]);

  // --- Fallback polling if WS has no data ---
  useEffect(() => {
    if (busLocation) return;
    let cancelled = false;
    const fetchLocation = async () => {
      try {
        const all = await busLocationAPI.getAllLocations();
        if (cancelled) return;
        const match = (a: any, b: any) => a && b && String(a) === String(b);
        const busLoc = all.find((b: any) =>
          match(b.id, busId) ||
          match(b.bus_id, busId) ||
          match(b.busNumber, busId) ||
          match(b.number, busId)
        );
        if (busLoc && busLoc.latitude && busLoc.longitude) {
          setBusAddress(`${busLoc.latitude}, ${busLoc.longitude}`);
          setLoading(false);
        }
      } catch { /* ignored */ }
    };
    fetchLocation();
    const interval = setInterval(fetchLocation, 15000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [busId, busLocation]);

  // --- Throttled reverse geocode (at most once every 15s) ---
  useThrottledEffect(() => {
    if (!busLocation) {
      setBusAddress("");
      return;
    }
    let cancelled = false;
    reverseGeocodeAPI.getAddress(busLocation.latitude, busLocation.longitude)
      .then(data => {
        if (cancelled) return;
        if (data.address) {
          const name = data.address.bus_station || data.address.suburb || data.address.town || data.address.city || data.address.village || "";
          let district = data.address.county || data.address.state_district || "";
          const state = data.address.state || "";
          const country = data.address.country || "";
          if (name && district && name.toLowerCase() === district.toLowerCase()) district = "";
          setBusAddress([name, district, state, country].filter(Boolean).join(", "));
        } else {
          setBusAddress(data.display_name || `${busLocation.latitude}, ${busLocation.longitude}`);
        }
      })
      .catch(() => {
        if (!cancelled) setBusAddress(`${busLocation.latitude}, ${busLocation.longitude}`);
      });
    return () => { cancelled = true; };
  }, [busLocation?.latitude, busLocation?.longitude], 15000);

  // --- Determine map center ---
  let center: [number, number] = fallbackCenter;
  if (busLocation) center = [busLocation.latitude, busLocation.longitude];
  else if (offlineLocation) center = [offlineLocation.latitude, offlineLocation.longitude];
  else if (routePoints.length > 0 && routePoints[0].every(n => typeof n === 'number' && !isNaN(n))) center = routePoints[0];

  // --- Safe route coordinate checks ---
  const hasValidStart = route && typeof route.start_latitude === 'number' && typeof route.start_longitude === 'number';
  const hasValidEnd = route && typeof route.end_latitude === 'number' && typeof route.end_longitude === 'number';

  // --- Status label helper ---
  const getStatusLabel = useCallback((status: string) => {
    switch (status) {
      case 'not_started': return t('mobilebusmap.not_started', 'Not started');
      case 'just_started': return t('mobilebusmap.just_started', 'Just started');
      case 'en_route': return t('mobilebusmap.en_route', 'En route');
      case 'reached_destination': return t('mobilebusmap.reached', 'Reached');
      default: return '-';
    }
  }, [t]);

  return (
    <div className="w-full flex flex-col">
      <div className="w-full h-[380px] sm:h-[420px] md:h-[480px] rounded-2xl overflow-hidden relative">
        <MapContainer
          center={center}
          zoom={busLocation ? 15 : defaultZoom}
          scrollWheelZoom={true}
          className="w-full h-full"
          zoomControl={false}
          dragging={true}
          style={{ borderRadius: '1.5rem', minHeight: 250 }}
        >
          <MapAutoFocus busLocation={busLocation} routePoints={routePoints} />
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution="&copy; OpenStreetMap contributors"
          />
          {routeCoords.length > 0 && (
            <Polyline
              positions={routeCoords}
              color="#E2231A"
              weight={4}
              opacity={0.8}
              dashArray="8 4"
            />
          )}
          {/* Start marker (only if valid coords) */}
          {hasValidStart && (
            <Marker position={[route.start_latitude, route.start_longitude]} icon={startIcon} />
          )}
          {/* End marker (only if valid coords) */}
          {hasValidEnd && (
            <Marker position={[route.end_latitude, route.end_longitude]} icon={endIcon} />
          )}
          {/* Bus marker: show when we have location and bus isn't at destination or hasn't started */}
          {(busLocation || offlineLocation) && busStatus !== 'reached_destination' && busStatus !== 'not_started' && (
            <Marker position={busLocation ? [busLocation.latitude, busLocation.longitude] : [offlineLocation.latitude, offlineLocation.longitude]} icon={liveBusIcon}>
              <Popup>
                <div style={{ minWidth: 180 }}>
                  <div className="font-bold text-[#E2231A] text-lg mb-1">{t('mobilebusmap.bus', 'Bus')} {bus?.number || busId}</div>
                  <div className="text-xs text-[#A0A0A0] mb-2">{t('mobilebusmap.last_update', 'Last update')}: {busLocation?.timestamp ? new Date(busLocation.timestamp).toLocaleTimeString() : offlineLocation?.timestamp ? new Date(offlineLocation.timestamp).toLocaleTimeString() : t('mobilebusmap.na', 'N/A')}</div>
                  <div className="mb-2">
                    <b>{t('mobilebusmap.route', 'Route')}:</b> {route?.route_name || bus?.route || '-'}
                  </div>
                  {bus && (
                    <>
                      <div><b>{t('mobilebusmap.status', 'Status')}:</b> {bus.status}</div>
                      <div><b>{t('mobilebusmap.occupancy', 'Occupancy')}:</b> {bus.currentOccupancy}/{bus.capacity}</div>
                      <div><b>{t('mobilebusmap.driver', 'Driver')}:</b> {bus.driver?.name || t('mobilebusmap.na', 'N/A')}</div>
                      <div><b>{t('mobilebusmap.amenities', 'Amenities')}:</b> {(bus.amenities || []).join(', ')}</div>
                    </>
                  )}
                  <div><b>{t('mobilebusmap.current_status', 'Current Status')}:</b> {getStatusLabel(busStatus)}</div>
                  <div><b>{t('mobilebusmap.destination', 'Destination')}:</b> {hasValidEnd ? `${route.end_latitude}, ${route.end_longitude}` : '-'}</div>
                  <div className="mt-2 text-xs text-[#6B6B6B]">Lat: {busLocation ? busLocation.latitude : offlineLocation.latitude}, Lng: {busLocation ? busLocation.longitude : offlineLocation.longitude}</div>
                  {!busLocation && offlineLocation && (
                    <div className="text-yellow-600 font-semibold mt-2">{t('mobilebusmap.offline_cache', 'Offline: Showing last known location')}</div>
                  )}
                </div>
              </Popup>
            </Marker>
          )}
          <ZoomControl position="bottomright" />
        </MapContainer>
        {loading && (
          <div className="absolute left-1/2 -translate-x-1/2 top-2 z-[1000] bg-dark-card border border-dark-border rounded-2xl px-5 py-2 text-[#A0A0A0] text-sm">{t('mobilebusmap.loading', 'Loading bus location...')}</div>
        )}
        {wsFailed && !busLocation && !offlineLocation && !loading && (
          <div className="absolute left-1/2 -translate-x-1/2 top-2 z-[1000] bg-red-900/80 border border-red-600 rounded-2xl px-5 py-2 text-red-200 text-sm">
            {t('mobilebusmap.ws_failed', 'Live connection failed. Showing last known data.')}
          </div>
        )}
      </div>
      {/* ETA Info Card below map */}
      <div className="mt-3 px-1">
        <div className="bg-dark-card border border-dark-border rounded-2xl px-4 py-3 flex flex-wrap gap-x-6 gap-y-2 items-center text-sm">
          {busAddress && (
            <div className="flex items-center gap-1.5">
              <span className="text-[#A0A0A0]">{t('mobilebusmap.location', 'Location')}:</span>
              <span className="text-white font-medium truncate max-w-[200px]">{busAddress}</span>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <span className="text-[#A0A0A0]">{t('mobilebusmap.eta_label', 'ETA')}:</span>
            <span className="text-white font-medium">{eta}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[#A0A0A0]">{t('mobilebusmap.speed_label', 'Speed')}:</span>
            <span className="text-white font-medium">{avgSpeed}</span>
          </div>
          {busStatus && (
            <div className="flex items-center gap-1.5">
              <span className="text-[#A0A0A0]">{t('mobilebusmap.status', 'Status')}:</span>
              <span className={`font-semibold ${busStatus === 'reached_destination' ? 'text-green-400' : busStatus === 'en_route' ? 'text-blue-400' : busStatus === 'not_started' ? 'text-yellow-400' : 'text-white'}`}>{getStatusLabel(busStatus)}</span>
            </div>
          )}
          {upcomingStop && (
            <div className="flex items-center gap-1.5">
              <span className="text-[#A0A0A0]">{t('mobilebusmap.next_stop', 'Next Stop')}:</span>
              <span className="text-white font-medium">{upcomingStop}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MobileBusMap;
