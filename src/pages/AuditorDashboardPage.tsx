import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  PackageCheck,
  RefreshCw,
  Search,
} from "lucide-react";
import { api, ApiError } from "../api/client";
import type { AuditorDashboardResponse } from "../types";

export const AuditorDashboardPage: React.FC = () => {
  const [data, setData] = useState<AuditorDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const loadDashboard = async () => {
    setError(null);
    try {
      const res = await api.getAuditorDashboard();
      setData(res);
      if (res.history.length > 0) {
        setSelectedDay((prev) => prev ?? res.history[res.history.length - 1].date);
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to load auditor dashboard."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  const filteredPallets = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    if (!q) return data.active_pallets;
    return data.active_pallets.filter(
      (p) =>
        p.pallet_number.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.item_name.toLowerCase().includes(q) ||
        (p.location_code ?? "").toLowerCase().includes(q)
    );
  }, [data, query]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading auditor analytics...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div
        role="alert"
        className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
      >
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{error ?? "Unable to load dashboard."}</span>
      </div>
    );
  }

  const activeDay =
    data.history.find((d) => d.date === selectedDay) ??
    data.history[data.history.length - 1];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Auditor Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Read-only occupancy analytics, 7-day capacity history, and pallet inspection logs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Refresh</span>
        </button>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Occupied Storage
          </div>
          <div
            className="mt-2 text-3xl font-bold text-rose-700"
            data-testid="auditor-occupied-count"
          >
            {data.summary.occupied_count}
            <span className="text-base font-normal text-slate-400">
              {" "}
              / {data.summary.capacity}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">Active pallets in storage slots</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Free Capacity
          </div>
          <div
            className="mt-2 text-3xl font-bold text-emerald-700"
            data-testid="auditor-free-count"
          >
            {data.summary.free_count}
            <span className="text-base font-normal text-slate-400">
              {" "}
              / {data.summary.capacity}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">Available storage locations</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Space Utilization
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            {data.summary.utilization_pct}%
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Excludes transient transfer point {data.summary.transfer_point}
          </p>
        </div>
      </div>

      {/* 7-Day Occupancy & Free Capacity Chart */}
      <section
        aria-label="7-day occupancy chart"
        data-testid="auditor-7day-chart"
        className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-slate-700" />
            <h2 className="text-lg font-semibold text-slate-900">
              7-Day Occupancy &amp; Free Capacity
            </h2>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="h-3 w-3 rounded bg-rose-500 inline-block" />
              Occupied
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="h-3 w-3 rounded bg-emerald-400 inline-block" />
              Free
            </span>
          </div>
        </div>

        <p className="text-xs text-slate-500">{data.history_definition}</p>

        <div className="grid grid-cols-7 gap-2 sm:gap-4 pt-2 items-end">
          {data.history.map((day) => {
            const occPct = (day.occupied_count / day.capacity) * 100;
            const freePct = (day.free_count / day.capacity) * 100;
            const isSelected = activeDay?.date === day.date;

            return (
              <button
                key={day.date}
                type="button"
                onClick={() => setSelectedDay(day.date)}
                data-testid={`chart-day-${day.date}`}
                className={`group flex flex-col items-center rounded-xl p-1.5 sm:p-2 transition-colors ${
                  isSelected ? "bg-slate-100 ring-1 ring-slate-300" : "hover:bg-slate-50"
                }`}
              >
                <div className="text-[10px] sm:text-xs font-semibold text-slate-700 mb-1.5">
                  {day.occupied_count}/{day.free_count}
                </div>
                <div className="w-full max-w-[44px] h-40 rounded-lg overflow-hidden border border-slate-200 flex flex-col bg-slate-50">
                  <div
                    className="w-full bg-emerald-400 transition-all"
                    style={{ height: `${freePct}%` }}
                    title={`${day.label}: ${day.free_count} free`}
                  />
                  <div
                    className="w-full bg-rose-500 transition-all"
                    style={{ height: `${occPct}%` }}
                    title={`${day.label}: ${day.occupied_count} occupied`}
                  />
                </div>
                <div className="mt-2 text-[10px] sm:text-xs font-medium text-slate-700">
                  {day.label}
                </div>
                {day.is_today && (
                  <span className="mt-0.5 rounded bg-slate-900 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                    Today
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeDay && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 text-xs sm:text-sm text-slate-700 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>{activeDay.date}</strong>
              {activeDay.is_today ? " (Live current state)" : " (Daily snapshot)"}
            </span>
            <span>
              Occupied: <strong className="text-rose-700">{activeDay.occupied_count}</strong> ·
              Free: <strong className="text-emerald-700">{activeDay.free_count}</strong> ·
              Capacity: <strong>{activeDay.capacity}</strong>
            </span>
          </div>
        )}
      </section>

      {/* Active Pallets & Movement Logs */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2">
              <PackageCheck className="h-5 w-5 text-slate-700" />
              <h2 className="text-lg font-semibold text-slate-900">
                Current Pallet Inventory ({data.active_pallets.length})
              </h2>
            </div>
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter pallet, barcode, slot..."
                className="w-full sm:w-56 rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-3">Slot</th>
                  <th className="py-2 pr-3">Pallet #</th>
                  <th className="py-2 pr-3">Item</th>
                  <th className="py-2 pr-3">Qty</th>
                  <th className="py-2">Barcode</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPallets.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">
                      No matching pallets in storage.
                    </td>
                  </tr>
                ) : (
                  filteredPallets.map((pallet) => (
                    <tr key={pallet.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 font-bold text-slate-900">
                        {pallet.location_code}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-slate-800">
                        {pallet.pallet_number}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700">
                        {pallet.item_name}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        {pallet.quantity}
                      </td>
                      <td className="py-2.5 font-mono text-xs text-slate-600">
                        {pallet.barcode}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">
            Recent Transfer Activity
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Pallet</th>
                  <th className="py-2 pr-3">Route</th>
                  <th className="py-2 pr-3">User</th>
                  <th className="py-2">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recent_movements.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">
                      No movements recorded yet.
                    </td>
                  </tr>
                ) : (
                  data.recent_movements.map((mov) => (
                    <tr key={mov.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                            mov.action === "LOAD"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {mov.action === "LOAD" ? (
                            <ArrowUpRight className="h-3 w-3" />
                          ) : (
                            <ArrowDownLeft className="h-3 w-3" />
                          )}
                          {mov.action}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-slate-800">
                        {mov.pallet_number}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-xs text-slate-700">
                        {mov.from_location} → {mov.to_location}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {mov.performed_by_username || "—"}
                      </td>
                      <td className="py-2.5 text-xs text-slate-500">
                        {new Date(mov.timestamp).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
