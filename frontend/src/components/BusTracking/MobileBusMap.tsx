import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useTranslation } from 'react-i18next';

import { freshestLocation, useBusLocationWebSocket, type BusLocation } from '../../lib/useBusLocationWebSocket';
import { busAPI, busLocationAPI, reverseGeocodeAPI } from '../../lib/api';
import api from '../../lib/api';
import { API_BASE_URL, WS_BASE_URL } from '../../config';
import MapView, { type MapMarker } from './MapView';
import type { MapPoint } from './mapUtils';
import {
  buildRouteEndpoints,
  formatStopLabel,
  getRoadRoute,
  getStopCoords,
  haversine,
  toNum,
  uniquePoints,
} from './mapUtils';
import busMarkerUrl from '../../assets/bus-marker.svg';
import startIconUrl from '../../assets/start-marker.png';
import endIconUrl from '../../assets/end-marker.png';

const API = API_BASE_URL;
const FALLBACK_CENTER: MapPoint = { lat: 28.6139, lng: 77.2090 };
const UNKNOWN_BUS_LABEL = '-';
const FALLBACK_POLL_INTERVAL_MS = 3000;

interface MobileBusMapProps {
  busId: string;
  route?: any;
  bus?: any;
  defaultZoom?: number;
  followSelectedBus?: boolean;
}

