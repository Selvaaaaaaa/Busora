import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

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
  polylineOptions?: any;
  directionsOrigin?: MapPoint | string | null;
  directionsDestination?: MapPoint | string | null;
  directionsTravelMode?: any;
  showDirections?: boolean;
  directionsRendererOptions?: any;
  onDirectionsError?: (status: any) => void;
  fitPoints?: MapPoint[];
  focusPosition?: MapPoint | null;
  focusThrottleMs?: number;
  containerStyle?: React.CSSProperties;
  mapOptions?: any;
  loadingOverlay?: React.ReactNode;
  errorOverlay?: React.ReactNode;
}

// Default Leaflet icon fix for missing asset paths in webpack/vite
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Validate a MapPoint has real numeric lat/lng
function isValidPoint(point: MapPoint | null | undefined): point is MapPoint {
  if (!point) return false;
  return (
    typeof point.lat === 'number' &&
    typeof point.lng === 'number' &&
    !isNaN(point.lat) &&
    !isNaN(point.lng) &&
    isFinite(point.lat) &&
    isFinite(point.lng)
  );
}

// Safe fallback center (New Delhi)
const SAFE_CENTER: [number, number] = [28.6139, 77.209];

// Build a Leaflet icon safely. Uses DivIcon for SVGs (more reliable in Vite/React),
// and L.Icon for PNGs/JPGs.
function buildIcon(marker: MapMarker): L.Icon | L.DivIcon | undefined {
  if (!marker.iconUrl) return undefined;

  const width = marker.iconSize?.width ?? 40;
  const height = marker.iconSize?.height ?? 40;

  try {
    const url = marker.iconUrl;
    // For SVG URLs (imported as modules or data URIs), use DivIcon with an img tag
    // This is more reliable than L.Icon with SVGs in bundlers
    if (url.endsWith('.svg') || url.startsWith('data:image/svg') || url.includes('.svg')) {
      return L.divIcon({
        html: `<img src="${url}" style="width:${width}px;height:${height}px;" alt="${marker.title || 'marker'}" />`,
        iconSize: [width, height],
        iconAnchor: [width / 2, height],
        popupAnchor: [0, -height],
        className: '', // Remove default leaflet-div-icon styling
      });
    }

    // For PNG/JPG, use regular L.Icon
    return L.icon({
      iconUrl: url,
      iconSize: [width, height],
      iconAnchor: [width / 2, height],
      popupAnchor: [0, -height],
    });
  } catch (err) {
    console.warn('[MapView] Failed to build icon for marker:', marker.id, err);
    return undefined;
  }
}

// Component to handle map focus, bounds, and center changes
const MapController: React.FC<{
  center: MapPoint;
  fitPoints: MapPoint[];
  focusPosition: MapPoint | null;
  focusThrottleMs: number;
  zoom: number;
}> = ({ center, fitPoints, focusPosition, focusThrottleMs, zoom }) => {
  const map = useMap();
  const { lat, lng } = center;
  const lastFocusAt = useRef(0);
  const lastFitSignature = useRef('');

  // Handle center prop changes (MapContainer ignores center changes after mount)
  // Only apply if there are no fitPoints (fitBounds takes priority)
  useEffect(() => {
    if (fitPoints.length > 0) return; // Let fitBounds handle the view
    if (!isValidPoint({ lat, lng })) return;
    map.setView([lat, lng], zoom);
  }, [lat, lng, zoom, map, fitPoints.length]);

  // Handle focus position
  useEffect(() => {
    if (!isValidPoint(focusPosition)) return;

    const now = Date.now();
    if (focusThrottleMs > 0 && now - lastFocusAt.current < focusThrottleMs) return;

    lastFocusAt.current = now;
    map.setView([focusPosition.lat, focusPosition.lng], zoom, { animate: true });
  }, [focusPosition, focusThrottleMs, zoom, map]);

  // Handle fitBounds
  useEffect(() => {
    if (focusPosition || fitPoints.length === 0) return;

    const validPoints = fitPoints.filter(isValidPoint);
    if (validPoints.length === 0) return;

    const signature = validPoints.map((p) => `${p.lat},${p.lng}`).join('|');
    if (!signature || signature === lastFitSignature.current) return;

    if (validPoints.length === 1) {
      map.setView([validPoints[0].lat, validPoints[0].lng], zoom);
    } else {
      const bounds = L.latLngBounds(validPoints.map((p) => [p.lat, p.lng] as [number, number]));
      map.fitBounds(bounds, { padding: [48, 48] });
    }
    lastFitSignature.current = signature;
  }, [fitPoints, focusPosition, zoom, map]);

  return null;
};

