import React, { useEffect, useMemo, useState, useRef, useCallback } from 'react';
import { useMultiBusLocationWebSocket } from '../../lib/useBusLocationWebSocket';
import { useTranslation } from 'react-i18next';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import busMarkerUrl from '../../assets/bus-marker.svg';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import { Bus } from '../../types';
import { busLocationAPI, reverseGeocodeAPI } from '../../lib/api';

const API = import.meta.env.VITE_API_BASE_URL;

const busIcon = new L.Icon({
  iconUrl: busMarkerUrl,
  iconSize: [40, 40],
  iconAnchor: [20, 40],
  popupAnchor: [0, -36],
  shadowUrl: markerShadow,
  shadowSize: [41, 41],
  shadowAnchor: [13, 41],
});

const DEFAULT_CENTER: [number, number] = [28.6139, 77.2090]; // Delhi as default

// Helper to fit map to live/fallback bus markers (debounced to avoid layout thrashing)
const FitBounds: React.FC<{ buses: Bus[]; liveLocations: Record<string, any>; fallbackLocations: Record<string, any>; }> = ({ buses, liveLocations, fallbackLocations }) => {
  const map = useMap();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const positions: [number, number][] = buses.map(bus => {
        const live = liveLocations[bus.id];
        if (live && live.latitude && live.longitude) {
          return [live.latitude, live.longitude];
        } else if (fallbackLocations[bus.id]) {
          return [fallbackLocations[bus.id].latitude, fallbackLocations[bus.id].longitude];
        }
        return undefined;
      }).filter(Boolean) as [number, number][];
      if (positions.length === 1) {
        map.setView(positions[0], 14);
      } else if (positions.length > 1) {
        map.fitBounds(positions, { padding: [50, 50] });
      }
    }, 500); // debounce 500ms to avoid re-fitting on every WS tick
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [buses, liveLocations, fallbackLocations, map]);
  return null;
};

interface BusMapProps {
  buses?: Bus[];
}

