
import { useEffect, useState } from 'react';
import api, { reverseGeocodeAPI } from '../../lib/api';

import { API_BASE_URL as API } from '../../config';

// Fetches live bus location from /bus-locations-realtime and uses it for ETA, address, and status
export function useEtaCardData(bus: any, route: any) {
  const [eta, setEta] = useState('N/A');
  const [avgSpeed, setAvgSpeed] = useState('N/A');
  const [busAddress, setBusAddress] = useState('');
  const [busStatus, setBusStatus] = useState('');
  const [upcomingStop, setUpcomingStop] = useState('');
  const liveLocation = bus?.realtimeLocation || null;

  const formatStopLabel = (stop: unknown): string => {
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
  };

  // Fetch ETA and avg speed using live location
  useEffect(() => {
    async function fetchEta() {
      const loc = liveLocation || bus;
      if (loc && route && loc.latitude && loc.longitude) {
        try {
          const res = await api.post(`${API}/bus-eta`, {
            bus_lat: loc.latitude,
            bus_lon: loc.longitude,
            speed_mps: loc.speed,
            route_id: route.id || bus.route,
          });
          if (res.data && typeof res.data.eta_minutes !== 'undefined' && res.data.eta_minutes !== null) {
            setEta(res.data.eta_minutes + ' min');
            setAvgSpeed(res.data.used_speed ? res.data.used_speed + ' km/h' : 'N/A');
          } else {
            setEta('N/A');
            setAvgSpeed('N/A');
          }
        } catch {
          setEta('N/A');
          setAvgSpeed('N/A');
        }
      } else {
        setEta('N/A');
        setAvgSpeed('N/A');
      }
    }
    fetchEta();
  }, [liveLocation, route, bus]);

  // Reverse geocode using live location
  useEffect(() => {
    const loc = liveLocation || bus;
    if (loc && loc.latitude && loc.longitude) {
      reverseGeocodeAPI.getAddress(loc.latitude, loc.longitude)
        .then(data => {
          console.log('Reverse geocode response:', data);
          if (data.address) {
            const name = data.address.bus_station || data.address.suburb || data.address.town || data.address.city || data.address.village || "";
            let district = data.address.county || data.address.state_district || "";
            const state = data.address.state || "";
            const country = data.address.country || "";
            if (name && district && name.toLowerCase() === district.toLowerCase()) district = "";
            setBusAddress([name, district, state, country].filter(Boolean).join(", "));
          } else {
            setBusAddress(data.display_name || `${loc.latitude}, ${loc.longitude}`);
          }
        })
        .catch((err) => {
          console.error('Reverse geocode error:', err);
          setBusAddress(`${loc.latitude}, ${loc.longitude}`);
        });
    } else {
      setBusAddress("");
    }
  }, [liveLocation, bus]);

  // Status and next stop using live location
  useEffect(() => {
    const loc = liveLocation || bus;
    if (!route || !loc || !loc.latitude || !loc.longitude) {
      setBusStatus("");
      setUpcomingStop("");
      return;
    }
    function haversine(lat1: number, lon1: number, lat2: number, lon2: number) {
      const toRad = (x: number) => (x * Math.PI) / 180;
      const R = 6371e3;
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return R * c;
    }
    const startDist = haversine(loc.latitude, loc.longitude, route.start_latitude, route.start_longitude);
    const endDist = haversine(loc.latitude, loc.longitude, route.end_latitude, route.end_longitude);
    const routeDist = haversine(route.start_latitude, route.start_longitude, route.end_latitude, route.end_longitude);
    if (startDist > routeDist && endDist > routeDist) {
      setBusStatus("not_started");
      setUpcomingStop("");
    } else if (endDist < 100) {
      setBusStatus("reached_destination");
      setUpcomingStop("");
    } else if (startDist < 100) {
      setBusStatus("just_started");
      setUpcomingStop(formatStopLabel(route.stops?.[0]) || "");
    } else {
      setBusStatus("en_route");
      if (route.stops && route.stops.length > 0) {
        const stops = route.stops.filter((s: { latitude?: number; longitude?: number }) =>
          Number.isFinite(s?.latitude) && Number.isFinite(s?.longitude));
        const distances = stops.map((s: {latitude: number; longitude: number}) =>
          haversine(loc.latitude, loc.longitude, s.latitude, s.longitude));
        const nearest = distances.indexOf(Math.min(...distances));
        const index = distances[nearest] < 100 ? nearest + 1 : nearest;
        setUpcomingStop(formatStopLabel(stops[index] ?? (stops.length ? route.end_location_name : route.stops[0])));
      } else {
        setUpcomingStop("");
      }
    }
  }, [route, liveLocation, bus]);

  return { eta, avgSpeed, busAddress, busStatus, upcomingStop };
}