function useThrottledEffect(callback: () => void | (() => void), deps: React.DependencyList, delay: number) {
  const lastRun = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cleanup: void | (() => void);
    const now = Date.now();
    const remaining = delay - (now - lastRun.current);

    if (remaining <= 0) {
      lastRun.current = now;
      cleanup = callback();
    } else {
      if (timer.current) {
        clearTimeout(timer.current);
      }
      timer.current = setTimeout(() => {
        lastRun.current = Date.now();
        cleanup = callback();
      }, remaining);
    }

    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
      if (typeof cleanup === 'function') {
        cleanup();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

const MobileBusMap: React.FC<MobileBusMapProps> = ({
  busId,
  route,
  bus,
  defaultZoom = 12,
  followSelectedBus = true,
}) => {
  const { t } = useTranslation();
  const TRACKING_DEBUG = import.meta.env.VITE_TRACKING_DEBUG === 'true';
  const [wsFailed, setWsFailed] = useState(false);
  const [initialTimeout, setInitialTimeout] = useState(true);
  const [offlineLocation, setOfflineLocation] = useState<any>(null);
  const [fallbackLocation, setFallbackLocation] = useState<any>(null);
  const [busAddress, setBusAddress] = useState('');
  const [busStatus, setBusStatus] = useState('');
  const [upcomingStop, setUpcomingStop] = useState('');
  const [eta, setEta] = useState('N/A');
  const [avgSpeed, setAvgSpeed] = useState('N/A');
  const [routeCoords, setRouteCoords] = useState<MapPoint[]>([]);
  const [resolvedBusNumber, setResolvedBusNumber] = useState('');
  const [fallbackFetchAttempted, setFallbackFetchAttempted] = useState(false);

  const busLocation = useBusLocationWebSocket(busId, WS_BASE_URL, {
    onError: () => setWsFailed(true),
    onRecovery: () => setWsFailed(false),
    busNumber:
      bus?.busNumber?.toString().trim() ||
      bus?.number?.toString().trim() ||
      UNKNOWN_BUS_LABEL,
  });

  useEffect(() => {
    setWsFailed(false);
    setInitialTimeout(true);
    setOfflineLocation(null);
    setFallbackLocation(null);
    setBusAddress('');
    setBusStatus('');
    setUpcomingStop('');
    setEta('N/A');
    setAvgSpeed('N/A');
    setRouteCoords([]);
    setFallbackFetchAttempted(false);

    if (TRACKING_DEBUG && busId) {
      const wsUrl = `${WS_BASE_URL.replace(/\/$/, '')}/ws/bus-location/${busId}`;
      console.debug('[MobileBusMap] bus switched:', { busId, wsUrl });
    }
  }, [TRACKING_DEBUG, busId]);

  useEffect(() => {
    let cancelled = false;
    const resolveBusNumber = async (): Promise<void> => {
      const inlineNumber = bus?.busNumber?.toString().trim() || bus?.number?.toString().trim();
      if (inlineNumber) {
        setResolvedBusNumber(inlineNumber);
        return;
      }
      if (!busId) {
        setResolvedBusNumber(UNKNOWN_BUS_LABEL);
        return;
      }
      try {
        const data = await busAPI.getBus(busId);
        if (cancelled) {
          return;
        }
        const apiNumber = data?.busNumber?.toString().trim() || data?.number?.toString().trim();
        setResolvedBusNumber(apiNumber || UNKNOWN_BUS_LABEL);
      } catch {
        if (!cancelled) {
          setResolvedBusNumber(UNKNOWN_BUS_LABEL);
        }
      }
    };
    resolveBusNumber();
    return () => {
      cancelled = true;
    };
  }, [bus, busId]);

  const displayBusLabel = resolvedBusNumber || bus?.busNumber || bus?.number || UNKNOWN_BUS_LABEL;

  useEffect(() => {
    const timer = setTimeout(() => setInitialTimeout(false), 3000);
    return () => clearTimeout(timer);
  }, [busId]);

  const routeHasData = !!(route && (
    toNum(route.start_latitude) !== null ||
    (Array.isArray(route.stops) && route.stops.length > 0)
  ));
  const loading = initialTimeout && !busLocation && !routeHasData;

  const cacheKey = `mobilebusmap_last_location_${busId}`;
  useEffect(() => {
    if (navigator.onLine && busLocation?.latitude && busLocation?.longitude) {
      localStorage.setItem(cacheKey, JSON.stringify(busLocation));
    }
  }, [busLocation, cacheKey]);

  useEffect(() => {
    function handleOffline(): void {
      try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          setOfflineLocation(JSON.parse(cached));
        }
      } catch {
        setOfflineLocation(null);
      }
    }

    function handleOnline(): void {
      setOfflineLocation(null);
    }

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    if (!navigator.onLine) {
      handleOffline();
    }

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [cacheKey]);

  const effectiveLocation: BusLocation | null = freshestLocation(busLocation, fallbackLocation, offlineLocation);

  useThrottledEffect(() => {
    if (!effectiveLocation || !route) {
      setEta('N/A');
      setAvgSpeed('N/A');
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const response = await api.post(`${API}/bus-eta`, {
          bus_lat: effectiveLocation.latitude,
          bus_lon: effectiveLocation.longitude,
          speed_mps: effectiveLocation?.speed,
          route_id: route.id || bus?.route,
        });
        if (cancelled) {
          return;
        }
        if (response.data && response.data.eta_minutes !== undefined && response.data.eta_minutes !== null) {
          setEta(`${response.data.eta_minutes} min`);
          setAvgSpeed(response.data.used_speed ? `${response.data.used_speed} km/h` : 'N/A');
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

    return () => {
      cancelled = true;
    };
  }, [effectiveLocation?.latitude, effectiveLocation?.longitude, route?.id, effectiveLocation?.speed], 10000);

  const routePoints = useMemo(() => {
    if (Array.isArray(route?.stops) && route.stops.length > 1) {
      return route.stops
        .map((stop: unknown) => getStopCoords(stop))
        .filter((point: MapPoint | null): point is MapPoint => !!point);
    }
    return buildRouteEndpoints(route);
  }, [route]);

  useEffect(() => {
    if (!route || !effectiveLocation) {
      setBusStatus('');
      setUpcomingStop('');
      return;
    }

    const startLat = toNum(route.start_latitude);
    const startLng = toNum(route.start_longitude);
    const endLat = toNum(route.end_latitude);
    const endLng = toNum(route.end_longitude);

    if (startLat === null || startLng === null || endLat === null || endLng === null) {
      setBusStatus('en_route');
      setUpcomingStop('');
      return;
    }

    const startDistance = haversine(effectiveLocation.latitude, effectiveLocation.longitude, startLat, startLng);
    const endDistance = haversine(effectiveLocation.latitude, effectiveLocation.longitude, endLat, endLng);
    const nearThreshold = 200;

    if (endDistance < nearThreshold) {
      setBusStatus('reached_destination');
      setUpcomingStop('');
      return;
    }

    if (startDistance < nearThreshold) {
      setBusStatus('just_started');
      setUpcomingStop(formatStopLabel(route.stops?.[0]) || '');
      return;
    }

    const routeDistance = haversine(startLat, startLng, endLat, endLng);
    const progressRatio = routeDistance > 0 ? 1 - endDistance / routeDistance : 0;
    if (progressRatio < 0.02 && startDistance < nearThreshold * 5) {
      setBusStatus('not_started');
      setUpcomingStop('');
      return;
    }

    setBusStatus('en_route');

    const stops = Array.isArray(route.stops) ? route.stops : [];
    let bestStop = '';
    let bestDistance = Infinity;
    stops.forEach((stop: unknown) => {
      const coords = getStopCoords(stop);
      if (!coords) {
        return;
      }
      const distanceToStop = haversine(effectiveLocation.latitude, effectiveLocation.longitude, coords.lat, coords.lng);
      const stopDistanceToEnd = haversine(coords.lat, coords.lng, endLat, endLng);
      if (stopDistanceToEnd < endDistance && distanceToStop < bestDistance) {
        bestDistance = distanceToStop;
        bestStop = formatStopLabel(stop);
      }
    });

    if (!bestStop) {
      stops.forEach((stop: unknown) => {
        const coords = getStopCoords(stop);
        if (!coords) {
          return;
        }
        const distanceToStop = haversine(effectiveLocation.latitude, effectiveLocation.longitude, coords.lat, coords.lng);
        if (distanceToStop < bestDistance) {
          bestDistance = distanceToStop;
          bestStop = formatStopLabel(stop);
        }
      });
    }

    setUpcomingStop(bestStop);
  }, [effectiveLocation, route]);

  useEffect(() => {
    let cancelled = false;
    const endpoints = buildRouteEndpoints(route);
    if (endpoints.length === 2) {
      getRoadRoute(endpoints[0].lat, endpoints[0].lng, endpoints[1].lat, endpoints[1].lng).then((coords) => {
        if (!cancelled) {
          setRouteCoords(coords.length > 0 ? coords : routePoints);
        }
      });
    } else {
      setRouteCoords(routePoints);
    }
    return () => {
      cancelled = true;
    };
  }, [route, routePoints]);

  useEffect(() => {
    if (!wsFailed) {
      setFallbackFetchAttempted(false);
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let failures = 0;
    const baseDelayMs = FALLBACK_POLL_INTERVAL_MS;
    const maxDelayMs = 30000;
    const fetchLocation = async (): Promise<void> => {
      try {
        setFallbackFetchAttempted(true);
        if (TRACKING_DEBUG) {
          const fallbackUrl = `${API}/bus-locations-realtime/${encodeURIComponent(busId)}`;
          console.debug('[MobileBusMap] fallback request:', fallbackUrl);
        }
        const busLoc = await busLocationAPI.getLocation(busId);
        if (cancelled) {
          return;
        }
        if (TRACKING_DEBUG) {
          console.debug('[MobileBusMap] fallback response:', {
            requestedBusId: busId,
            responseBusId: busLoc?.bus_id || busLoc?.id,
            latitude: busLoc?.latitude,
            longitude: busLoc?.longitude,
          });
        }
        if (busLoc?.latitude && busLoc?.longitude) {
          setFallbackLocation(busLoc);
        }
        failures = 0;
      } catch {
        // Ignore fallback polling failures.
        failures += 1;
      } finally {
        if (!cancelled) {
          const jitter = Math.floor(Math.random() * 300);
          const delay = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, Math.min(failures, 3))) + jitter;
          timer = setTimeout(fetchLocation, delay);
        }
      }
    };

    fetchLocation();

    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [TRACKING_DEBUG, busId, wsFailed]);

  useThrottledEffect(() => {
    if (!effectiveLocation) {
      setBusAddress('');
      return;
    }

    let cancelled = false;
    reverseGeocodeAPI.getAddress(effectiveLocation.latitude, effectiveLocation.longitude)
      .then((data) => {
        if (cancelled) {
          return;
        }
        if (data.address) {
          const name = data.address.bus_station || data.address.suburb || data.address.town || data.address.city || data.address.village || '';
          let district = data.address.county || data.address.state_district || '';
          const state = data.address.state || '';
          const country = data.address.country || '';
          if (name && district && name.toLowerCase() === district.toLowerCase()) {
            district = '';
          }
          setBusAddress([name, district, state, country].filter(Boolean).join(', '));
        } else {
          setBusAddress(data.display_name || `${effectiveLocation.latitude}, ${effectiveLocation.longitude}`);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBusAddress(`${effectiveLocation.latitude}, ${effectiveLocation.longitude}`);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [effectiveLocation?.latitude, effectiveLocation?.longitude], 15000);

  const getStatusLabel = useCallback((status: string) => {
    switch (status) {
      case 'not_started':
        return t('mobilebusmap.not_started', 'Not started');
      case 'just_started':
        return t('mobilebusmap.just_started', 'Just started');
      case 'en_route':
        return t('mobilebusmap.en_route', 'En route');
      case 'reached_destination':
        return t('mobilebusmap.reached', 'Reached');
      default:
        return '-';
    }
  }, [t]);

  const startPoint = buildRouteEndpoints(route)[0];
  const endPoint = buildRouteEndpoints(route)[1];

  const markers = useMemo<MapMarker[]>(() => {
    const nextMarkers: MapMarker[] = [];

    if (startPoint) {
      nextMarkers.push({
        id: 'mobile-route-start',
        position: startPoint,
        title: 'Start Point',
        iconUrl: startIconUrl,
        iconSize: { width: 32, height: 32 },
      });
    }

    if (endPoint) {
      nextMarkers.push({
        id: 'mobile-route-end',
        position: endPoint,
        title: 'End Point',
        iconUrl: endIconUrl,
        iconSize: { width: 32, height: 32 },
      });
    }

    const stops = Array.isArray(route?.stops) ? route.stops : [];
    stops.forEach((stop: unknown, index: number) => {
      const coords = getStopCoords(stop);
      if (coords) {
        nextMarkers.push({
          id: `mobile-stop-${index}`,
          position: coords,
          title: formatStopLabel(stop) || `Stop ${index + 1}`,
          infoContent: (
            <div>
              <b>{t('mobilebusmap.stop', 'Stop')}</b><br />
              {formatStopLabel(stop) || `${coords.lat}, ${coords.lng}`}
            </div>
          ),
        });
      }
    });

    if (effectiveLocation && busStatus !== 'reached_destination' && busStatus !== 'not_started') {
      nextMarkers.push({
        id: 'mobile-live-bus',
        position: { lat: effectiveLocation.latitude, lng: effectiveLocation.longitude },
        title: `${t('mobilebusmap.bus', 'Bus')} ${displayBusLabel}`,
        iconUrl: busMarkerUrl,
        iconSize: { width: 40, height: 40 },
        zIndex: 100,
        infoContent: (
          <div style={{ minWidth: 180 }}>
            <div className="font-bold text-[#E2231A] text-lg mb-1">{t('mobilebusmap.bus', 'Bus')} {displayBusLabel}</div>
            <div className="text-xs text-[#A0A0A0] mb-2">
              {t('mobilebusmap.last_update', 'Last update')}: {effectiveLocation?.timestamp ? new Date(effectiveLocation.timestamp).toLocaleTimeString() : offlineLocation?.timestamp ? new Date(offlineLocation.timestamp).toLocaleTimeString() : t('mobilebusmap.na', 'N/A')}
            </div>
            <div className="mb-2"><b>{t('mobilebusmap.route', 'Route')}:</b> {route?.route_name || bus?.route || '-'}</div>
            {bus && (
              <>
                <div><b>{t('mobilebusmap.status', 'Status')}:</b> {bus.status}</div>
                <div><b>{t('mobilebusmap.occupancy', 'Occupancy')}:</b> {bus.currentOccupancy}/{bus.capacity}</div>
                <div><b>{t('mobilebusmap.driver', 'Driver')}:</b> {bus.driver?.name || t('mobilebusmap.na', 'N/A')}</div>
                <div><b>{t('mobilebusmap.amenities', 'Amenities')}:</b> {(bus.amenities || []).join(', ')}</div>
              </>
            )}
            <div><b>{t('mobilebusmap.current_status', 'Current Status')}:</b> {getStatusLabel(busStatus)}</div>
            <div><b>{t('mobilebusmap.destination', 'Destination')}:</b> {endPoint ? `${endPoint.lat}, ${endPoint.lng}` : '-'}</div>
            <div className="mt-2 text-xs text-[#6B6B6B]">Lat: {effectiveLocation.latitude}, Lng: {effectiveLocation.longitude}</div>
            {effectiveLocation === offlineLocation && offlineLocation && (
              <div className="text-yellow-600 font-semibold mt-2">{t('mobilebusmap.offline_cache', 'Offline: Showing last known location')}</div>
            )}
          </div>
        ),
      });
    }

    return nextMarkers;
  }, [bus, effectiveLocation, busStatus, displayBusLabel, endPoint, getStatusLabel, offlineLocation, route, startPoint, t]);

  const center = effectiveLocation
    ? { lat: effectiveLocation.latitude, lng: effectiveLocation.longitude }
    : routePoints[0] || FALLBACK_CENTER;
  const fitPoints = useMemo(
    () => uniquePoints([...(routeCoords.length > 0 ? routeCoords : routePoints), ...markers.map((marker) => marker.position)]),
    [markers, routeCoords, routePoints]
  );

  const polylineOptions = useMemo(() => ({
    strokeColor: '#E2231A',
    strokeOpacity: 0.85,
    strokeWeight: 4,
  }), []);

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="relative w-full overflow-hidden rounded-2xl h-[56vh] min-h-[50vh] max-h-[70vh] md:h-[480px]">
        <MapView
          center={center}
          zoom={effectiveLocation ? 15 : defaultZoom}
          markers={markers}
          polylinePath={routeCoords.length > 0 ? routeCoords : routePoints}
          polylineOptions={polylineOptions}
          fitPoints={fitPoints}
          focusPosition={followSelectedBus && effectiveLocation ? { lat: effectiveLocation.latitude, lng: effectiveLocation.longitude } : null}
          focusThrottleMs={3000}
          containerStyle={{ width: '100%', height: '100%', borderRadius: '1.5rem', minHeight: 250 }}
          loadingOverlay={t('mobilebusmap.loading', 'Loading bus location...')}
        />
        {loading && (
          <div className="absolute left-1/2 top-2 z-[1000] w-[calc(100%-1rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-dark-border bg-dark-card px-4 py-3 text-center text-sm text-[#A0A0A0] shadow-lg">
            {t('mobilebusmap.loading', 'Loading bus location...')}
          </div>
        )}
        {wsFailed && fallbackLocation && !loading && (
          <div className="absolute left-1/2 top-2 z-[1000] w-[calc(100%-1rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-yellow-600 bg-yellow-900/80 px-4 py-3 text-center text-sm text-yellow-100 shadow-lg">
            {t('mobilebusmap.ws_failed_fallback', 'Live connection failed. Showing last known location.')}
          </div>
        )}
        {wsFailed && fallbackFetchAttempted && !effectiveLocation && !offlineLocation && !fallbackLocation && !loading && (
          <div className="absolute left-1/2 top-2 z-[1000] w-[calc(100%-1rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-red-600 bg-red-900/80 px-4 py-3 text-center text-sm text-red-200 shadow-lg">
            {t('mobilebusmap.ws_failed_no_data', 'Live connection failed. Waiting for location data.')}
          </div>
        )}
      </div>
      <div className="px-0">
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-dark-border bg-dark-card p-4 text-sm sm:grid-cols-2">
          {busAddress && (
            <div className="flex min-w-0 flex-col gap-1 rounded-xl bg-dark-secondary/20 p-3">
              <span className="text-xs uppercase tracking-wider text-[#A0A0A0]">{t('mobilebusmap.location', 'Location')}</span>
              <span className="break-words text-sm font-medium text-white">{busAddress}</span>
            </div>
          )}
          <div className="flex min-w-0 flex-col gap-1 rounded-xl bg-dark-secondary/20 p-3">
            <span className="text-xs uppercase tracking-wider text-[#A0A0A0]">{t('mobilebusmap.eta_label', 'ETA')}</span>
            <span className="break-words text-sm font-medium text-white">{eta}</span>
          </div>
          <div className="flex min-w-0 flex-col gap-1 rounded-xl bg-dark-secondary/20 p-3">
            <span className="text-xs uppercase tracking-wider text-[#A0A0A0]">{t('mobilebusmap.speed_label', 'Speed')}</span>
            <span className="break-words text-sm font-medium text-white">{avgSpeed}</span>
          </div>
          {busStatus && (
            <div className="flex min-w-0 flex-col gap-1 rounded-xl bg-dark-secondary/20 p-3">
              <span className="text-xs uppercase tracking-wider text-[#A0A0A0]">{t('mobilebusmap.status', 'Status')}</span>
              <span className={`inline-flex w-fit rounded-full px-2.5 py-1 text-sm font-semibold ${busStatus === 'reached_destination' ? 'bg-green-500/10 text-green-400' : busStatus === 'en_route' ? 'bg-blue-500/10 text-blue-300' : busStatus === 'not_started' ? 'bg-yellow-500/10 text-yellow-300' : 'bg-white/10 text-white'}`}>{getStatusLabel(busStatus)}</span>
            </div>
          )}
          <div className="flex min-w-0 flex-col gap-1 rounded-xl bg-dark-secondary/20 p-3">
            <span className="text-xs uppercase tracking-wider text-[#A0A0A0]">Tracking status</span>
            <span className="inline-flex w-fit rounded-full px-2.5 py-1 text-sm font-semibold bg-white/10 text-white">{String(bus?.status || 'inactive').toUpperCase()}</span>
          </div>
          <div className="flex min-w-0 flex-col gap-1 rounded-xl bg-dark-secondary/20 p-3">
            <span className="text-xs uppercase tracking-wider text-[#A0A0A0]">Last update</span>
            <span className="break-words text-sm font-medium text-white">{effectiveLocation?.timestamp ? new Date(effectiveLocation.timestamp).toLocaleTimeString() : t('mobilebusmap.waiting_location', 'Waiting for location...')}</span>
          </div>
          {upcomingStop && (
            <div className="flex min-w-0 flex-col gap-1 rounded-xl bg-dark-secondary/20 p-3 sm:col-span-2">
              <span className="text-xs uppercase tracking-wider text-[#A0A0A0]">{t('mobilebusmap.next_stop', 'Next Stop')}</span>
              <span className="break-words text-sm font-medium text-white">{upcomingStop}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MobileBusMap;