import React, { useEffect, useState } from "react";
import { AlertCircle, BatteryCharging, Bot, Clock, RefreshCw } from "lucide-react";
import { api, ApiError } from "../api/client";
import type { ShuttleStatus } from "../types";

const SHUTTLE_BADGES: Record<string, string> = {
  IDLE: "bg-emerald-100 text-emerald-800 border-emerald-200",
  ACTIVE: "bg-sky-100 text-sky-800 border-sky-200",
  MAINTENANCE: "bg-amber-100 text-amber-800 border-amber-200",
  OFFLINE: "bg-rose-100 text-rose-800 border-rose-200",
};

export const ShuttleStatusPage: React.FC = () => {
  const [shuttle, setShuttle] = useState<ShuttleStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchShuttle = async () => {
    setError(null);
    try {
      const data = await api.getShuttleStatus();
      setShuttle(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load shuttle status."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchShuttle();
  }, []);

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading shuttle status...
      </div>
    );
  }

  if (error || !shuttle) {
    return (
      <div
        role="alert"
        className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
      >
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{error ?? "Shuttle record not found."}</span>
      </div>
    );
  }

  const batteryColor =
    shuttle.battery_pct >= 50
      ? "bg-emerald-500"
      : shuttle.battery_pct >= 25
      ? "bg-amber-500"
      : "bg-rose-500";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Shuttle Status
          </h1>
          <p className="text-sm text-slate-500">
            Live database telemetry for the transfer shuttle operating between A1 and storage slots.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchShuttle()}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm max-w-2xl">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Bot className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Shuttle Identifier
              </div>
              <div
                className="text-xl font-bold text-slate-900"
                data-testid="shuttle-identifier"
              >
                {shuttle.identifier}
              </div>
            </div>
          </div>

          <span
            data-testid="shuttle-status-badge"
            className={`rounded-full border px-3 py-1 text-sm font-semibold ${
              SHUTTLE_BADGES[shuttle.status] ?? "bg-slate-100 text-slate-700"
            }`}
          >
            {shuttle.status}
          </span>
        </div>

        <div className="pt-6 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                <BatteryCharging className="h-4 w-4 text-slate-500" />
                <span>Battery Level</span>
              </span>
              <span
                className="text-lg font-bold text-slate-900"
                data-testid="shuttle-battery"
              >
                {shuttle.battery_pct}%
              </span>
            </div>
            <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all ${batteryColor}`}
                style={{ width: `${Math.min(100, Math.max(0, shuttle.battery_pct))}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 pt-2">
            <Clock className="h-3.5 w-3.5" />
            <span>
              Last updated: {new Date(shuttle.updated_at).toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
