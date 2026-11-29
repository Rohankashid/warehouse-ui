import React, { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { AlertCircle, Lock, Warehouse } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { ApiError } from "@/api/client";
import { useAuth } from "@/context/AuthContext";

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
    <div className="min-h-screen flex items-center justify-center bg-muted/40 px-4 py-12">
      <Card className="w-full max-w-md shadow-sm">
        <CardHeader className="items-center text-center space-y-2 pb-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs mb-1">
            <Warehouse className="h-6 w-6" />
          </div>
          <CardTitle asChild className="text-2xl">
            <h1>GridFlow WMS</h1>
          </CardTitle>
          <CardDescription>
            Sign in to access the 5×5 warehouse floor &amp; shuttle operations
          </CardDescription>
        </CardHeader>

        <CardContent>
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
                maxLength={150}
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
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
              />
            </div>

            <Button type="submit" disabled={submitting} className="w-full">
              <Lock className="h-4 w-4" />
              <span>{submitting ? "Signing in..." : "Sign in"}</span>
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};
