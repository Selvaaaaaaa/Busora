import { useEffect, useRef, useState, useCallback } from 'react';

export interface BusLocation {
  latitude: number;
  longitude: number;
  speed?: number;
  timestamp?: string;
}

interface UseBusLocationWebSocketOptions {
  onError?: () => void;
}

export function useBusLocationWebSocket(
  busId: string,
  wsUrlBase: string,
  options?: UseBusLocationWebSocketOptions
): BusLocation | null {
  const [location, setLocation] = useState<BusLocation | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const errorCalled = useRef(false);

  useEffect(() => {
    if (!busId) return;
    errorCalled.current = false;
    const url = `${wsUrlBase.replace(/\/$/, '')}/ws/bus-location/${busId}`;
    wsRef.current = new WebSocket(url.replace('http', 'ws'));
    wsRef.current.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (typeof data.latitude === 'number' && typeof data.longitude === 'number') {
          setLocation({
            latitude: data.latitude,
            longitude: data.longitude,
            speed: data.speed,
            timestamp: data.timestamp,
          });
        }
      } catch { /* ignored */ }
    };
    wsRef.current.onerror = () => {
      if (!errorCalled.current && options?.onError) {
        errorCalled.current = true;
        options.onError();
      }
    };
    wsRef.current.onclose = () => {
      if (!errorCalled.current && options?.onError && !location) {
        errorCalled.current = true;
        options.onError();
      }
    };
    return () => {
      wsRef.current?.close();
      wsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busId, wsUrlBase]);

  return location;
}

/**
 * Hook that manages WebSocket connections for multiple buses at once.
 * This avoids calling hooks inside loops (Rules of Hooks violation).
 * @param busIds Array of bus IDs to track
 * @param wsUrlBase Base WebSocket URL
 * @returns Record mapping bus ID to its latest BusLocation (or null)
 */
export function useMultiBusLocationWebSocket(
  busIds: string[],
  wsUrlBase: string
): Record<string, BusLocation | null> {
  const [locations, setLocations] = useState<Record<string, BusLocation | null>>({});
  const wsRefs = useRef<Record<string, WebSocket>>({});
  const idsKey = busIds.join(',');

  const updateLocation = useCallback((busId: string, loc: BusLocation) => {
    setLocations(prev => ({ ...prev, [busId]: loc }));
  }, []);

  useEffect(() => {
    const currentIds = new Set(busIds);
    const activeIds = new Set(Object.keys(wsRefs.current));

    // Close WebSocket for buses no longer in the list
    for (const id of activeIds) {
      if (!currentIds.has(id)) {
        wsRefs.current[id]?.close();
        delete wsRefs.current[id];
      }
    }

    // Open WebSocket for new buses
    for (const busId of busIds) {
      if (!busId || wsRefs.current[busId]) continue;
      const url = `${wsUrlBase.replace(/\/$/, '')}/ws/bus-location/${busId}`.replace('http', 'ws');
      try {
        const ws = new WebSocket(url);
        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (typeof data.latitude === 'number' && typeof data.longitude === 'number') {
              updateLocation(busId, {
                latitude: data.latitude,
                longitude: data.longitude,
                speed: data.speed,
                timestamp: data.timestamp,
              });
            }
          } catch { /* ignored */ }
        };
        ws.onerror = () => { /* handled by fallback logic in BusMap */ };
        ws.onclose = () => {
          delete wsRefs.current[busId];
        };
        wsRefs.current[busId] = ws;
      } catch { /* ignored */ }
    }

    return () => {
      for (const ws of Object.values(wsRefs.current)) {
        ws?.close();
      }
      wsRefs.current = {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey, wsUrlBase, updateLocation]);

  return locations;
}
