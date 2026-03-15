import { useEffect, useRef, useState, useCallback } from 'react';

export interface BusLocation {
  latitude: number;
  longitude: number;
  speed?: number;
  timestamp?: number | string | null;
}

interface UseBusLocationWebSocketOptions {
  onError?: () => void;
}

export function useBusLocationWebSocket(
  busId: string,
  wsUrlBase: string,
  options?: UseBusLocationWebSocketOptions
): BusLocation | null {
  const TRACKING_DEBUG = import.meta.env.DEV || import.meta.env.VITE_TRACKING_DEBUG === 'true';
  const [location, setLocation] = useState<BusLocation | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const errorCalled = useRef(false);
  // Use a ref to track whether we ever received a message, so onclose
  // can read the latest value without a stale closure over `location`.
  const receivedMessage = useRef(false);

  useEffect(() => {
    if (!busId) {
      setLocation(null);
      return;
    }
    errorCalled.current = false;
    receivedMessage.current = false;
    setLocation(null);

    // wsUrlBase is already ws(s):// — do NOT double-replace
    const base = wsUrlBase.replace(/\/$/, '');
    const url = `${base}/ws/bus-location/${busId}`;

    if (TRACKING_DEBUG) {
      console.debug('[useBusLocationWebSocket] connect:', { busId, url });
    }

    wsRef.current = new WebSocket(url);
    wsRef.current.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (typeof data.latitude === 'number' && typeof data.longitude === 'number') {
          receivedMessage.current = true;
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
      if (TRACKING_DEBUG) {
        console.debug('[useBusLocationWebSocket] error:', { busId, url });
      }
      if (!errorCalled.current && options?.onError) {
        errorCalled.current = true;
        options.onError();
      }
    };
    wsRef.current.onclose = () => {
      if (TRACKING_DEBUG) {
        console.debug('[useBusLocationWebSocket] closed:', { busId, url, receivedMessage: receivedMessage.current });
      }
      // Only fire onError if we never received a valid location message
      if (!errorCalled.current && options?.onError && !receivedMessage.current) {
        errorCalled.current = true;
        options.onError();
      }
    };
    return () => {
      wsRef.current?.close();
      wsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [TRACKING_DEBUG, busId, wsUrlBase]);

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
      // wsUrlBase is already ws(s):// — do NOT double-replace
      const url = `${wsUrlBase.replace(/\/$/, '')}/ws/bus-location/${busId}`;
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
