import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  Package,
  PackageMinus,
  PackagePlus,
  RefreshCw,
} from "lucide-react";
import { api, ApiError } from "../api/client";
import { LoadPalletModal } from "../components/LoadPalletModal";
import { useAuth } from "../context/AuthContext";
import type {
  OperationResponse,
  StorageLocationCell,
  WarehouseMapResponse,
} from "../types";

const POLL_INTERVAL_MS = 2500;

export const WarehouseMapPage: React.FC = () => {
  const { user } = useAuth();
  const canOperate = user?.role === "ADMIN" || user?.role === "TECHNICIAN";

  const [mapData, setMapData] = useState<WarehouseMapResponse | null>(null);
  const [selectedCode, setSelectedCode] = useState<string>("A1");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [loadModalOpen, setLoadModalOpen] = useState(false);
  const [loadModalDestination, setLoadModalDestination] = useState<
    string | undefined
  >(undefined);
  const [unloadingCode, setUnloadingCode] = useState<string | null>(null);

  const fetchMap = useCallback(async (silent = false) => {
    if (!silent) setError(null);
    try {
      const data = await api.getWarehouseMap();
      setMapData(data);
      setError(null);
    } catch (err) {
      if (!silent) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Failed to load warehouse map."
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchMap(false);

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchMap(true);
      }
    }, POLL_INTERVAL_MS);

    const handleFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        void fetchMap(true);
      }
    };

    window.addEventListener("focus", handleFocusOrVisible);
    document.addEventListener("visibilitychange", handleFocusOrVisible);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", handleFocusOrVisible);
      document.removeEventListener("visibilitychange", handleFocusOrVisible);
    };
  }, [fetchMap]);

  const locationByCode = useMemo(() => {
    const map = new Map<string, StorageLocationCell>();
    for (const loc of mapData?.locations ?? []) {
      map.set(loc.code, loc);
    }
    return map;
  }, [mapData]);

  const selectedLocation =
    locationByCode.get(selectedCode) ?? mapData?.locations[0] ?? null;

  const openLoadModal = (preferredCode?: string) => {
    setLoadModalDestination(preferredCode);
    setLoadModalOpen(true);
  };

  const handleLoadSuccess = (res: OperationResponse) => {
    setBanner({ type: "success", message: res.message });
    if (res.pallet.location_code) {
      setSelectedCode(res.pallet.location_code);
    }
    void fetchMap(true);
  };

  const handleUnload = async (locationCode: string) => {
    setBanner(null);
    setUnloadingCode(locationCode);
    try {
      const res = await api.unloadPallet(locationCode);
      setBanner({ type: "success", message: res.message });
      await fetchMap(true);
    } catch (err) {
      setBanner({
        type: "error",
        message:
          err instanceof ApiError
            ? err.message
            : `Failed to unload location ${locationCode}.`,
      });
    } finally {
      setUnloadingCode(null);
    }
  };

  if (loading && !mapData) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading warehouse floor map...
      </div>
    );
  }

  if (error && !mapData) {
    return (
      <div
        role="alert"
        className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
      >
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{error}</span>
      </div>
    );
  }

  if (!mapData) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Warehouse Floor Map
          </h1>
          <p className="text-sm text-slate-500">
            5×5 automated storage grid ·{" "}
            <span data-testid="map-summary-counts" className="font-medium text-slate-700">
              {mapData.occupied_count} occupied / {mapData.free_count} free
            </span>{" "}
            (24 storage locations + A1 transfer point)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void fetchMap(false)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Refresh</span>
          </button>

          {canOperate && (
            <button
              type="button"
              onClick={() => openLoadModal()}
              data-testid="open-load-button"
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
            >
              <PackagePlus className="h-4 w-4" />
              <span>Load Pallet</span>
            </button>
          )}
        </div>
      </div>

      {banner && (
        <div
          role={banner.type === "error" ? "alert" : "status"}
          data-testid="operation-banner"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            banner.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span>{banner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs font-medium underline opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Legend */}
      <div
        aria-label="Warehouse map legend"
        className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs sm:text-sm"
      >
        <span className="font-semibold text-slate-700">Legend:</span>
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded border-2 border-dashed border-sky-500 bg-sky-50 text-sky-700">
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </span>
          <span className="text-slate-700">
            <strong>A1 Transfer Point</strong> (Entry / Exit)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded border border-emerald-400 bg-emerald-100 text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5" />
          </span>
          <span className="text-slate-700">
            <strong>FREE</strong> Storage (Green)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded border border-rose-400 bg-rose-100 text-rose-800">
            <Package className="h-3.5 w-3.5" />
          </span>
          <span className="text-slate-700">
            <strong>OCCUPIED</strong> Storage (Red)
          </span>
        </div>
        <span className="ml-auto text-xs text-slate-400">
          Auto-syncs every 2.5s · Updated{" "}
          {new Date(mapData.updated_at).toLocaleTimeString()}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* 5x5 Warehouse Floor Grid */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-3 sm:p-5 shadow-sm overflow-x-auto">
          <div className="min-w-[320px]">
            {/* Column Headers A-E */}
            <div className="grid grid-cols-[28px_repeat(5,minmax(0,1fr))] gap-1.5 sm:gap-2.5 mb-2">
              <div />
              {mapData.columns.map((col) => (
                <div
                  key={col}
                  className="text-center text-xs sm:text-sm font-bold text-slate-500 uppercase tracking-wider"
                >
                  {col}
                </div>
              ))}
            </div>

            {/* Rows 1-5 */}
            <div className="space-y-1.5 sm:space-y-2.5">
              {mapData.rows.map((row) => (
                <div
                  key={row}
                  className="grid grid-cols-[28px_repeat(5,minmax(0,1fr))] gap-1.5 sm:gap-2.5 items-stretch"
                >
                  <div className="flex items-center justify-center text-xs sm:text-sm font-bold text-slate-500">
                    {row}
                  </div>

                  {mapData.columns.map((col) => {
                    const code = `${col}${row}`;
                    const cell = locationByCode.get(code);
                    if (!cell) return <div key={code} />;

                    const isSelected = selectedLocation?.code === cell.code;

                    let cardStyle =
                      "border-emerald-300 bg-emerald-50 text-emerald-950 hover:bg-emerald-100";
                    let badgeText = "FREE";
                    let Icon = CheckCircle2;

                    if (cell.state === "TRANSFER") {
                      cardStyle =
                        "border-2 border-dashed border-sky-500 bg-sky-50 text-sky-950 hover:bg-sky-100";
                      badgeText = "TRANSFER";
                      Icon = ArrowLeftRight;
                    } else if (cell.state === "OCCUPIED") {
                      cardStyle =
                        "border-rose-300 bg-rose-50 text-rose-950 hover:bg-rose-100";
                      badgeText = "OCCUPIED";
                      Icon = Package;
                    }

                    return (
                      <button
                        key={cell.code}
                        type="button"
                        data-testid={`cell-${cell.code}`}
                        data-state={cell.state}
                        aria-label={`Location ${cell.code}, ${badgeText}${
                          cell.pallet ? `, pallet ${cell.pallet.pallet_number}` : ""
                        }`}
                        onClick={() => setSelectedCode(cell.code)}
                        className={`relative flex flex-col justify-between rounded-xl border p-2 sm:p-3 text-left transition-all min-h-[74px] sm:min-h-[88px] ${cardStyle} ${
                          isSelected ? "ring-2 ring-slate-900 ring-offset-1" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 w-full">
                          <span className="text-xs sm:text-sm font-bold">
                            {cell.code}
                          </span>
                          <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                        </div>

                        <div className="mt-1">
                          <div className="text-[10px] sm:text-[11px] font-bold tracking-wide uppercase">
                            {badgeText}
                          </div>
                          {cell.pallet ? (
                            <div className="truncate text-[10px] sm:text-xs font-medium opacity-90">
                              {cell.pallet.pallet_number}
                            </div>
                          ) : cell.state === "TRANSFER" ? (
                            <div className="truncate text-[10px] sm:text-xs opacity-75">
                              In / Out
                            </div>
                          ) : (
                            <div className="truncate text-[10px] sm:text-xs opacity-70">
                              Available
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Location & Pallet Inspector Panel */}
        <aside
          aria-label="Selected location details"
          data-testid="location-inspector"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
        >
          {selectedLocation ? (
            <>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <div className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Selected Location
                  </div>
                  <div className="text-2xl font-bold text-slate-900">
                    {selectedLocation.code}
                  </div>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                    selectedLocation.state === "TRANSFER"
                      ? "bg-sky-100 text-sky-800"
                      : selectedLocation.state === "OCCUPIED"
                      ? "bg-rose-100 text-rose-800"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {selectedLocation.state}
                </span>
              </div>

              {selectedLocation.state === "TRANSFER" && (
                <div className="space-y-2 text-sm text-slate-600">
                  <p>
                    <strong>A1</strong> is the warehouse transfer point where
                    pallets enter for loading and exit upon unloading.
                  </p>
                  <p className="text-xs text-slate-500">
                    Pallets do not remain stored at A1. Use Load to transfer a
                    pallet from A1 into any free storage slot.
                  </p>
                  {canOperate && (
                    <button
                      type="button"
                      onClick={() => openLoadModal()}
                      className="mt-2 w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                    >
                      <PackagePlus className="h-4 w-4" />
                      <span>Load Pallet from A1</span>
                    </button>
                  )}
                </div>
              )}

              {selectedLocation.state === "FREE" && (
                <div className="space-y-3 text-sm text-slate-600">
                  <p>
                    Storage slot <strong>{selectedLocation.code}</strong> is
                    currently free and ready to accept one pallet.
                  </p>
                  {canOperate && (
                    <button
                      type="button"
                      data-testid="load-selected-slot-btn"
                      onClick={() => openLoadModal(selectedLocation.code)}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                    >
                      <PackagePlus className="h-4 w-4" />
                      <span>Load into {selectedLocation.code}</span>
                    </button>
                  )}
                </div>
              )}

              {selectedLocation.state === "OCCUPIED" &&
                selectedLocation.pallet && (
                  <div className="space-y-4">
                    <dl className="divide-y divide-slate-100 text-sm">
                      <div className="py-2 flex justify-between gap-2">
                        <dt className="text-slate-500">Pallet Number</dt>
                        <dd
                          className="font-semibold text-slate-900"
                          data-testid="inspector-pallet-number"
                        >
                          {selectedLocation.pallet.pallet_number}
                        </dd>
                      </div>
                      <div className="py-2 flex justify-between gap-2">
                        <dt className="text-slate-500">Barcode</dt>
                        <dd
                          className="font-mono text-slate-900"
                          data-testid="inspector-barcode"
                        >
                          {selectedLocation.pallet.barcode}
                        </dd>
                      </div>
                      <div className="py-2 flex justify-between gap-2">
                        <dt className="text-slate-500">Item / Product</dt>
                        <dd
                          className="font-medium text-slate-900 text-right"
                          data-testid="inspector-item-name"
                        >
                          {selectedLocation.pallet.item_name}
                        </dd>
                      </div>
                      <div className="py-2 flex justify-between gap-2">
                        <dt className="text-slate-500">Quantity</dt>
                        <dd
                          className="font-semibold text-slate-900"
                          data-testid="inspector-quantity"
                        >
                          {selectedLocation.pallet.quantity}
                        </dd>
                      </div>
                      <div className="py-2 flex justify-between gap-2">
                        <dt className="text-slate-500">Loaded By</dt>
                        <dd className="text-slate-700">
                          {selectedLocation.pallet.loaded_by_username || "—"}
                        </dd>
                      </div>
                      <div className="py-2 flex justify-between gap-2">
                        <dt className="text-slate-500">Loaded At</dt>
                        <dd className="text-slate-700 text-right text-xs">
                          {new Date(
                            selectedLocation.pallet.loaded_at
                          ).toLocaleString()}
                        </dd>
                      </div>
                    </dl>

                    {canOperate && (
                      <button
                        type="button"
                        data-testid="unload-button"
                        disabled={unloadingCode === selectedLocation.code}
                        onClick={() => void handleUnload(selectedLocation.code)}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                      >
                        <PackageMinus className="h-4 w-4" />
                        <span>
                          {unloadingCode === selectedLocation.code
                            ? "Unloading to A1..."
                            : `Unload ${selectedLocation.code} to A1`}
                        </span>
                      </button>
                    )}
                  </div>
                )}
            </>
          ) : (
            <p className="text-sm text-slate-500">
              Select a location on the warehouse grid to inspect details.
            </p>
          )}
        </aside>
      </div>

      <LoadPalletModal
        isOpen={loadModalOpen}
        locations={mapData.locations}
        initialDestination={loadModalDestination}
        onClose={() => setLoadModalOpen(false)}
        onSuccess={handleLoadSuccess}
      />
    </div>
  );
};
