import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  History,
  PackageCheck,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, ApiError } from "@/api/client";
import { cn } from "@/lib/utils";
import type { AuditorDashboardResponse } from "@/types";

const PAGE_SIZE = 10;

export const AuditorDashboardPage: React.FC = () => {
  const [data, setData] = useState<AuditorDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  // Inventory search & pagination
  const [inventoryQuery, setInventoryQuery] = useState("");
  const [inventoryPage, setInventoryPage] = useState(1);

  // Movements search, filter & pagination
  const [movementQuery, setMovementQuery] = useState("");
  const [movementActionFilter, setMovementActionFilter] = useState<
    "ALL" | "LOAD" | "UNLOAD"
  >("ALL");
  const [movementPage, setMovementPage] = useState(1);

  const loadDashboard = async (isManualRefresh = false) => {
    setError(null);
    if (isManualRefresh) setRefreshing(true);
    try {
      const res = await api.getAuditorDashboard();
      setData(res);
      if (res.history.length > 0) {
        setSelectedDay(
          (prev) => prev ?? res.history[res.history.length - 1].date
        );
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to load auditor dashboard."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  const filteredPallets = useMemo(() => {
    if (!data) return [];
    const q = inventoryQuery.trim().toLowerCase();
    if (!q) return data.active_pallets;
    return data.active_pallets.filter(
      (p) =>
        p.pallet_number.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.item_name.toLowerCase().includes(q) ||
        (p.location_code ?? "").toLowerCase().includes(q) ||
        (p.loaded_by_username ?? "").toLowerCase().includes(q) ||
        String(p.quantity).includes(q)
    );
  }, [data, inventoryQuery]);

  const inventoryTotalPages = Math.max(
    1,
    Math.ceil(filteredPallets.length / PAGE_SIZE)
  );
  const safeInventoryPage = Math.min(inventoryPage, inventoryTotalPages);
  const pagedPallets = useMemo(() => {
    const start = (safeInventoryPage - 1) * PAGE_SIZE;
    return filteredPallets.slice(start, start + PAGE_SIZE);
  }, [filteredPallets, safeInventoryPage]);

  const filteredMovements = useMemo(() => {
    if (!data) return [];
    const q = movementQuery.trim().toLowerCase();
    return data.recent_movements.filter((m) => {
      if (movementActionFilter !== "ALL" && m.action !== movementActionFilter) {
        return false;
      }
      if (!q) return true;
      const route = `${m.from_location} -> ${m.to_location}`.toLowerCase();
      return (
        m.action.toLowerCase().includes(q) ||
        m.pallet_number.toLowerCase().includes(q) ||
        m.item_name.toLowerCase().includes(q) ||
        m.barcode.toLowerCase().includes(q) ||
        m.from_location.toLowerCase().includes(q) ||
        m.to_location.toLowerCase().includes(q) ||
        route.includes(q) ||
        (m.performed_by_username ?? "").toLowerCase().includes(q)
      );
    });
  }, [data, movementQuery, movementActionFilter]);

  const movementTotalPages = Math.max(
    1,
    Math.ceil(filteredMovements.length / PAGE_SIZE)
  );
  const safeMovementPage = Math.min(movementPage, movementTotalPages);
  const pagedMovements = useMemo(() => {
    const start = (safeMovementPage - 1) * PAGE_SIZE;
    return filteredMovements.slice(start, start + PAGE_SIZE);
  }, [filteredMovements, safeMovementPage]);

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-muted-foreground">
          Loading auditor analytics...
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
        <AlertDescription>{error ?? "Unable to load dashboard."}</AlertDescription>
      </Alert>
    );
  }

  const activeDay =
    data.history.find((d) => d.date === selectedDay) ??
    data.history[data.history.length - 1];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Auditor Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Read-only occupancy analytics, 7-day capacity trend, and pallet
            audit logs.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={refreshing}
          onClick={() => void loadDashboard(true)}
          className="self-start"
        >
          <RefreshCw
            className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
          />
          <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-semibold uppercase tracking-wider">
              Occupied Storage
            </CardDescription>
            <CardTitle
              className="text-3xl font-bold text-rose-700 tabular-nums"
              data-testid="auditor-occupied-count"
            >
              {data.summary.occupied_count}
              <span className="text-base font-normal text-muted-foreground">
                {" "}
                / {data.summary.capacity}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Active pallets currently stored on the floor
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-semibold uppercase tracking-wider">
              Free Capacity
            </CardDescription>
            <CardTitle
              className="text-3xl font-bold text-emerald-700 tabular-nums"
              data-testid="auditor-free-count"
            >
              {data.summary.free_count}
              <span className="text-base font-normal text-muted-foreground">
                {" "}
                / {data.summary.capacity}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Available slots ready for shuttle loading
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-semibold uppercase tracking-wider">
              Space Utilization
            </CardDescription>
            <CardTitle className="text-3xl font-bold tabular-nums">
              {data.summary.utilization_pct}%
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Progress value={data.summary.utilization_pct} className="h-2" />
            <p className="text-xs text-muted-foreground">
              Excludes transfer dock {data.summary.transfer_point}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 7-Day Occupancy & Free Capacity Chart */}
      <Card
        aria-label="7-day occupancy chart"
        data-testid="auditor-7day-chart"
      >
        <CardHeader className="flex-col sm:flex-row sm:items-center sm:justify-between gap-2 space-y-0">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-lg">
              <BarChart3 className="h-5 w-5 text-muted-foreground" />
              <span>7-Day Occupancy &amp; Free Capacity</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {data.history_definition}
            </CardDescription>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Badge variant="danger" className="gap-1.5">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              Occupied
            </Badge>
            <Badge variant="success" className="gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Free
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 pt-2">
          <div className="grid grid-cols-7 gap-1.5 sm:gap-4 pt-2 items-end">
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
                  className={cn(
                    "group flex flex-col items-center rounded-xl p-1 sm:p-2 transition-all cursor-pointer min-w-0",
                    isSelected
                      ? "bg-muted ring-1 ring-border shadow-xs"
                      : "hover:bg-muted/50"
                  )}
                >
                  <div className="text-[9px] sm:text-xs font-semibold tabular-nums mb-1.5 whitespace-nowrap">
                    {day.occupied_count}/{day.free_count}
                  </div>
                  <div className="w-full max-w-[44px] h-32 sm:h-40 rounded-lg overflow-hidden border bg-background flex flex-col">
                    <div
                      className="w-full bg-emerald-400/90 transition-all"
                      style={{ height: `${freePct}%` }}
                      title={`${day.label}: ${day.free_count} free`}
                    />
                    <div
                      className="w-full bg-rose-500 transition-all"
                      style={{ height: `${occPct}%` }}
                      title={`${day.label}: ${day.occupied_count} occupied`}
                    />
                  </div>
                  <div className="mt-2 text-[9px] sm:text-xs font-medium text-muted-foreground whitespace-nowrap">
                    {day.label}
                  </div>
                  {day.is_today && (
                    <Badge variant="default" className="mt-1 px-1.5 py-0 text-[9px]">
                      Today
                    </Badge>
                  )}
                </button>
              );
            })}
          </div>

          {activeDay && (
            <div className="rounded-lg border bg-muted/40 px-4 py-2.5 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>{activeDay.date}</strong>
                {activeDay.is_today
                  ? " · Live current state"
                  : " · End-of-day snapshot"}
              </span>
              <div className="flex items-center gap-3 tabular-nums">
                <span>
                  Occupied:{" "}
                  <strong className="text-rose-700">
                    {activeDay.occupied_count}
                  </strong>
                </span>
                <span>
                  Free:{" "}
                  <strong className="text-emerald-700">
                    {activeDay.free_count}
                  </strong>
                </span>
                <span className="text-muted-foreground">
                  Capacity: {activeDay.capacity}
                </span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Inspection Tabs: Active Inventory & Transfer Log */}
      <Tabs defaultValue="inventory">
        <TabsList className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex">
          <TabsTrigger value="inventory" className="text-xs sm:text-sm">
            <PackageCheck className="h-4 w-4 shrink-0" />
            <span className="truncate">Inventory ({data.active_pallets.length})</span>
          </TabsTrigger>
          <TabsTrigger value="movements" className="text-xs sm:text-sm">
            <History className="h-4 w-4 shrink-0" />
            <span className="truncate">Recent Transfers ({data.recent_movements.length})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="inventory">
          <Card>
            <CardHeader className="flex-col sm:flex-row sm:items-center sm:justify-between gap-3 space-y-0">
              <div className="min-w-0">
                <CardTitle className="text-base">
                  Active Pallet Inventory
                </CardTitle>
                <CardDescription>
                  Search by slot, pallet #, item, barcode, or operator
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-72 shrink-0">
                <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  type="text"
                  aria-label="Search inventory"
                  data-testid="inventory-search-input"
                  maxLength={100}
                  value={inventoryQuery}
                  onChange={(e) => {
                    setInventoryQuery(e.target.value);
                    setInventoryPage(1);
                  }}
                  placeholder="Search pallet, item, slot, operator..."
                  className="pl-9 pr-8"
                />
                {inventoryQuery && (
                  <button
                    type="button"
                    aria-label="Clear inventory search"
                    onClick={() => {
                      setInventoryQuery("");
                      setInventoryPage(1);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <Table
                className="min-w-[680px] table-fixed"
                containerClassName="h-[380px] overflow-y-auto [scrollbar-gutter:stable] rounded-md border"
              >
                <TableHeader className="sticky top-0 z-10 bg-card shadow-[0_1px_0_0_var(--border)]">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-[84px]">Slot</TableHead>
                    <TableHead className="w-[140px]">Pallet #</TableHead>
                    <TableHead className="w-[220px]">Item / Product</TableHead>
                    <TableHead className="w-[72px]">Qty</TableHead>
                    <TableHead className="w-[150px]">Barcode</TableHead>
                    <TableHead className="w-[140px]">Loaded By</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedPallets.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={6}
                        className="h-[320px] text-center text-muted-foreground"
                      >
                        No matching pallets in storage.
                      </TableCell>
                    </TableRow>
                  ) : (
                    pagedPallets.map((pallet) => (
                      <TableRow key={pallet.id} data-testid="inventory-row">
                        <TableCell>
                          <Badge variant="outline" className="font-bold">
                            {pallet.location_code}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono font-medium truncate">
                          {pallet.pallet_number}
                        </TableCell>
                        <TableCell className="truncate" title={pallet.item_name}>
                          {pallet.item_name}
                        </TableCell>
                        <TableCell className="font-semibold tabular-nums">
                          {pallet.quantity}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground truncate">
                          {pallet.barcode}
                        </TableCell>
                        <TableCell className="text-muted-foreground truncate">
                          {pallet.loaded_by_username || "—"}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span data-testid="inventory-pagination-summary">
                  Showing{" "}
                  <strong className="text-foreground">
                    {filteredPallets.length === 0
                      ? 0
                      : (safeInventoryPage - 1) * PAGE_SIZE + 1}
                    –
                    {Math.min(
                      safeInventoryPage * PAGE_SIZE,
                      filteredPallets.length
                    )}
                  </strong>{" "}
                  of{" "}
                  <strong className="text-foreground">
                    {filteredPallets.length}
                  </strong>
                  {inventoryQuery
                    ? ` (filtered from ${data.active_pallets.length})`
                    : ""}
                </span>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safeInventoryPage <= 1}
                    onClick={() =>
                      setInventoryPage((p) => Math.max(1, p - 1))
                    }
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Prev</span>
                  </Button>
                  <span className="px-2 tabular-nums">
                    Page {safeInventoryPage} / {inventoryTotalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safeInventoryPage >= inventoryTotalPages}
                    onClick={() =>
                      setInventoryPage((p) =>
                        Math.min(inventoryTotalPages, p + 1)
                      )
                    }
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="movements">
          <Card>
            <CardHeader className="flex-col lg:flex-row lg:items-center lg:justify-between gap-3 space-y-0">
              <div className="min-w-0">
                <CardTitle className="text-base">
                  Recent Shuttle Transfer Activity
                </CardTitle>
                <CardDescription>
                  Load (A1 → slot) and Unload (slot → A1) history
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="inline-flex rounded-md border bg-muted/40 p-0.5">
                  {(["ALL", "LOAD", "UNLOAD"] as const).map((act) => (
                    <button
                      key={act}
                      type="button"
                      onClick={() => {
                        setMovementActionFilter(act);
                        setMovementPage(1);
                      }}
                      className={cn(
                        "rounded-sm px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                        movementActionFilter === act
                          ? "bg-background text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {act}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    type="text"
                    aria-label="Search transfers"
                    data-testid="transfers-search-input"
                    maxLength={100}
                    value={movementQuery}
                    onChange={(e) => {
                      setMovementQuery(e.target.value);
                      setMovementPage(1);
                    }}
                    placeholder="Search pallet, route, user..."
                    className="pl-9 pr-8"
                  />
                  {movementQuery && (
                    <button
                      type="button"
                      aria-label="Clear transfers search"
                      onClick={() => {
                        setMovementQuery("");
                        setMovementPage(1);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <Table
                className="min-w-[720px] table-fixed"
                containerClassName="h-[380px] overflow-y-auto [scrollbar-gutter:stable] rounded-md border"
              >
                <TableHeader className="sticky top-0 z-10 bg-card shadow-[0_1px_0_0_var(--border)]">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-[100px]">Action</TableHead>
                    <TableHead className="w-[140px]">Pallet #</TableHead>
                    <TableHead className="w-[210px]">Item</TableHead>
                    <TableHead className="w-[100px]">Route</TableHead>
                    <TableHead className="w-[130px]">Operator</TableHead>
                    <TableHead className="w-[170px]">Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedMovements.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={6}
                        className="h-[320px] text-center text-muted-foreground"
                      >
                        No matching transfer movements found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    pagedMovements.map((mov) => (
                      <TableRow key={mov.id} data-testid="movement-row">
                        <TableCell>
                          <Badge
                            variant={
                              mov.action === "LOAD" ? "success" : "danger"
                            }
                            className="gap-1"
                          >
                            {mov.action === "LOAD" ? (
                              <ArrowUpRight className="h-3 w-3" />
                            ) : (
                              <ArrowDownLeft className="h-3 w-3" />
                            )}
                            {mov.action}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono font-medium truncate">
                          {mov.pallet_number}
                        </TableCell>
                        <TableCell className="truncate" title={mov.item_name}>
                          {mov.item_name}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {mov.from_location} → {mov.to_location}
                        </TableCell>
                        <TableCell className="text-muted-foreground truncate">
                          {mov.performed_by_username || "—"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground tabular-nums truncate">
                          {new Date(mov.timestamp).toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  Showing{" "}
                  <strong className="text-foreground">
                    {filteredMovements.length === 0
                      ? 0
                      : (safeMovementPage - 1) * PAGE_SIZE + 1}
                    –
                    {Math.min(
                      safeMovementPage * PAGE_SIZE,
                      filteredMovements.length
                    )}
                  </strong>{" "}
                  of{" "}
                  <strong className="text-foreground">
                    {filteredMovements.length}
                  </strong>
                  {movementQuery || movementActionFilter !== "ALL"
                    ? ` (filtered from ${data.recent_movements.length})`
                    : ""}
                </span>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safeMovementPage <= 1}
                    onClick={() =>
                      setMovementPage((p) => Math.max(1, p - 1))
                    }
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Prev</span>
                  </Button>
                  <span className="px-2 tabular-nums">
                    Page {safeMovementPage} / {movementTotalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safeMovementPage >= movementTotalPages}
                    onClick={() =>
                      setMovementPage((p) =>
                        Math.min(movementTotalPages, p + 1)
                      )
                    }
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};