const BusMap: React.FC<BusMapProps> = ({ buses = [] }) => {
  const wsUrlBase = API ? API.replace(/\/api\/?$/, '').replace(/^http/, 'ws') : '';
  const { t } = useTranslation();

  // Use a single hook to manage WebSocket connections for all buses
  const busIds = useMemo(() => (buses || []).map(b => b.id), [buses]);
  const liveLocations = useMultiBusLocationWebSocket(busIds, wsUrlBase);

  // --- Offline cache logic ---
  const CACHE_KEY = 'busmap_last_locations';
  useEffect(() => {
    if (navigator.onLine) {
      const toCache: Record<string, any> = {};
      Object.entries(liveLocations).forEach(([id, loc]) => {
        if (loc && loc.latitude && loc.longitude) {
          toCache[id] = loc;
        }
      });
      if (Object.keys(toCache).length > 0) {
        localStorage.setItem(CACHE_KEY, JSON.stringify(toCache));
      }
    }
  }, [liveLocations]);

  const [offlineLocations, setOfflineLocations] = useState<Record<string, any>>({});
  useEffect(() => {
    function handleOffline() {
      try {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) setOfflineLocations(JSON.parse(cached));
      } catch { /* ignored */ }
    }
    function handleOnline() {
      setOfflineLocations({});
    }
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    if (!navigator.onLine) handleOffline();
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  // State to store fallback locations
  const [fallbackLocations, setFallbackLocations] = useState<Record<string, any>>({});
  const [busAddresses, setBusAddresses] = useState<Record<string, string>>({});

  // Fallback: fetch last known location from backend if WebSocket fails
  useEffect(() => {
    let cancelled = false;
    const fetchFallbacks = async () => {
      const failedIds = buses.filter(b => !liveLocations[b.id]).map(b => b.id);
      if (failedIds.length === 0) return;
      try {
        const all = await busLocationAPI.getAllLocations();
        if (cancelled) return;
        const fallback: Record<string, any> = {};
        for (const id of failedIds) {
          const found = all.find((b: any) => String(b.id) === String(id) || String(b.bus_id) === String(id) || String(b.busNumber) === String(id));
          if (found && found.latitude && found.longitude) {
            fallback[id] = found;
          }
        }
        setFallbackLocations(prev => ({ ...prev, ...fallback }));
      } catch { /* ignored */ }
    };
    fetchFallbacks();
    return () => { cancelled = true; };
  }, [buses, liveLocations]);

  // Throttled reverse geocode: at most once per 15s, batch all buses
  const lastGeocode = useRef(0);
  const geocodeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const doGeocode = useCallback(async () => {
    const updates: Record<string, string> = {};
    for (const bus of buses) {
      let lat: number | undefined, lon: number | undefined;
      const location = liveLocations[bus.id];
      if (location && location.latitude && location.longitude) {
        lat = location.latitude;
        lon = location.longitude;
      } else if (fallbackLocations[bus.id]) {
        lat = fallbackLocations[bus.id].latitude;
        lon = fallbackLocations[bus.id].longitude;
      }
      if (lat && lon) {
        try {
          const res = await reverseGeocodeAPI.getAddress(lat, lon);
          updates[bus.id] = res.display_name || `${lat}, ${lon}`;
        } catch {
          updates[bus.id] = `${lat}, ${lon}`;
        }
      }
    }
    setBusAddresses(prev => ({ ...prev, ...updates }));
  }, [buses, liveLocations, fallbackLocations]);

  useEffect(() => {
    const now = Date.now();
    const THROTTLE_MS = 15000;
    const remaining = THROTTLE_MS - (now - lastGeocode.current);

    if (remaining <= 0) {
      lastGeocode.current = now;
      doGeocode();
    } else {
      if (geocodeTimer.current) clearTimeout(geocodeTimer.current);
      geocodeTimer.current = setTimeout(() => {
        lastGeocode.current = Date.now();
        doGeocode();
      }, remaining);
    }
    return () => { if (geocodeTimer.current) clearTimeout(geocodeTimer.current); };
  }, [doGeocode]);

  return (
    <div className="map-container-wrapper w-full h-[600px] rounded-2xl overflow-hidden shadow-xl border border-dark-border relative">
      <MapContainer center={DEFAULT_CENTER as [number, number]} zoom={12} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://osm.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitBounds buses={buses} liveLocations={liveLocations} fallbackLocations={fallbackLocations} />
        {(buses || []).map(bus => {
          const location = liveLocations[bus.id];
          let lat, lon, isOffline = false;
          if (location && location.latitude && location.longitude) {
            lat = location.latitude;
            lon = location.longitude;
          } else if (fallbackLocations[bus.id]) {
            lat = fallbackLocations[bus.id].latitude;
            lon = fallbackLocations[bus.id].longitude;
          } else if (offlineLocations[bus.id]) {
            lat = offlineLocations[bus.id].latitude;
            lon = offlineLocations[bus.id].longitude;
            isOffline = true;
          }
          if (lat && lon) {
            return (
              <Marker
                key={bus.id}
                position={[lat, lon]}
                icon={busIcon}
              >
                <Popup>
                  <div>
                    <strong>{t('bus_map.bus', 'Bus')}:</strong> {(bus as any).busNumber || bus.number || bus.route || bus.id}<br />
                    <strong>{t('bus_map.driver', 'Driver')}:</strong> {bus.driver?.name || (bus as any).driverName || t('bus_map.na', 'N/A')}<br />
                    <strong>{t('bus_map.location', 'Location')}:</strong> {lat}, {lon}<br />
                    <span className="text-xs text-[#A0A0A0]">{busAddresses[bus.id] || ''}</span>
                    {isOffline && (
                      <span className="text-yellow-600 font-semibold block mt-2">{t('bus_map.offline_cache', 'Offline: Showing last known location')}</span>
                    )}
                    {!location && !isOffline && fallbackLocations[bus.id] && (
                      <span className="text-red-500 font-semibold block mt-2">{t('bus_map.driver_not_sharing', 'Driver is not started sharing location yet')}</span>
                    )}
                  </div>
                </Popup>
              </Marker>
            );
          }
          return null;
        })}
      </MapContainer>
      {buses.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-dark/80 text-[#A0A0A0] z-10">{t('bus_map.no_bus_selected', 'No bus selected')}</div>
      )}
    </div>
  );
};

export default BusMap;
