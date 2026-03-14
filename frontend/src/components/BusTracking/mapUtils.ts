import { reverseGeocodeAPI } from '../../lib/api';

export interface MapPoint {
  lat: number;
  lng: number;
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function toNum(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatStopLabel(stop: unknown): string {
  if (typeof stop === 'string') {
    return stop;
  }
  if (stop && typeof stop === 'object') {
    const maybeStop = stop as {
      name?: string;
      latitude?: number;
      longitude?: number;
      lat?: number;
      lng?: number;
    };
    if (maybeStop.name) {
      return maybeStop.name;
    }
    const lat = typeof maybeStop.latitude === 'number' ? maybeStop.latitude : maybeStop.lat;
    const lng = typeof maybeStop.longitude === 'number' ? maybeStop.longitude : maybeStop.lng;
    if (typeof lat === 'number' && typeof lng === 'number') {
      return `${lat}, ${lng}`;
    }
  }
  return '';
}

export function getStopCoords(stop: unknown): MapPoint | null {
  if (!stop || typeof stop !== 'object') {
    return null;
  }
  const maybeStop = stop as {
    latitude?: number | string;
    longitude?: number | string;
    lat?: number | string;
    lng?: number | string;
  };
  const lat = toNum(maybeStop.latitude) ?? toNum(maybeStop.lat);
  const lng = toNum(maybeStop.longitude) ?? toNum(maybeStop.lng);
  return lat !== null && lng !== null ? { lat, lng } : null;
}

export function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const radius = 6371e3;
  const deltaLat = toRad(lat2 - lat1);
  const deltaLon = toRad(lon2 - lon1);
  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(deltaLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return radius * c;
}

export function buildRouteEndpoints(route: {
  start_latitude?: unknown;
  start_longitude?: unknown;
  end_latitude?: unknown;
  end_longitude?: unknown;
} | null | undefined): MapPoint[] {
  const startLat = toNum(route?.start_latitude);
  const startLng = toNum(route?.start_longitude);
  const endLat = toNum(route?.end_latitude);
  const endLng = toNum(route?.end_longitude);

  if (startLat === null || startLng === null || endLat === null || endLng === null) {
    return [];
  }

  return [
    { lat: startLat, lng: startLng },
    { lat: endLat, lng: endLng },
  ];
}

export async function getRoadRoute(
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number
): Promise<MapPoint[]> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;
    const response = await fetch(url);
    const data = await response.json();
    if (data.routes?.[0]?.geometry?.coordinates) {
      return data.routes[0].geometry.coordinates.map(([lng, lat]: [number, number]) => ({ lat, lng }));
    }
  } catch {
    // Ignore OSRM failures and let callers fall back to straight lines.
  }
  return [];
}

export async function reverseGeocodeLabel(lat: number, lng: number): Promise<string> {
  try {
    const data = await reverseGeocodeAPI.getAddress(lat, lng);
    if (data.address) {
      const name =
        data.address.bus_station ||
        data.address.suburb ||
        data.address.town ||
        data.address.city ||
        data.address.village ||
        '';
      let district = data.address.county || data.address.state_district || '';
      const state = data.address.state || '';
      const country = data.address.country || '';
      if (name && district && name.toLowerCase() === district.toLowerCase()) {
        district = '';
      }
      return [name, district, state, country].filter(Boolean).join(', ');
    }
    return data.display_name || `${lat}, ${lng}`;
  } catch {
    return `${lat}, ${lng}`;
  }
}

export function uniquePoints(points: MapPoint[]): MapPoint[] {
  const seen = new Set<string>();
  return points.filter((point) => {
    const key = `${point.lat}:${point.lng}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}