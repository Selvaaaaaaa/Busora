import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GoogleMap, InfoWindowF, MarkerF, PolylineF, useJsApiLoader } from '@react-google-maps/api';

import { GOOGLE_MAPS_API_KEY, GOOGLE_MAP_ID } from '../../config';
import type { MapPoint } from './mapUtils';

export interface MapMarker {
  id: string;
  position: MapPoint;
  title?: string;
  infoContent?: React.ReactNode;
  iconUrl?: string;
  iconSize?: {
    width: number;
    height: number;
  };
  zIndex?: number;
}

interface MapViewProps {
  center: MapPoint;
  zoom: number;
  markers?: MapMarker[];
  polylinePath?: MapPoint[];
  polylineOptions?: google.maps.PolylineOptions;
  fitPoints?: MapPoint[];
  focusPosition?: MapPoint | null;
  focusThrottleMs?: number;
  containerStyle?: React.CSSProperties;
  mapOptions?: google.maps.MapOptions;
  loadingOverlay?: React.ReactNode;
  errorOverlay?: React.ReactNode;
}

const defaultMapOptions: google.maps.MapOptions = {
  fullscreenControl: false,
  mapTypeControl: false,
  streetViewControl: false,
  clickableIcons: false,
  gestureHandling: 'greedy',
};

function buildIcon(marker: MapMarker): google.maps.Icon | undefined {
  if (!marker.iconUrl || typeof window === 'undefined' || !window.google?.maps) {
    return undefined;
  }

  const width = marker.iconSize?.width ?? 40;
  const height = marker.iconSize?.height ?? 40;

  return {
    url: marker.iconUrl,
    scaledSize: new window.google.maps.Size(width, height),
    anchor: new window.google.maps.Point(width / 2, height),
  };
}

function buildBounds(points: MapPoint[]): google.maps.LatLngBounds | null {
  if (typeof window === 'undefined' || !window.google?.maps || points.length === 0) {
    return null;
  }

  const bounds = new window.google.maps.LatLngBounds();
  points.forEach((point) => bounds.extend(point));
  return bounds;
}

const MapView: React.FC<MapViewProps> = ({
  center,
  zoom,
  markers = [],
  polylinePath = [],
  polylineOptions,
  fitPoints = [],
  focusPosition = null,
  focusThrottleMs = 0,
  containerStyle,
  mapOptions,
  loadingOverlay,
  errorOverlay,
}) => {
  const [openMarkerId, setOpenMarkerId] = useState<string | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const lastFocusAt = useRef(0);
  const lastFitSignature = useRef<string>('');

  const { isLoaded, loadError } = useJsApiLoader({
    id: 'busora-google-maps',
    googleMapsApiKey: GOOGLE_MAPS_API_KEY,
  });

  const mergedOptions = useMemo(
    () => ({
      ...defaultMapOptions,
      ...(GOOGLE_MAP_ID ? { mapId: GOOGLE_MAP_ID } : {}),
      ...mapOptions,
    }),
    [mapOptions]
  );

  useEffect(() => {
    if (!mapRef.current || !focusPosition) {
      return;
    }

    const now = Date.now();
    if (focusThrottleMs > 0 && now - lastFocusAt.current < focusThrottleMs) {
      return;
    }

    lastFocusAt.current = now;
    mapRef.current.panTo(focusPosition);
    if ((mapRef.current.getZoom() ?? 0) !== zoom) {
      mapRef.current.setZoom(zoom);
    }
  }, [focusPosition, focusThrottleMs, zoom]);

  useEffect(() => {
    if (!mapRef.current || focusPosition || fitPoints.length === 0) {
      return;
    }

    const signature = fitPoints.map((point) => `${point.lat},${point.lng}`).join('|');
    if (!signature || signature === lastFitSignature.current) {
      return;
    }

    const bounds = buildBounds(fitPoints);
    if (!bounds) {
      return;
    }

    if (fitPoints.length === 1) {
      mapRef.current.panTo(fitPoints[0]);
      mapRef.current.setZoom(zoom);
    } else {
      mapRef.current.fitBounds(bounds, 48);
    }
    lastFitSignature.current = signature;
  }, [fitPoints, focusPosition, zoom]);

  if (!GOOGLE_MAPS_API_KEY) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-dark-card text-[#A0A0A0] text-sm text-center px-4">
        {errorOverlay || 'Google Maps API key is missing. Set VITE_GOOGLE_MAPS_API_KEY in frontend/.env.'}
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-dark-card text-[#A0A0A0] text-sm text-center px-4">
        {errorOverlay || 'Failed to load Google Maps.'}
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-dark-card text-[#A0A0A0] text-sm text-center px-4">
        {loadingOverlay || 'Loading map...'}
      </div>
    );
  }

  return (
    <GoogleMap
      center={center}
      zoom={zoom}
      mapContainerStyle={containerStyle || { width: '100%', height: '100%' }}
      options={mergedOptions}
      onLoad={(map) => {
        mapRef.current = map;
      }}
      onUnmount={() => {
        mapRef.current = null;
      }}
    >
      {polylinePath.length > 0 && (
        <PolylineF path={polylinePath} options={polylineOptions} />
      )}

      {markers.map((marker) => (
        <React.Fragment key={marker.id}>
          <MarkerF
            position={marker.position}
            title={marker.title}
            zIndex={marker.zIndex}
            icon={buildIcon(marker)}
            onClick={() => {
              if (marker.infoContent) {
                setOpenMarkerId((current) => (current === marker.id ? null : marker.id));
              }
            }}
          />
          {marker.infoContent && openMarkerId === marker.id && (
            <InfoWindowF
              position={marker.position}
              onCloseClick={() => setOpenMarkerId(null)}
            >
              <div>{marker.infoContent}</div>
            </InfoWindowF>
          )}
        </React.Fragment>
      ))}
    </GoogleMap>
  );
};

export default MapView;