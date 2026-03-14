import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DirectionsRenderer, DirectionsService, GoogleMap, InfoWindowF, MarkerF, PolylineF, useJsApiLoader } from '@react-google-maps/api';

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
  directionsOrigin?: MapPoint | string | null;
  directionsDestination?: MapPoint | string | null;
  directionsTravelMode?: google.maps.TravelMode;
  showDirections?: boolean;
  directionsRendererOptions?: google.maps.DirectionsRendererOptions;
  onDirectionsError?: (status: google.maps.DirectionsStatus) => void;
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

function normalizeDirectionsPoint(
  point: MapPoint | string | null | undefined
): google.maps.LatLngLiteral | string | null {
  if (!point) {
    return null;
  }
  if (typeof point === 'string') {
    const trimmed = point.trim();
    return trimmed ? trimmed : null;
  }
  return { lat: point.lat, lng: point.lng };
}

function pointSignature(point: google.maps.LatLngLiteral | string | null): string {
  if (!point) {
    return 'null';
  }
  if (typeof point === 'string') {
    return `str:${point}`;
  }
  return `latlng:${point.lat},${point.lng}`;
}

function directionsResultSignature(result: google.maps.DirectionsResult): string {
  const route = result.routes?.[0];
  if (!route) {
    return 'no-route';
  }
  const legs = route.legs || [];
  const legSignature = legs
    .map((leg) => {
      const start = leg.start_location;
      const end = leg.end_location;
      const distance = leg.distance?.value ?? 0;
      const duration = leg.duration?.value ?? 0;
      return `${start?.lat?.() ?? ''},${start?.lng?.() ?? ''}->${end?.lat?.() ?? ''},${end?.lng?.() ?? ''}|${distance}|${duration}`;
    })
    .join(';');
  return `${route.summary || ''}|${route.warnings?.join('|') || ''}|${legSignature}`;
}

const MapView: React.FC<MapViewProps> = ({
  center,
  zoom,
  markers = [],
  polylinePath = [],
  polylineOptions,
  directionsOrigin = null,
  directionsDestination = null,
  directionsTravelMode = 'DRIVING' as google.maps.TravelMode,
  showDirections = false,
  directionsRendererOptions,
  onDirectionsError,
  fitPoints = [],
  focusPosition = null,
  focusThrottleMs = 0,
  containerStyle,
  mapOptions,
  loadingOverlay,
  errorOverlay,
}) => {
  const [openMarkerId, setOpenMarkerId] = useState<string | null>(null);
  const [directionsResult, setDirectionsResult] = useState<google.maps.DirectionsResult | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const lastFocusAt = useRef(0);
  const lastFitSignature = useRef<string>('');
  const lastDirectionsResultSignature = useRef<string>('');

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

  const normalizedDirectionsOrigin = useMemo(
    () => normalizeDirectionsPoint(directionsOrigin),
    [directionsOrigin]
  );
  const normalizedDirectionsDestination = useMemo(
    () => normalizeDirectionsPoint(directionsDestination),
    [directionsDestination]
  );

  const directionsSignature = useMemo(
    () => `${pointSignature(normalizedDirectionsOrigin)}|${pointSignature(normalizedDirectionsDestination)}|${directionsTravelMode}`,
    [normalizedDirectionsDestination, normalizedDirectionsOrigin, directionsTravelMode]
  );

  const directionsRequest = useMemo<google.maps.DirectionsRequest | null>(() => {
    if (!showDirections || !normalizedDirectionsOrigin || !normalizedDirectionsDestination) {
      return null;
    }
    return {
      origin: normalizedDirectionsOrigin,
      destination: normalizedDirectionsDestination,
      travelMode: directionsTravelMode,
    };
  }, [
    directionsTravelMode,
    normalizedDirectionsDestination,
    normalizedDirectionsOrigin,
    showDirections,
  ]);

  const mergedDirectionsRendererOptions = useMemo<google.maps.DirectionsRendererOptions>(
    () => {
      const customPolylineOptions = directionsRendererOptions?.polylineOptions;
      const { polylineOptions: _ignoredPolylineOptions, ...restRendererOptions } = directionsRendererOptions || {};

      return {
        suppressMarkers: true,
        preserveViewport: true,
        ...restRendererOptions,
        polylineOptions: {
          strokeColor: '#1A73E8',
          strokeWeight: 6,
          strokeOpacity: 0.9,
          ...(customPolylineOptions || {}),
        },
      };
    },
    [directionsRendererOptions]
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

  useEffect(() => {
    if (!showDirections || !directionsRequest) {
      return;
    }
    if (lastDirectionsResultSignature.current !== directionsSignature) {
      setDirectionsResult(null);
      lastDirectionsResultSignature.current = '';
    }
  }, [directionsRequest, directionsSignature, showDirections]);

  const handleDirectionsCallback = (result: google.maps.DirectionsResult | null, status: google.maps.DirectionsStatus) => {
    if (typeof window === 'undefined' || !window.google?.maps) {
      return;
    }

    if (status === window.google.maps.DirectionsStatus.OK && result) {
      const resultSignature = `${directionsSignature}|${directionsResultSignature(result)}`;
      if (resultSignature === lastDirectionsResultSignature.current) {
        return;
      }
      lastDirectionsResultSignature.current = resultSignature;
      setDirectionsResult(result);
      return;
    }

    onDirectionsError?.(status);
  };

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
      {showDirections && directionsRequest && (
        <DirectionsService options={directionsRequest} callback={handleDirectionsCallback} />
      )}

      {showDirections && directionsResult && (
        <DirectionsRenderer
          options={{
            ...mergedDirectionsRendererOptions,
            directions: directionsResult,
          }}
        />
      )}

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