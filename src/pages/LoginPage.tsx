import React, { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bot,
  Grid2x2,
  Loader2,
  Lock,
  Warehouse,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { ApiError } from "@/api/client";
import { useAuth } from "@/context/AuthContext";

const PREVIEW_CELLS = [
  "T", "O", "O", "F", "O",
  "F", "F", "F", "O", "F",
  "F", "O", "F", "F", "O",
  "F", "F", "O", "F", "F",
  "F", "F", "F", "O", "F",
] as const;

export const LoginPage: React.FC = () => {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = "Sign In · GridFlow WMS";
  }, []);

  if (user) {
    return (
      <Navigate
        to={user.role === "AUDITOR" ? "/auditor" : "/map"}
        replace
      />
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      const msg = "Enter both username and password.";
      setError(msg);
      toast.error(msg);
      return;
    }
    setSubmitting(true);
    try {
      const profile = await login(username.trim(), password);
      toast.success(`Signed in as ${profile.username}`, {
        description: `Role: ${profile.role}`,
      });
      if (profile.role === "AUDITOR") {
        navigate("/auditor", { replace: true });
      } else {
        navigate("/map", { replace: true });
      }
    } catch (err) {
      const isAuthRejected = err instanceof ApiError && err.status === 401;
      const msg = isAuthRejected
        ? "Invalid username or password, or account disabled."
        : err instanceof ApiError
        ? err.message
        : "Service is temporarily unavailable. Please check your connection and try again.";
      setError(msg);
      toast.error(isAuthRejected ? "Authentication failed" : "Unable to sign in", {
        description: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-background text-foreground">
      {/* Left Architectural Brand Panel (Desktop) */}
      <aside className="hidden lg:flex flex-col justify-between bg-zinc-950 text-zinc-50 p-10 xl:p-14 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-950 shadow-xs">
            <Warehouse className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-semibold tracking-tight">
              GridFlow WMS
            </div>
            <div className="text-xs text-zinc-400">
              5×5 Warehouse Operations Console
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-8 my-auto py-12">
          <div className="space-y-3">
            <p className="text-xs font-medium uppercase tracking-widest text-emerald-400">
              Floor &amp; Shuttle Control
            </p>
            <p className="text-3xl font-semibold tracking-tight leading-snug text-zinc-50">
              Clear visibility from the A1 dock to every storage slot.
            </p>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Coordinate pallet loading, track shuttle readiness, and review
              7-day storage occupancy in one workspace.
            </p>
          </div>

          {/* Subtle 5x5 Floor Miniature */}
          <div
            aria-hidden="true"
            className="w-56 rounded-xl border border-zinc-800 bg-zinc-900/80 p-3 shadow-inner"
          >
            <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400 mb-2">
              <span>FLOOR A1–E5</span>
              <span className="text-emerald-400">24 SLOTS</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {PREVIEW_CELLS.map((cell, idx) => (
                <div
                  key={idx}
                  className={
                    cell === "T"
                      ? "h-6 rounded border border-dashed border-sky-400/70 bg-sky-500/20 flex items-center justify-center text-[9px] font-mono text-sky-300"
                      : cell === "O"
                      ? "h-6 rounded border border-rose-500/40 bg-rose-500/20"
                      : "h-6 rounded border border-emerald-500/40 bg-emerald-500/15"
                  }
                >
                  {cell === "T" ? "A1" : null}
                </div>
              ))}
            </div>
          </div>

          <ul className="space-y-3 text-sm text-zinc-300">
            <li className="flex items-center gap-3">
              <Grid2x2 className="h-4 w-4 text-zinc-400 shrink-0" />
              <span>Real-time floor map with instant A1 transfer updates</span>
            </li>
            <li className="flex items-center gap-3">
              <Bot className="h-4 w-4 text-zinc-400 shrink-0" />
              <span>Database-backed shuttle status and battery monitoring</span>
            </li>
            <li className="flex items-center gap-3">
              <BarChart3 className="h-4 w-4 text-zinc-400 shrink-0" />
              <span>Role-scoped Auditor analytics and user administration</span>
            </li>
          </ul>
        </div>

        <div className="relative z-10 text-xs text-zinc-500">
          Authorized warehouse personnel only
        </div>
      </aside>

      {/* Right Authentication Form Panel */}
      <main className="flex flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[380px] space-y-7">
          <div className="flex flex-col items-start space-y-3">
            <div className="flex lg:hidden h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
              <Warehouse className="h-5 w-5" />
            </div>

            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                GridFlow WMS
              </h1>
              <p className="text-sm text-muted-foreground">
                Sign in with your assigned account to access warehouse
                operations.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="login-username">Username</Label>
              <Input
                id="login-username"
                name="username"
                type="text"
                autoComplete="username"
                autoFocus
                maxLength={150}
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                className="h-10"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password">Password</Label>
              <PasswordInput
                id="login-password"
                name="password"
                autoComplete="current-password"
                maxLength={128}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="h-10"
              />
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full h-10 mt-2 font-medium"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  <span>Sign in</span>
                  <ArrowRight className="h-4 w-4 ml-0.5 opacity-70" />
                </>
              )}
            </Button>
          </form>

          <p className="text-xs text-muted-foreground border-t pt-4">
            Access permissions for Admin, Auditor, and Technician roles are
            managed by your system administrator.
          </p>
        </div>
      </main>
    </div>
  );
};
