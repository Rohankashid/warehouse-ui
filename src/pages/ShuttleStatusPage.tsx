import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  BatteryCharging,
  Bot,
  Clock,
  RefreshCw,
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
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { api, ApiError } from "@/api/client";
import type { ShuttleStatus } from "@/types";

const SHUTTLE_VARIANT: Record<
  string,
  "success" | "info" | "warning" | "danger" | "secondary"
> = {
  IDLE: "success",
  ACTIVE: "info",
  MAINTENANCE: "warning",
  OFFLINE: "danger",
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
      <Card>
        <CardContent className="p-8 text-center text-sm text-muted-foreground">
          Loading shuttle telemetry...
        </CardContent>
      </Card>
    );
  }

  if (error || !shuttle) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
        <AlertDescription>
          {error ?? "Shuttle record not found."}
        </AlertDescription>
      </Alert>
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
          <h1 className="text-2xl font-bold tracking-tight">Shuttle Status</h1>
          <p className="text-sm text-muted-foreground">
            Database-backed telemetry for the transfer shuttle operating between
            A1 and storage locations.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void fetchShuttle()}
          className="self-start"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </Button>
      </div>

      <Card className="max-w-2xl">
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <CardDescription className="text-xs uppercase tracking-wider">
                Shuttle Identifier
              </CardDescription>
              <CardTitle
                className="text-xl font-bold tracking-tight"
                data-testid="shuttle-identifier"
              >
                {shuttle.identifier}
              </CardTitle>
            </div>
          </div>

          <Badge
            variant={SHUTTLE_VARIANT[shuttle.status] ?? "secondary"}
            data-testid="shuttle-status-badge"
            className="px-3 py-1 text-xs font-semibold"
          >
            {shuttle.status}
          </Badge>
        </CardHeader>

        <Separator />

        <CardContent className="pt-5 space-y-5">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-sm font-medium">
                <BatteryCharging className="h-4 w-4 text-muted-foreground" />
                <span>Battery Level</span>
              </span>
              <span
                className="text-lg font-bold tabular-nums"
                data-testid="shuttle-battery"
              >
                {shuttle.battery_pct}%
              </span>
            </div>
            <Progress
              value={Math.min(100, Math.max(0, shuttle.battery_pct))}
              indicatorClassName={batteryColor}
              className="h-3"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="rounded-lg border bg-muted/30 p-3 text-sm">
              <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>Operating Corridor</span>
              </div>
              <div className="mt-1 font-medium">
                A1 Transfer Dock ↔ 24 Storage Slots
              </div>
            </div>

            <div className="rounded-lg border bg-muted/30 p-3 text-sm">
              <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                <span>Last Telemetry Update</span>
              </div>
              <div className="mt-1 font-medium tabular-nums">
                {new Date(shuttle.updated_at).toLocaleString()}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
