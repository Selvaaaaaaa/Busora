import { useEffect, useRef, useState, useCallback } from 'react';

export interface BusLocation {
  latitude: number;
  longitude: number;
  speed?: number;
  timestamp?: number | string | null;
}

interface UseBusLocationWebSocketOptions {
  onError?: () => void;
  busNumber?: string;
}

export function useBusLocationWebSocket(
  busId: string,
  wsUrlBase: string,
  options?: UseBusLocationWebSocketOptions
): BusLocation | null {
  const TRACKING_DEBUG = import.meta.env.VITE_TRACKING_DEBUG === 'true';
  const [location, setLocation] = useState<BusLocation | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const errorCalled = useRef(false);
  // Use a ref to track whether we ever received a message, so onclose
  // can read the latest value without a stale closure over `location`.
  const receivedMessage = useRef(false);

  useEffect(() => {
    const normalizedBusId = String(busId || '').trim();
    const normalizedBase = String(wsUrlBase || '').trim().replace(/\/$/, '');

    if (!normalizedBusId || !normalizedBase) {
      setLocation(null);
      if (wsRef.current) {
        try {
          wsRef.current.close(1000, 'No bus selected');
        } catch {
          // ignored
        }
        wsRef.current = null;
      }
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      return;
    }

    let disposed = false;
    let reconnectAttempt = 0;
    const maxReconnectDelayMs = 15_000;

    const scheduleReconnect = (delayMs: number) => {
      if (disposed) return;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      reconnectTimerRef.current = setTimeout(() => {
        reconnectTimerRef.current = null;
        connect();
      }, delayMs);
    };

    const connect = () => {
      if (disposed) return;

      const wsUrl = `${normalizedBase}/ws/bus-location/${encodeURIComponent(normalizedBusId)}`;

      if (wsRef.current) {
        try {
          wsRef.current.close(1000, 'Switching connection');
        } catch {
          // ignored
        }
        wsRef.current = null;
      }

      if (TRACKING_DEBUG) {
        console.debug('[useBusLocationWebSocket] connect:', {
          busId: normalizedBusId,
          busNumber: options?.busNumber || null,
          wsUrl,
          reconnectAttempt,
        });
      }

      const socket = new WebSocket(wsUrl);
      wsRef.current = socket;

      socket.onopen = () => {
        reconnectAttempt = 0;
        if (TRACKING_DEBUG) {
          console.debug('[useBusLocationWebSocket] open:', {
            busId: normalizedBusId,
            busNumber: options?.busNumber || null,
            wsUrl,
          });
        }
      };

      socket.onmessage = (event) => {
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
        } catch {
          // ignored
        }
      };

      socket.onerror = () => {
        if (TRACKING_DEBUG) {
          console.debug('[useBusLocationWebSocket] error:', {
            busId: normalizedBusId,
            busNumber: options?.busNumber || null,
            wsUrl,
          });
        }
        if (!errorCalled.current && options?.onError) {
          errorCalled.current = true;
          options.onError();
        }
      };

      socket.onclose = (event) => {
        if (wsRef.current === socket) {
          wsRef.current = null;
        }

        if (TRACKING_DEBUG) {
          console.debug('[useBusLocationWebSocket] closed:', {
            busId: normalizedBusId,
            busNumber: options?.busNumber || null,
            wsUrl,
            code: event.code,
            reason: event.reason,
            receivedMessage: receivedMessage.current,
          });
        }

        // Only fire onError if we never received a valid location message
        if (!errorCalled.current && options?.onError && !receivedMessage.current) {
          errorCalled.current = true;
          options.onError();
        }

        if (disposed) return;

        // Do not reconnect immediately; backoff even for policy-close (1008).
        if (event.code === 1000) {
          return;
        }

        const delayMs = event.code === 1008
          ? Math.min(maxReconnectDelayMs, 2000 + reconnectAttempt * 1000)
          : Math.min(maxReconnectDelayMs, 500 * Math.pow(2, reconnectAttempt));

        reconnectAttempt += 1;
        scheduleReconnect(delayMs);
      };
    };

    errorCalled.current = false;
    receivedMessage.current = false;
    setLocation(null);

    connect();

    return () => {
      disposed = true;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsRef.current) {
        try {
          wsRef.current.close(1000, 'Bus changed or component unmounted');
        } catch {
          // ignored
        }
      }
      wsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [TRACKING_DEBUG, busId, wsUrlBase, options?.busNumber]);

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
