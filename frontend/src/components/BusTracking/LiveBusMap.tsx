import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useTranslation } from 'react-i18next';

import { useBusLocationWebSocket } from '../../lib/useBusLocationWebSocket';
import { busLocationAPI, busAPI } from '../../lib/api';
import api from '../../lib/api';
import type { Route, Bus } from '../../types';
import { API_BASE_URL, WS_BASE_URL } from '../../config';
import MapView, { type MapMarker } from './MapView';
import type { MapPoint } from './mapUtils';
import {
  buildRouteEndpoints,
  formatStopLabel,
  getRoadRoute,
  getStopCoords,
  haversine,
  reverseGeocodeLabel,
  toNum,
  uniquePoints,
} from './mapUtils';
import busMarkerUrl from '../../assets/bus-marker.svg';
import startIconUrl from '../../assets/start-marker.png';
import endIconUrl from '../../assets/end-marker.png';

const API = API_BASE_URL;
const DEFAULT_CENTER: MapPoint = { lat: 28.6139, lng: 77.2090 };
const UNKNOWN_BUS_LABEL = '-';
const FALLBACK_POLL_INTERVAL_MS = 3000;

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

type LiveBusMapProps = {
  busId: string;
  route?: Route;
  bus?: Bus;
  followSelectedBus?: boolean;
};

