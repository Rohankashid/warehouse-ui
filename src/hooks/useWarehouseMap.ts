import { useCallback, useEffect, useRef, useState } from "react";
import {
  API_BASE_URL,
  ApiError,
  api,
  getFreshAccessToken,
} from "@/api/client";
import type { WarehouseMapResponse } from "@/types";

export type MapConnectionState = "connecting" | "connected" | "reconnecting";

const HEARTBEAT_INTERVAL_MS = 25_000;

function buildWebSocketUrl(token: string): string {
  const wsBase = API_BASE_URL.replace(/^http:/i, "ws:").replace(
    /^https:/i,
    "wss:"
  );
  return `${wsBase}/ws/warehouse/map/?token=${encodeURIComponent(token)}`;
}

export function useWarehouseMap() {
  const [mapData, setMapData] = useState<WarehouseMapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connectionState, setConnectionState] =
    useState<MapConnectionState>("connecting");

  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const heartbeatTimerRef = useRef<number | null>(null);
  const retryAttemptRef = useRef(0);
  const unmountedRef = useRef(false);

  const fetchSnapshot = useCallback(async (silent = false) => {
    if (!silent) setError(null);
    try {
      const data = await api.getWarehouseMap();
      if (!unmountedRef.current) {
        setMapData(data);
        setError(null);
      }
    } catch (err) {
      if (!silent && !unmountedRef.current) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Failed to load warehouse map."
        );
      }
    } finally {
      if (!unmountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    unmountedRef.current = false;

    const clearTimers = () => {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (heartbeatTimerRef.current !== null) {
        window.clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = null;
      }
    };

    const connectWebSocket = async () => {
      if (unmountedRef.current) return;
      const token = await getFreshAccessToken();
      if (!token || unmountedRef.current) return;

      try {
        const ws = new WebSocket(buildWebSocketUrl(token));
        socketRef.current = ws;

        ws.onopen = () => {
          if (unmountedRef.current) {
            ws.close();
            return;
          }
          retryAttemptRef.current = 0;
          setConnectionState("connected");

          heartbeatTimerRef.current = window.setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: "ping" }));
            }
          }, HEARTBEAT_INTERVAL_MS);
        };

        ws.onmessage = (event) => {
          if (unmountedRef.current) return;
          try {
            const msg = JSON.parse(event.data as string) as {
              type?: string;
              data?: WarehouseMapResponse;
            };
            if (msg.type === "map.snapshot" && msg.data) {
              setMapData(msg.data);
              setError(null);
              setLoading(false);
            }
          } catch {
            // ignore non-JSON frames
          }
        };

        ws.onclose = () => {
          if (heartbeatTimerRef.current !== null) {
            window.clearInterval(heartbeatTimerRef.current);
            heartbeatTimerRef.current = null;
          }
          if (unmountedRef.current) return;

          setConnectionState("reconnecting");
          const delayMs = Math.min(
            10_000,
            1_000 * 2 ** retryAttemptRef.current
          );
          retryAttemptRef.current += 1;
          reconnectTimerRef.current = window.setTimeout(() => {
            void fetchSnapshot(true);
            void connectWebSocket();
          }, delayMs);
        };

        ws.onerror = () => {
          // Let onclose handle backoff reconnection cleanly
          ws.close();
        };
      } catch {
        setConnectionState("reconnecting");
      }
    };

    void fetchSnapshot(false);
    void connectWebSocket();

    const handleVisibleOrFocus = () => {
      if (document.visibilityState !== "visible") return;
      if (socketRef.current?.readyState !== WebSocket.OPEN) {
        void fetchSnapshot(true);
      }
    };

    window.addEventListener("focus", handleVisibleOrFocus);
    document.addEventListener("visibilitychange", handleVisibleOrFocus);

    return () => {
      unmountedRef.current = true;
      clearTimers();
      window.removeEventListener("focus", handleVisibleOrFocus);
      document.removeEventListener("visibilitychange", handleVisibleOrFocus);
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [fetchSnapshot]);

  return {
    mapData,
    loading,
    error,
    connectionState,
    refresh: fetchSnapshot,
  };
}
