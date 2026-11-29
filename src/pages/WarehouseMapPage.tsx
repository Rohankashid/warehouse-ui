import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  Package,
  PackageMinus,
  PackagePlus,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { api, ApiError } from "@/api/client";
import { LoadPalletModal } from "@/components/LoadPalletModal";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";
import type {
  OperationResponse,
  StorageLocationCell,
  WarehouseMapResponse,
} from "@/types";

const POLL_INTERVAL_MS = 2500;
type GridFilter = "ALL" | "FREE" | "OCCUPIED";

export const WarehouseMapPage: React.FC = () => {
  const { user } = useAuth();
  const canOperate = user?.role === "ADMIN" || user?.role === "TECHNICIAN";

  const [mapData, setMapData] = useState<WarehouseMapResponse | null>(null);
  const [selectedCode, setSelectedCode] = useState<string>("A1");
  const [filter, setFilter] = useState<GridFilter>("ALL");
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
  const [syncDegraded, setSyncDegraded] = useState(false);
  const inFlightRef = useRef(false);

  const fetchMap = useCallback(async (silent = false) => {
    if (silent && inFlightRef.current) return;
    inFlightRef.current = true;
    if (!silent) setError(null);
    try {
      const data = await api.getWarehouseMap();
      setMapData(data);
      setError(null);
      setSyncDegraded(false);
    } catch (err) {
      if (silent) {
        setSyncDegraded(true);
      } else {
        setError(
          err instanceof ApiError
            ? err.message
            : "Failed to load warehouse map."
        );
      }
    } finally {
      inFlightRef.current = false;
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
    toast.success("Pallet loaded", { description: res.message });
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
      toast.success("Pallet unloaded", { description: res.message });
      await fetchMap(true);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : `Failed to unload location ${locationCode}.`;
      setBanner({
        type: "error",
        message: msg,
      });
      toast.error("Unload failed", { description: msg });
    } finally {
      setUnloadingCode(null);
    }
  };

  if (loading && !mapData) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-muted-foreground">
          Loading warehouse floor map...
        </CardContent>
      </Card>
    );
  }

  if (error && !mapData) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (!mapData) return null;

  return (
    <div className="space-y-5">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Warehouse Floor Map
          </h1>
          <p className="text-sm text-muted-foreground">
            5×5 automated grid ·{" "}
            <span
              data-testid="map-summary-counts"
              className="font-medium text-foreground tabular-nums"
            >
              {mapData.occupied_count} occupied / {mapData.free_count} free
            </span>{" "}
            (24 storage slots + A1 transfer dock)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void fetchMap(false)}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </Button>

          {canOperate && (
            <Button
              type="button"
              size="sm"
              onClick={() => openLoadModal()}
              data-testid="open-load-button"
            >
              <PackagePlus className="h-4 w-4" />
              <span>Load Pallet</span>
            </Button>
          )}
        </div>
      </div>

      {/* Operation Banner */}
      {banner && (
        <Alert
          variant={banner.type === "success" ? "success" : "destructive"}
          data-testid="operation-banner"
          className="items-center justify-between"
        >
          <div className="flex items-center gap-2.5">
            {banner.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            <AlertDescription>{banner.message}</AlertDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setBanner(null)}
            className="h-7 px-2 text-xs"
          >
            Dismiss
          </Button>
        </Alert>
      )}

      {/* Legend & Spotlight Filters */}
      <Card>
        <CardContent className="p-3.5 sm:px-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div
            aria-label="Warehouse map legend"
            className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3"
          >
            <span className="font-semibold text-muted-foreground uppercase tracking-wider text-[11px] shrink-0">
              Legend
            </span>
            <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2.5">
              <Badge
                variant="info"
                className="w-full sm:w-auto justify-center gap-1 py-1 px-2 text-[11px] sm:text-xs"
              >
                <ArrowLeftRight className="h-3 w-3 shrink-0" />
                <span className="truncate">A1 Transfer</span>
              </Badge>
              <Badge
                variant="success"
                className="w-full sm:w-auto justify-center gap-1 py-1 px-2 text-[11px] sm:text-xs"
              >
                <CheckCircle2 className="h-3 w-3 shrink-0" />
                <span className="truncate">Free</span>
              </Badge>
              <Badge
                variant="danger"
                className="w-full sm:w-auto justify-center gap-1 py-1 px-2 text-[11px] sm:text-xs"
              >
                <Package className="h-3 w-3 shrink-0" />
                <span className="truncate">Occupied</span>
              </Badge>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 w-full lg:w-auto">
            <div className="grid grid-cols-3 sm:inline-flex w-full sm:w-auto rounded-md border bg-muted/40 p-0.5">
              {(["ALL", "FREE", "OCCUPIED"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFilter(item)}
                  className={cn(
                    "rounded-sm px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer text-center",
                    filter === item
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {item === "ALL"
                    ? "All (25)"
                    : item === "FREE"
                    ? `Free (${mapData.free_count})`
                    : `Occupied (${mapData.occupied_count})`}
                </button>
              ))}
            </div>
            <span className="hidden xl:inline-flex items-center gap-1.5 text-xs text-muted-foreground pl-2">
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  syncDegraded
                    ? "bg-amber-500"
                    : "bg-emerald-500 animate-pulse"
                )}
              />
              {syncDegraded
                ? "Reconnecting..."
                : `Live · ${new Date(mapData.updated_at).toLocaleTimeString()}`}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Main Grid + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <Card className="lg:col-span-2 overflow-hidden">
          <CardHeader className="pb-2 flex-col sm:flex-row sm:items-center sm:justify-between gap-1 space-y-0">
            <div>
              <CardTitle className="text-base">Floor Matrix (A–E × 1–5)</CardTitle>
              <CardDescription>
                Select any location to inspect stock or execute shuttle transfers
              </CardDescription>
            </div>
            <span className="text-[11px] text-muted-foreground tabular-nums xl:hidden shrink-0">
              Updated {new Date(mapData.updated_at).toLocaleTimeString()}
            </span>
          </CardHeader>

          <CardContent className="p-2.5 sm:p-5 pt-2">
            <div className="w-full">
              {/* Column Headers */}
              <div className="grid grid-cols-[18px_repeat(5,minmax(0,1fr))] sm:grid-cols-[24px_repeat(5,minmax(0,1fr))] gap-1 sm:gap-2.5 mb-1.5 sm:mb-2">
                <div />
                {mapData.columns.map((col) => (
                  <div
                    key={col}
                    className="text-center text-[11px] sm:text-xs font-semibold text-muted-foreground uppercase tracking-wider"
                  >
                    {col}
                  </div>
                ))}
              </div>

              {/* Rows 1-5 */}
              <div className="space-y-1 sm:space-y-2.5">
                {mapData.rows.map((row) => (
                  <div
                    key={row}
                    className="grid grid-cols-[18px_repeat(5,minmax(0,1fr))] sm:grid-cols-[24px_repeat(5,minmax(0,1fr))] gap-1 sm:gap-2.5 items-stretch"
                  >
                    <div className="flex items-center justify-center text-[11px] sm:text-xs font-semibold text-muted-foreground">
                      {row}
                    </div>

                    {mapData.columns.map((col) => {
                      const code = `${col}${row}`;
                      const cell = locationByCode.get(code);
                      if (!cell) return <div key={code} />;

                      const isSelected = selectedLocation?.code === cell.code;
                      const dimmed =
                        filter !== "ALL" && cell.state !== filter;

                      let cardStyle =
                        "border-emerald-200 bg-emerald-50/70 text-emerald-950 hover:bg-emerald-100/80 hover:border-emerald-300";
                      let badgeText = "FREE";
                      let Icon = CheckCircle2;

                      if (cell.state === "TRANSFER") {
                        cardStyle =
                          "border-2 border-dashed border-sky-400 bg-sky-50/80 text-sky-950 hover:bg-sky-100/80";
                        badgeText = "TRANSFER";
                        Icon = ArrowLeftRight;
                      } else if (cell.state === "OCCUPIED") {
                        cardStyle =
                          "border-rose-200 bg-rose-50/80 text-rose-950 hover:bg-rose-100/80 hover:border-rose-300";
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
                            cell.pallet
                              ? `, pallet ${cell.pallet.pallet_number}`
                              : ""
                          }`}
                          onClick={() => setSelectedCode(cell.code)}
                          className={cn(
                            "relative flex flex-col justify-between rounded-lg sm:rounded-xl border p-1.5 sm:p-3 text-left transition-all min-h-[64px] sm:min-h-[92px] min-w-0 cursor-pointer",
                            cardStyle,
                            dimmed && "opacity-40",
                            isSelected &&
                              "ring-2 ring-primary ring-offset-1 sm:ring-offset-2 shadow-sm"
                          )}
                        >
                          <div className="flex items-center justify-between gap-0.5 sm:gap-1 w-full min-w-0">
                            <span className="text-[11px] sm:text-sm font-bold tracking-tight">
                              {cell.code}
                            </span>
                            <Icon className="h-3 w-3 sm:h-4 sm:w-4 shrink-0 opacity-80" />
                          </div>

                          <div className="mt-1 space-y-0.5 min-w-0">
                            <div className="text-[8px] sm:text-[10px] font-bold tracking-tight sm:tracking-wider uppercase truncate">
                              {badgeText}
                            </div>
                            {cell.pallet ? (
                              <div className="truncate font-mono text-[9px] sm:text-[11px] font-medium opacity-90">
                                {cell.pallet.pallet_number}
                              </div>
                            ) : cell.state === "TRANSFER" ? (
                              <div className="truncate text-[9px] sm:text-[11px] opacity-75">
                                In / Out
                              </div>
                            ) : (
                              <div className="truncate text-[9px] sm:text-[11px] opacity-70">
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
          </CardContent>
        </Card>

        {/* Inspector Panel */}
        <aside
          aria-label="Selected location details"
          data-testid="location-inspector"
        >
          <Card>
            {selectedLocation ? (
              <>
                <CardHeader className="flex-row items-start justify-between space-y-0 pb-3">
                  <div>
                    <CardDescription className="text-xs uppercase tracking-wider">
                      Selected Location
                    </CardDescription>
                    <CardTitle className="text-2xl font-bold mt-0.5">
                      {selectedLocation.code}
                    </CardTitle>
                  </div>
                  <Badge
                    variant={
                      selectedLocation.state === "TRANSFER"
                        ? "info"
                        : selectedLocation.state === "OCCUPIED"
                        ? "danger"
                        : "success"
                    }
                    className="uppercase font-semibold"
                  >
                    {selectedLocation.state}
                  </Badge>
                </CardHeader>

                <Separator />

                <CardContent className="pt-4">
                  {selectedLocation.state === "TRANSFER" && (
                    <div className="space-y-3 text-sm text-muted-foreground">
                      <p>
                        <strong className="text-foreground">A1</strong> is the
                        transient transfer point where pallets enter for loading
                        and exit upon unloading.
                      </p>
                      <p className="text-xs">
                        Pallets do not remain stored at A1. Use Load to transfer
                        a pallet from A1 into any free storage slot.
                      </p>
                      {canOperate && (
                        <Button
                          type="button"
                          onClick={() => openLoadModal()}
                          className="w-full mt-2"
                        >
                          <PackagePlus className="h-4 w-4" />
                          <span>Load Pallet from A1</span>
                        </Button>
                      )}
                    </div>
                  )}

                  {selectedLocation.state === "FREE" && (
                    <div className="space-y-4 text-sm text-muted-foreground">
                      <p>
                        Storage slot{" "}
                        <strong className="text-foreground">
                          {selectedLocation.code}
                        </strong>{" "}
                        is currently free and ready to store one pallet.
                      </p>
                      {canOperate && (
                        <Button
                          type="button"
                          data-testid="load-selected-slot-btn"
                          onClick={() => openLoadModal(selectedLocation.code)}
                          className="w-full bg-emerald-700 hover:bg-emerald-800 text-white"
                        >
                          <PackagePlus className="h-4 w-4" />
                          <span>Load into {selectedLocation.code}</span>
                        </Button>
                      )}
                    </div>
                  )}

                  {selectedLocation.state === "OCCUPIED" &&
                    selectedLocation.pallet && (
                      <div className="space-y-4">
                        <dl className="divide-y text-sm">
                          <div className="py-2 flex justify-between gap-3">
                            <dt className="text-muted-foreground">
                              Pallet Number
                            </dt>
                            <dd
                              className="font-mono font-semibold text-foreground"
                              data-testid="inspector-pallet-number"
                            >
                              {selectedLocation.pallet.pallet_number}
                            </dd>
                          </div>
                          <div className="py-2 flex justify-between gap-3">
                            <dt className="text-muted-foreground">Barcode</dt>
                            <dd
                              className="font-mono text-foreground"
                              data-testid="inspector-barcode"
                            >
                              {selectedLocation.pallet.barcode}
                            </dd>
                          </div>
                          <div className="py-2 flex justify-between gap-3">
                            <dt className="text-muted-foreground">
                              Item / Product
                            </dt>
                            <dd
                              className="font-medium text-foreground text-right"
                              data-testid="inspector-item-name"
                            >
                              {selectedLocation.pallet.item_name}
                            </dd>
                          </div>
                          <div className="py-2 flex justify-between gap-3">
                            <dt className="text-muted-foreground">Quantity</dt>
                            <dd
                              className="font-semibold tabular-nums text-foreground"
                              data-testid="inspector-quantity"
                            >
                              {selectedLocation.pallet.quantity}
                            </dd>
                          </div>
                          <div className="py-2 flex justify-between gap-3">
                            <dt className="text-muted-foreground">Loaded By</dt>
                            <dd className="text-foreground">
                              {selectedLocation.pallet.loaded_by_username || "—"}
                            </dd>
                          </div>
                          <div className="py-2 flex justify-between gap-3">
                            <dt className="text-muted-foreground">Loaded At</dt>
                            <dd className="text-right text-xs text-muted-foreground tabular-nums">
                              {new Date(
                                selectedLocation.pallet.loaded_at
                              ).toLocaleString()}
                            </dd>
                          </div>
                        </dl>

                        {canOperate && (
                          <Button
                            type="button"
                            variant="destructive"
                            data-testid="unload-button"
                            disabled={unloadingCode === selectedLocation.code}
                            onClick={() =>
                              void handleUnload(selectedLocation.code)
                            }
                            className="w-full"
                          >
                            <PackageMinus className="h-4 w-4" />
                            <span>
                              {unloadingCode === selectedLocation.code
                                ? "Unloading to A1..."
                                : `Unload ${selectedLocation.code} to A1`}
                            </span>
                          </Button>
                        )}
                      </div>
                    )}
                </CardContent>
              </>
            ) : (
              <CardContent className="p-6 text-sm text-muted-foreground">
                Select a location on the warehouse grid to inspect details.
              </CardContent>
            )}
          </Card>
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