// Error boundary to catch crashes in MapContainer
class MapErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback?: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback?: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('[MapView] Map crashed:', error, errorInfo);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <div
            style={{
              width: '100%',
              height: '100%',
              minHeight: 400,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#1a1a2e',
              color: '#A0A0A0',
              fontSize: 14,
              textAlign: 'center',
              padding: 16,
            }}
          >
            Map failed to load. Please refresh the page.
          </div>
        )
      );
    }
    return this.props.children;
  }
}

const MapView: React.FC<MapViewProps> = ({
  center,
  zoom,
  markers = [],
  polylinePath = [],
  polylineOptions = {},
  fitPoints = [],
  focusPosition = null,
  focusThrottleMs = 0,
  containerStyle,
}) => {
  const [openMarkerId, setOpenMarkerId] = useState<string | null>(null);

  // Extract Leaflet-compatible polyline options
  const pathOptions = useMemo(
    () => ({
      color: polylineOptions.strokeColor || '#1A73E8',
      weight: polylineOptions.strokeWeight || 6,
      opacity: polylineOptions.strokeOpacity || 0.9,
    }),
    [polylineOptions]
  );

  // Validate center — use safe fallback if invalid
  const safeCenter: [number, number] = isValidPoint(center) ? [center.lat, center.lng] : SAFE_CENTER;

  const safeZoom = typeof zoom === 'number' && isFinite(zoom) ? zoom : 12;

  // Filter markers to only those with valid positions
  const validMarkers = useMemo(
    () => markers.filter((m) => isValidPoint(m.position)),
    [markers]
  );

  // Pre-compute icons to avoid rebuilding them every render
  const markerIcons = useMemo(() => {
    const icons: Record<string, L.Icon | L.DivIcon | undefined> = {};
    validMarkers.forEach((m) => {
      icons[m.id] = buildIcon(m);
    });
    return icons;
  }, [validMarkers]);

  // Filter polyline path to only valid points
  const validPolylinePath = useMemo(
    () => polylinePath.filter(isValidPoint),
    [polylinePath]
  );

  // IMPORTANT: react-leaflet MapContainer must have a height explicitly set
  const defaultStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    minHeight: '400px',
    ...containerStyle,
  };

  return (
    <div style={defaultStyle}>
      <MapErrorBoundary>
        <MapContainer
          center={safeCenter}
          zoom={safeZoom}
          style={{ height: '100%', width: '100%', zIndex: 0 }}
          zoomControl={true}
          scrollWheelZoom={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapController
            center={center}
            fitPoints={fitPoints}
            focusPosition={focusPosition}
            focusThrottleMs={focusThrottleMs}
            zoom={safeZoom}
          />

          {validPolylinePath.length > 0 && (
            <Polyline
              positions={validPolylinePath.map((p) => [p.lat, p.lng] as [number, number])}
              pathOptions={pathOptions}
            />
          )}

          {validMarkers.map((marker) => {
            const icon = markerIcons[marker.id];
            return (
              <Marker
                key={marker.id}
                position={[marker.position.lat, marker.position.lng]}
                icon={icon || new L.Icon.Default()}
                zIndexOffset={marker.zIndex}
                eventHandlers={{
                  click: () => {
                    if (marker.infoContent) {
                      setOpenMarkerId((current) => (current === marker.id ? null : marker.id));
                    }
                  },
                }}
              >
                {marker.infoContent && openMarkerId === marker.id && (
                  <Popup eventHandlers={{ remove: () => setOpenMarkerId(null) }}>
                    <div>{marker.infoContent}</div>
                  </Popup>
                )}
              </Marker>
            );
          })}
        </MapContainer>
      </MapErrorBoundary>
    </div>
  );
};

export default MapView;