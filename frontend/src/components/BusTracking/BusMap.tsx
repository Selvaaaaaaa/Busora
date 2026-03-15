import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useTranslation } from 'react-i18next';

import { useMultiBusLocationWebSocket } from '../../lib/useBusLocationWebSocket';
import { busLocationAPI, reverseGeocodeAPI } from '../../lib/api';
import { WS_BASE_URL } from '../../config';
import type { Bus } from '../../types';
import MapView, { type MapMarker } from './MapView';
import type { MapPoint } from './mapUtils';
import { uniquePoints } from './mapUtils';
import busMarkerUrl from '../../assets/bus-marker.svg';

const DEFAULT_CENTER: MapPoint = { lat: 28.6139, lng: 77.2090 };
const UNKNOWN_BUS_LABEL = '-';

function getBusDisplayLabel(bus?: Partial<Bus> & { busNumber?: string } | null): string {
  return bus?.busNumber?.trim() || bus?.number?.trim() || UNKNOWN_BUS_LABEL;
}

interface BusMapProps {
  buses?: Bus[];
}

const BusMap: React.FC<BusMapProps> = ({ buses = [] }) => {
  const { t } = useTranslation();
  const busIds = useMemo(() => buses.map((bus) => bus.id), [buses]);
  const liveLocations = useMultiBusLocationWebSocket(busIds, WS_BASE_URL);

  const cacheKey = 'busmap_last_locations';
  const [offlineLocations, setOfflineLocations] = useState<Record<string, any>>({});
  const [fallbackLocations, setFallbackLocations] = useState<Record<string, any>>({});
  const [busAddresses, setBusAddresses] = useState<Record<string, string>>({});
  const geocodeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastGeocode = useRef(0);

  useEffect(() => {
    if (!navigator.onLine) {
      return;
    }

    const cachedLocations: Record<string, any> = {};
    Object.entries(liveLocations).forEach(([busId, location]) => {
      if (location?.latitude && location?.longitude) {
        cachedLocations[busId] = location;
      }
    });

    if (Object.keys(cachedLocations).length > 0) {
      localStorage.setItem(cacheKey, JSON.stringify(cachedLocations));
    }
  }, [liveLocations]);

  useEffect(() => {
    function handleOffline(): void {
      try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          setOfflineLocations(JSON.parse(cached));
        }
      } catch {
        setOfflineLocations({});
      }
    }

    function handleOnline(): void {
      setOfflineLocations({});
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
  }, []);

  useEffect(() => {
    let cancelled = false;

    const fetchFallbackLocations = async (): Promise<void> => {
      const missingIds = buses.filter((bus) => !liveLocations[bus.id]).map((bus) => bus.id);
      if (missingIds.length === 0) {
        return;
      }

      try {
        const allLocations = await busLocationAPI.getAllLocations();
        if (cancelled) {
          return;
        }

        const nextFallbacks: Record<string, any> = {};
        missingIds.forEach((id) => {
          const found = allLocations.find(
            (bus: any) =>
              String(bus.id) === String(id) ||
              String(bus.bus_id) === String(id) ||
              String(bus.busNumber) === String(id)
          );
          if (found?.latitude && found?.longitude) {
            nextFallbacks[id] = found;
          }
        });

        setFallbackLocations((previous) => ({ ...previous, ...nextFallbacks }));
      } catch {
        // Ignore fallback fetch failures.
      }
    };

    fetchFallbackLocations();

    return () => {
      cancelled = true;
    };
  }, [buses, liveLocations]);

  const geocodeAllBuses = useCallback(async () => {
    const updates: Record<string, string> = {};

    for (const bus of buses) {
      const live = liveLocations[bus.id];
      const fallback = fallbackLocations[bus.id];
      const offline = offlineLocations[bus.id];
      const lat = live?.latitude ?? fallback?.latitude ?? offline?.latitude;
      const lng = live?.longitude ?? fallback?.longitude ?? offline?.longitude;

      if (typeof lat === 'number' && typeof lng === 'number') {
        try {
          const response = await reverseGeocodeAPI.getAddress(lat, lng);
          updates[bus.id] = response.display_name || `${lat}, ${lng}`;
        } catch {
          updates[bus.id] = `${lat}, ${lng}`;
        }
      }
    }

    setBusAddresses((previous) => ({ ...previous, ...updates }));
  }, [buses, fallbackLocations, liveLocations, offlineLocations]);

  useEffect(() => {
    const now = Date.now();
    const throttleMs = 15000;
    const remaining = throttleMs - (now - lastGeocode.current);

    if (remaining <= 0) {
      lastGeocode.current = now;
      geocodeAllBuses();
      return undefined;
    }

    if (geocodeTimer.current) {
      clearTimeout(geocodeTimer.current);
    }
    geocodeTimer.current = setTimeout(() => {
      lastGeocode.current = Date.now();
      geocodeAllBuses();
    }, remaining);

    return () => {
      if (geocodeTimer.current) {
        clearTimeout(geocodeTimer.current);
      }
    };
  }, [geocodeAllBuses]);

  const markers = useMemo<MapMarker[]>(() => {
    return buses.flatMap((bus) => {
      const live = liveLocations[bus.id];
      const fallback = fallbackLocations[bus.id];
      const offline = offlineLocations[bus.id];

      const lat = live?.latitude ?? fallback?.latitude ?? offline?.latitude;
      const lng = live?.longitude ?? fallback?.longitude ?? offline?.longitude;
      const isOffline = !live && !fallback && !!offline;
      const usingFallback = !live && !!fallback;

      if (typeof lat !== 'number' || typeof lng !== 'number') {
        return [];
      }

      return [
        {
          id: bus.id,
          position: { lat, lng },
          title: getBusDisplayLabel(bus as any),
          iconUrl: busMarkerUrl,
          iconSize: { width: 40, height: 40 },
          infoContent: (
            <div>
              <strong>{t('bus_map.bus', 'Bus')}:</strong> {getBusDisplayLabel(bus as any)}<br />
              <strong>{t('bus_map.driver', 'Driver')}:</strong> {bus.driver?.name || (bus as any).driverName || t('bus_map.na', 'N/A')}<br />
              <strong>{t('bus_map.location', 'Location')}:</strong> {lat}, {lng}<br />
              <span className="text-xs text-[#A0A0A0]">{busAddresses[bus.id] || ''}</span>
              {isOffline && (
                <span className="text-yellow-600 font-semibold block mt-2">
                  {t('bus_map.offline_cache', 'Offline: Showing last known location')}
                </span>
              )}
              {usingFallback && (
                <span className="text-red-500 font-semibold block mt-2">
                  {t('bus_map.ws_failed_fallback', 'Live connection failed. Showing last known location.')}
                </span>
              )}
            </div>
          ),
        },
      ];
    });
  }, [buses, busAddresses, fallbackLocations, liveLocations, offlineLocations, t]);

  const fitPoints = useMemo(() => uniquePoints(markers.map((marker) => marker.position)), [markers]);
  const center = fitPoints[0] || DEFAULT_CENTER;

  return (
    <div className="map-container-wrapper relative w-full h-[56vh] min-h-[50vh] max-h-[70vh] overflow-hidden rounded-2xl border border-dark-border shadow-xl md:h-[600px] md:max-h-none">
      <MapView
        center={center}
        zoom={12}
        markers={markers}
        fitPoints={fitPoints}
        containerStyle={{ width: '100%', height: '100%' }}
        loadingOverlay={t('bus_map.loading', 'Loading map...')}
      />
      {buses.length === 0 && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-dark/80 px-4 text-center text-[#A0A0A0]">
          {t('bus_map.no_bus_selected', 'No bus selected')}
        </div>
      )}
    </div>
  );
};

export default BusMap;