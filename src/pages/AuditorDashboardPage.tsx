import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  History,
  PackageCheck,
  RefreshCw,
  Search,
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
          onClick={() => void loadDashboard()}
          className="self-start"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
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
                    "group flex flex-col items-center rounded-xl p-1.5 sm:p-2 transition-all cursor-pointer",
                    isSelected
                      ? "bg-muted ring-1 ring-border shadow-xs"
                      : "hover:bg-muted/50"
                  )}
                >
                  <div className="text-[10px] sm:text-xs font-semibold tabular-nums mb-1.5">
                    {day.occupied_count}/{day.free_count}
                  </div>
                  <div className="w-full max-w-[44px] h-40 rounded-lg overflow-hidden border bg-background flex flex-col">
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
                  <div className="mt-2 text-[10px] sm:text-xs font-medium text-muted-foreground">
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
        <TabsList>
          <TabsTrigger value="inventory">
            <PackageCheck className="h-4 w-4" />
            <span>Current Inventory ({data.active_pallets.length})</span>
          </TabsTrigger>
          <TabsTrigger value="movements">
            <History className="h-4 w-4" />
            <span>Recent Transfers ({data.recent_movements.length})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="inventory">
          <Card>
            <CardHeader className="flex-col sm:flex-row sm:items-center sm:justify-between gap-3 space-y-0">
              <div>
                <CardTitle className="text-base">
                  Active Pallet Inventory
                </CardTitle>
                <CardDescription>
                  Search stored pallets by slot, pallet number, barcode, or item
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter pallet, barcode, slot..."
                  className="pl-9"
                />
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Slot</TableHead>
                    <TableHead>Pallet #</TableHead>
                    <TableHead>Item / Product</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead>Barcode</TableHead>
                    <TableHead>Loaded By</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPallets.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="py-8 text-center text-muted-foreground"
                      >
                        No matching pallets in storage.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredPallets.map((pallet) => (
                      <TableRow key={pallet.id}>
                        <TableCell>
                          <Badge variant="outline" className="font-bold">
                            {pallet.location_code}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono font-medium">
                          {pallet.pallet_number}
                        </TableCell>
                        <TableCell>{pallet.item_name}</TableCell>
                        <TableCell className="font-semibold tabular-nums">
                          {pallet.quantity}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {pallet.barcode}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {pallet.loaded_by_username || "—"}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="movements">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Recent Shuttle Transfer Activity
              </CardTitle>
              <CardDescription>
                Latest Load (A1 → slot) and Unload (slot → A1) operations
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Action</TableHead>
                    <TableHead>Pallet #</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead>Route</TableHead>
                    <TableHead>Operator</TableHead>
                    <TableHead>Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recent_movements.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="py-8 text-center text-muted-foreground"
                      >
                        No movements recorded yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.recent_movements.map((mov) => (
                      <TableRow key={mov.id}>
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
                        <TableCell className="font-mono font-medium">
                          {mov.pallet_number}
                        </TableCell>
                        <TableCell>{mov.item_name}</TableCell>
                        <TableCell className="font-mono text-xs">
                          {mov.from_location} → {mov.to_location}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {mov.performed_by_username || "—"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground tabular-nums">
                          {new Date(mov.timestamp).toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};