const LiveBusMap: React.FC<LiveBusMapProps> = ({
  busId,
  route,
  bus,
  followSelectedBus = true,
}) => {
  const { t } = useTranslation();
  const TRACKING_DEBUG = import.meta.env.VITE_TRACKING_DEBUG === 'true';
  const [driverName, setDriverName] = useState('N/A');
  const [wsFailed, setWsFailed] = useState(false);
  const [fallbackLocation, setFallbackLocation] = useState<any>(null);
  const [offlineLocation, setOfflineLocation] = useState<any>(null);
  const [busAddress, setBusAddress] = useState('');
  const [busStatus, setBusStatus] = useState('');
  const [upcomingStop, setUpcomingStop] = useState('');
  const [eta, setEta] = useState('N/A');
  const [avgSpeed, setAvgSpeed] = useState('N/A');
  const [routeCoords, setRouteCoords] = useState<MapPoint[]>([]);
  const [resolvedBusNumber, setResolvedBusNumber] = useState('');
  const [fallbackFetchAttempted, setFallbackFetchAttempted] = useState(false);

  const location = useBusLocationWebSocket(busId, WS_BASE_URL, {
    onError: () => setWsFailed(true),
    busNumber:
      bus?.busNumber?.toString().trim() ||
      bus?.number?.toString().trim() ||
      UNKNOWN_BUS_LABEL,
  });

  useEffect(() => {
    setWsFailed(false);
    setFallbackLocation(null);
    setOfflineLocation(null);
    setBusAddress('');
    setBusStatus('');
    setUpcomingStop('');
    setEta('N/A');
    setAvgSpeed('N/A');
    setRouteCoords([]);
    setFallbackFetchAttempted(false);

    if (TRACKING_DEBUG && busId) {
      const wsUrl = `${WS_BASE_URL.replace(/\/$/, '')}/ws/bus-location/${busId}`;
      console.debug('[LiveBusMap] bus switched:', { busId, wsUrl });
    }
  }, [TRACKING_DEBUG, busId]);

  useEffect(() => {
    let cancelled = false;

    async function resolveBusNumber(): Promise<void> {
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
    }

    async function fetchDriver(): Promise<void> {
      if (bus?.driver?.name) {
        setDriverName(bus.driver.name);
        return;
      }

      const driverId = (bus as any)?.driverId;
      if (!driverId) {
        setDriverName('N/A');
        return;
      }

      try {
        const response = await api.get(`${API}/users/${driverId}`);
        if (cancelled) {
          return;
        }
        if (response.data?.firstName || response.data?.lastName) {
          setDriverName(`${response.data.firstName || ''} ${response.data.lastName || ''}`.trim() || 'N/A');
        } else if (response.data?.name) {
          setDriverName(response.data.name);
        } else {
          setDriverName('N/A');
        }
      } catch {
        if (!cancelled) {
          setDriverName('N/A');
        }
      }
    }

    fetchDriver();
    resolveBusNumber();
    return () => {
      cancelled = true;
    };
  }, [bus, busId]);

  const displayBusLabel = resolvedBusNumber || bus?.busNumber || bus?.number || UNKNOWN_BUS_LABEL;

  const cacheKey = `livebusmap_last_location_${busId}`;
  useEffect(() => {
    if (navigator.onLine && location?.latitude && location?.longitude) {
      localStorage.setItem(cacheKey, JSON.stringify(location));
    }
  }, [cacheKey, location]);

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

  useThrottledEffect(() => {
    const effectiveLoc = location || fallbackLocation;
    if (!effectiveLoc || !route) {
      setEta('N/A');
      setAvgSpeed('N/A');
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const routeId = route.id || bus?.route;
        const response = await api.post(`${API}/bus-eta`, {
          bus_lat: effectiveLoc.latitude,
          bus_lon: effectiveLoc.longitude,
          speed: effectiveLoc.speed,
          route_id: routeId,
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
  }, [location?.latitude, location?.longitude, fallbackLocation?.latitude, fallbackLocation?.longitude, route?.id, bus?.route], 10000);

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
    const fetchFallback = async (): Promise<void> => {
      try {
        setFallbackFetchAttempted(true);
        if (TRACKING_DEBUG) {
          const fallbackUrl = `${API}/bus-locations-realtime/${encodeURIComponent(busId)}`;
          console.debug('[LiveBusMap] fallback request:', fallbackUrl);
        }
        const busLoc = await busLocationAPI.getLocation(busId);
        if (cancelled) {
          return;
        }
        if (TRACKING_DEBUG) {
          console.debug('[LiveBusMap] fallback response:', {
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
        // Ignore fallback failures.
        failures += 1;
      } finally {
        if (!cancelled) {
          const jitter = Math.floor(Math.random() * 300);
          const delay = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, Math.min(failures, 3))) + jitter;
          timer = setTimeout(fetchFallback, delay);
        }
      }
    };

    fetchFallback();
    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [busId, wsFailed]);

  const effectiveLoc = location || fallbackLocation || offlineLocation;

  useThrottledEffect(() => {
    if (!effectiveLoc?.latitude || !effectiveLoc?.longitude) {
      setBusAddress('');
      return;
    }

    let cancelled = false;
    reverseGeocodeLabel(effectiveLoc.latitude, effectiveLoc.longitude).then((label) => {
      if (!cancelled) {
        setBusAddress(label);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [effectiveLoc?.latitude, effectiveLoc?.longitude], 15000);

  useEffect(() => {
    if (!route || !effectiveLoc) {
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

    const startDistance = haversine(effectiveLoc.latitude, effectiveLoc.longitude, startLat, startLng);
    const endDistance = haversine(effectiveLoc.latitude, effectiveLoc.longitude, endLat, endLng);
    const nearThreshold = 200;

    if (endDistance < nearThreshold) {
      setBusStatus('reached_destination');
      setUpcomingStop('');
      return;
    }

    if (startDistance < nearThreshold) {
      setBusStatus('just_started');
      setUpcomingStop(formatStopLabel((route.stops as unknown[] | undefined)?.[0]) || '');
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
    if (stops.length === 0) {
      setUpcomingStop('');
      return;
    }

    let bestStop = '';
    let bestDistance = Infinity;
    stops.forEach((stop) => {
      const coords = getStopCoords(stop);
      if (!coords) {
        return;
      }
      const distanceToStop = haversine(effectiveLoc.latitude, effectiveLoc.longitude, coords.lat, coords.lng);
      const stopDistanceToEnd = haversine(coords.lat, coords.lng, endLat, endLng);
      if (stopDistanceToEnd < endDistance && distanceToStop < bestDistance) {
        bestDistance = distanceToStop;
        bestStop = formatStopLabel(stop);
      }
    });

    if (!bestStop) {
      stops.forEach((stop) => {
        const coords = getStopCoords(stop);
        if (!coords) {
          return;
        }
        const distanceToStop = haversine(effectiveLoc.latitude, effectiveLoc.longitude, coords.lat, coords.lng);
        if (distanceToStop < bestDistance) {
          bestDistance = distanceToStop;
          bestStop = formatStopLabel(stop);
        }
      });
    }

    setUpcomingStop(bestStop);
  }, [effectiveLoc, route]);

  const routePoints = useMemo(() => buildRouteEndpoints(route), [route]);

  useEffect(() => {
    let cancelled = false;
    if (routePoints.length === 2) {
      getRoadRoute(routePoints[0].lat, routePoints[0].lng, routePoints[1].lat, routePoints[1].lng).then((coords) => {
        if (!cancelled) {
          setRouteCoords(coords.length > 0 ? coords : routePoints);
        }
      });
    } else {
      setRouteCoords([]);
    }
    return () => {
      cancelled = true;
    };
  }, [routePoints]);

  const startPoint = routePoints[0];
  const endPoint = routePoints[1];

  const stopMarkers = useMemo<MapMarker[]>(() => {
    const stops = Array.isArray(route?.stops) ? route.stops : [];
    return stops.flatMap((stop, index) => {
      const coords = getStopCoords(stop);
      if (!coords) {
        return [];
      }
      return [{
        id: `stop-${index}`,
        position: coords,
        title: formatStopLabel(stop) || `Stop ${index + 1}`,
        infoContent: (
          <div>
            <b>{t('livebusmap.stop', 'Stop')}</b><br />
            {formatStopLabel(stop) || `${coords.lat}, ${coords.lng}`}
          </div>
        ),
      }];
    });
  }, [route?.stops, t]);

  const busMarker = useMemo<MapMarker[]>(() => {
    if (!effectiveLoc || busStatus === 'reached_destination' || busStatus === 'not_started') {
      return [];
    }

    const coords = { lat: effectiveLoc.latitude, lng: effectiveLoc.longitude };

    return [{
      id: 'live-bus',
      position: coords,
      title: `${t('livebusmap.bus', 'Bus')} ${displayBusLabel}`,
      iconUrl: busMarkerUrl,
      iconSize: { width: 40, height: 40 },
      zIndex: 100,
      infoContent: (
        <div style={{ minWidth: 200 }}>
          <div className="font-bold text-[#E2231A] text-lg mb-1">{t('livebusmap.bus', 'Bus')} {displayBusLabel}</div>
          <div className="text-xs text-[#A0A0A0] mb-2">
            {t('livebusmap.last_update', 'Last update')}: {location?.timestamp ? new Date(location.timestamp).toLocaleTimeString() : offlineLocation?.timestamp ? new Date(offlineLocation.timestamp).toLocaleTimeString() : t('livebusmap.na', 'N/A')}
          </div>
          <div className="mb-2"><b>{t('livebusmap.route', 'Route')}:</b> {route?.route_name || bus?.route || '-'}</div>
          {bus && (
            <>
              <div><b>{t('livebusmap.status', 'Status')}:</b> {bus.status}</div>
              <div><b>{t('livebusmap.occupancy', 'Occupancy')}:</b> {bus.currentOccupancy}/{bus.capacity}</div>
              <div><b>{t('livebusmap.driver', 'Driver')}:</b> {bus.driver?.name || t('livebusmap.na', 'N/A')}</div>
              <div><b>{t('livebusmap.amenities', 'Amenities')}:</b> {(bus.amenities || []).join(', ')}</div>
            </>
          )}
          <div><b>{t('livebusmap.current_status', 'Current Status')}:</b> {busStatus || '-'}</div>
          <div className="mt-2 text-xs text-[#6B6B6B]">Lat: {coords.lat}, Lng: {coords.lng}</div>
          {wsFailed && fallbackLocation && (
            <div className="text-yellow-500 font-semibold mt-2">{t('livebusmap.ws_failed_fallback', 'Live connection failed. Showing last known location.')}</div>
          )}
          {wsFailed && fallbackFetchAttempted && !location && !fallbackLocation && !offlineLocation && (
            <div className="text-red-500 font-semibold mt-2">{t('livebusmap.ws_failed_no_data', 'Live connection failed. Waiting for location data.')}</div>
          )}
          {!location && !fallbackLocation && offlineLocation && (
            <div className="text-yellow-600 font-semibold mt-2">{t('livebusmap.offline_cache', 'Offline: Showing last known location')}</div>
          )}
        </div>
      ),
    }];
  }, [
    bus,
    busStatus,
    displayBusLabel,
    effectiveLoc,
    fallbackFetchAttempted,
    fallbackLocation,
    location,
    offlineLocation,
    route?.route_name,
    t,
    wsFailed,
  ]);

  const boundaryMarkers = useMemo<MapMarker[]>(() => {
    const markers: MapMarker[] = [];

    if (startPoint) {
      markers.push({
        id: 'route-start',
        position: startPoint,
        title: 'Start Point',
        iconUrl: startIconUrl,
        iconSize: { width: 32, height: 32 },
        infoContent: (
          <div>
            <b>Start Point</b><br />
            {route?.route_name}
          </div>
        ),
      });
    }

    if (endPoint) {
      markers.push({
        id: 'route-end',
        position: endPoint,
        title: busStatus === 'reached_destination' ? t('livebusmap.destination_reached', 'Destination Reached') : 'End Point',
        iconUrl: endIconUrl,
        iconSize: { width: 32, height: 32 },
        infoContent: (
          <div>
            <b>{busStatus === 'reached_destination' ? t('livebusmap.destination_reached', 'Destination Reached') : 'End Point'}</b><br />
            {route?.route_name}
          </div>
        ),
      });
    }

    return markers;
  }, [busStatus, endPoint, route?.route_name, startPoint, t]);

  const markers = useMemo(() => [...boundaryMarkers, ...stopMarkers, ...busMarker], [boundaryMarkers, busMarker, stopMarkers]);
  const fitPoints = useMemo(
    () => uniquePoints([...(routeCoords.length > 0 ? routeCoords : routePoints), ...markers.map((marker) => marker.position)]),
    [markers, routeCoords, routePoints]
  );

  const mapCenter = effectiveLoc
    ? { lat: effectiveLoc.latitude, lng: effectiveLoc.longitude }
    : startPoint || DEFAULT_CENTER;

  const lastUpdateTimestamp = location?.timestamp ?? fallbackLocation?.timestamp ?? offlineLocation?.timestamp ?? null;
  const lastUpdateLabel = lastUpdateTimestamp
    ? new Date(lastUpdateTimestamp).toLocaleTimeString()
    : t('livebusmap.waiting_location', 'Waiting for location...');

  const getStatusLabel = useCallback((status: string) => {
    switch (status) {
      case 'not_started':
        return t('livebusmap.not_started', 'Not started');
      case 'just_started':
        return t('livebusmap.just_started', 'Just started');
      case 'en_route':
        return t('livebusmap.en_route', 'En route');
      case 'reached_destination':
        return t('livebusmap.reached', 'Reached');
      default:
        return '-';
    }
  }, [t]);

  const polylineOptions = useMemo<google.maps.PolylineOptions>(() => ({
    strokeColor: '#E2231A',
    strokeOpacity: 0.85,
    strokeWeight: 4,
  }), []);

  return (
    <div className="flex h-full w-full flex-col items-center gap-3 md:gap-4">
      <div style={{ width: '100%', height: '100%', position: 'relative' }}>
        <MapView
          center={mapCenter}
          zoom={location ? 13 : 11}
          markers={markers}
          polylinePath={routeCoords.length > 0 ? routeCoords : routePoints}
          polylineOptions={polylineOptions}
          fitPoints={fitPoints}
          focusPosition={followSelectedBus && effectiveLoc ? { lat: effectiveLoc.latitude, lng: effectiveLoc.longitude } : null}
          focusThrottleMs={3000}
          containerStyle={{ height: '100%', width: '100%', borderRadius: 16, boxShadow: '0 2px 16px #0001' }}
          loadingOverlay={t('livebusmap.loading', 'Loading map...')}
        />
      </div>
      <div className="mt-3 flex w-full flex-col items-center px-0 md:mt-4">
        <div className="flex w-full min-w-0 max-w-2xl flex-col gap-4 rounded-2xl border border-dark-border bg-dark-card px-4 py-4 transition-all duration-300 md:min-w-[340px] md:px-12">
          <div className="mb-1 flex w-full flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center bg-[#E2231A]/10 text-[#E2231A] rounded-full w-9 h-9 text-xl font-bold">
                <svg xmlns='http://www.w3.org/2000/svg' className='w-5 h-5' fill='none' viewBox='0 0 24 24' stroke='currentColor'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M12 8v4l3 3' /></svg>
              </span>
              <span className="break-words text-xl font-extrabold tracking-tight text-[#E2231A]">{eta}</span>
            </div>
            <div className="flex min-w-0 flex-col items-start md:items-end">
              <span className="text-xs text-[#A0A0A0] font-semibold uppercase">Bus</span>
              <span className="break-words text-base font-bold text-[#E2231A]">{displayBusLabel}</span>
            </div>
          </div>
          <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 md:flex md:flex-row md:items-start md:justify-between md:gap-4">
            <div className="flex min-w-0 flex-col items-start rounded-xl bg-dark-secondary/20 p-3 md:bg-transparent md:p-0">
              <span className="text-[#A0A0A0] text-xs uppercase tracking-wider flex items-center gap-1">
                <svg xmlns='http://www.w3.org/2000/svg' className='w-4 h-4 text-[#E2231A]' fill='none' viewBox='0 0 24 24' stroke='currentColor'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M17 17l-5-5m0 0l-5-5m5 5V3' /></svg>
                Next Stop
              </span>
              <span className="break-words text-sm font-semibold text-white md:text-base">{upcomingStop || '-'}</span>
            </div>
            <div className="flex min-w-0 flex-col items-start rounded-xl bg-dark-secondary/20 p-3 md:bg-transparent md:p-0">
              <span className="text-[#A0A0A0] text-xs uppercase tracking-wider flex items-center gap-1">
                <svg xmlns='http://www.w3.org/2000/svg' className='w-4 h-4 text-[#E2231A]' fill='none' viewBox='0 0 24 24' stroke='currentColor'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M17.657 16.657A8 8 0 1112 4v4l4 2-4 2v4a8 8 0 005.657-1.343z' /></svg>
                Location
              </span>
              <span className="break-words text-sm font-semibold text-white md:text-base">{busAddress || '-'}</span>
            </div>
            <div className="flex min-w-0 flex-col items-start rounded-xl bg-dark-secondary/20 p-3 md:bg-transparent md:p-0">
              <span className="text-[#A0A0A0] text-xs uppercase tracking-wider flex items-center gap-1">
                <svg xmlns='http://www.w3.org/2000/svg' className='w-4 h-4 text-[#E2231A]' fill='none' viewBox='0 0 24 24' stroke='currentColor'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M13 16h-1v-4h-1m4 4h-1v-4h-1' /></svg>
                Status
              </span>
              <span className="text-sm font-semibold text-white md:text-base">
                {busStatus === 'not_started' && <span className="inline-flex rounded-full bg-orange-500/10 px-2.5 py-1 text-orange-400">{getStatusLabel('not_started')}</span>}
                {busStatus === 'just_started' && <span className="inline-flex rounded-full bg-green-500/10 px-2.5 py-1 text-green-400">{getStatusLabel('just_started')}</span>}
                {busStatus === 'en_route' && <span className="inline-flex rounded-full bg-[#E2231A]/10 px-2.5 py-1 text-[#ff6d66]">{getStatusLabel('en_route')}</span>}
                {busStatus === 'reached_destination' && <span className="inline-flex rounded-full bg-green-500/10 px-2.5 py-1 text-green-400">{getStatusLabel('reached_destination')}</span>}
                {!busStatus && <span className="inline-flex rounded-full bg-white/10 px-2.5 py-1 text-white">{t('livebusmap.waiting_location', 'Waiting for location...')}</span>}
              </span>
            </div>
            <div className="flex min-w-0 flex-col items-start rounded-xl bg-dark-secondary/20 p-3 md:bg-transparent md:p-0">
              <span className="text-[#A0A0A0] text-xs uppercase tracking-wider flex items-center gap-1">
                <svg xmlns='http://www.w3.org/2000/svg' className='w-4 h-4 text-[#E2231A]' fill='none' viewBox='0 0 24 24' stroke='currentColor'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M5 13l4 4L19 7' /></svg>
                Driver
              </span>
              <span className="break-words text-sm font-semibold text-white md:text-base">{driverName}</span>
            </div>
          </div>
          <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 md:mt-2 md:flex md:flex-row md:items-center md:justify-center md:gap-8">
            <div className="flex min-w-0 flex-col items-start rounded-xl bg-dark-secondary/20 p-3 text-left md:items-center md:bg-transparent md:p-0 md:text-center">
              <span className="text-[#A0A0A0] text-xs flex items-center gap-1">
                <svg xmlns='http://www.w3.org/2000/svg' className='w-4 h-4 text-[#E2231A]' fill='none' viewBox='0 0 24 24' stroke='currentColor'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M13 16h-1v-4h-1m4 4h-1v-4h-1' /></svg>
                Avg Speed
              </span>
              <span className="break-words text-sm font-semibold text-white md:text-base">{avgSpeed}</span>
            </div>
            <div className="flex min-w-0 flex-col items-start rounded-xl bg-dark-secondary/20 p-3 text-left md:items-center md:bg-transparent md:p-0 md:text-center">
              <span className="text-[#A0A0A0] text-xs flex items-center gap-1">
                <svg xmlns='http://www.w3.org/2000/svg' className='w-4 h-4 text-[#E2231A]' fill='none' viewBox='0 0 24 24' stroke='currentColor'><path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M12 11c0-1.104.896-2 2-2s2 .896 2 2-.896 2-2 2-2-.896-2-2z' /></svg>
                Tracking
              </span>
              <span className="break-words text-sm font-semibold text-white md:text-base">{busAddress || '-'}</span>
            </div>
            <div className="flex min-w-0 flex-col items-start rounded-xl bg-dark-secondary/20 p-3 text-left md:items-center md:bg-transparent md:p-0 md:text-center">
              <span className="text-[#A0A0A0] text-xs flex items-center gap-1">Last update</span>
              <span className="break-words text-sm font-semibold text-white md:text-base">{lastUpdateLabel}</span>
            </div>
            <div className="flex min-w-0 flex-col items-start rounded-xl bg-dark-secondary/20 p-3 text-left md:items-center md:bg-transparent md:p-0 md:text-center">
              <span className="text-[#A0A0A0] text-xs flex items-center gap-1">Tracking status</span>
              <span className="break-words text-sm font-semibold text-white md:text-base">{String(bus?.status || 'inactive').toUpperCase()}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveBusMap;