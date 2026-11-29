import React, { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Bot,
  Grid2x2,
  LogOut,
  Menu,
  Users,
  Warehouse,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

const ROLE_VARIANT: Record<string, "info" | "warning" | "success" | "secondary"> = {
  ADMIN: "info",
  AUDITOR: "warning",
  TECHNICIAN: "success",
};

export const Layout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  if (!user) return null;

  const canViewAuditor = user.role === "ADMIN" || user.role === "AUDITOR";
  const canManageUsers = user.role === "ADMIN";

  const navItems = [
    { to: "/map", label: "Warehouse Map", icon: Grid2x2, visible: true },
    { to: "/shuttle", label: "Shuttle Status", icon: Bot, visible: true },
    {
      to: "/auditor",
      label: "Auditor Dashboard",
      icon: BarChart3,
      visible: canViewAuditor,
    },
    {
      to: "/users",
      label: "User Management",
      icon: Users,
      visible: canManageUsers,
    },
  ].filter((item) => item.visible);

  const confirmLogout = () => {
    const signedOutUser = user.username;
    setLogoutDialogOpen(false);
    setMobileMenuOpen(false);
    logout();
    toast.info("Signed out", {
      description: `Session ended for ${signedOutUser}.`,
    });
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-15 items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
                  <Warehouse className="h-4 w-4" />
                </div>
                <div className="leading-tight">
                  <div className="text-sm font-semibold tracking-tight">
                    GridFlow WMS
                  </div>
                  <div className="text-[11px] text-muted-foreground hidden sm:block">
                    5×5 Automated Storage
                  </div>
                </div>
              </div>

              <Separator orientation="vertical" className="hidden md:block h-6" />

              <nav className="hidden md:flex items-center gap-1" aria-label="Primary">
                {navItems.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) =>
                      cn(
                        "inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                        isActive
                          ? "bg-primary text-primary-foreground shadow-xs"
                          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                      )
                    }
                  >
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                  </NavLink>
                ))}
              </nav>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="hidden sm:flex items-center gap-2 rounded-lg border bg-muted/40 px-2.5 py-1">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold uppercase text-primary">
                  {user.username.slice(0, 2)}
                </div>
                <span
                  className="text-sm font-medium"
                  data-testid="current-username"
                >
                  {user.username}
                </span>
                <Badge
                  variant={ROLE_VARIANT[user.role] ?? "secondary"}
                  data-testid="current-role"
                >
                  {user.role}
                </Badge>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLogoutDialogOpen(true)}
                data-testid="logout-trigger-button"
                className="hidden md:inline-flex"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Toggle navigation menu"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="md:hidden"
              >
                {mobileMenuOpen ? (
                  <X className="h-4 w-4" />
                ) : (
                  <Menu className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t bg-card px-4 py-3 space-y-2">
            <div className="flex items-center justify-between pb-2">
              <span className="text-sm font-medium">{user.username}</span>
              <Badge variant={ROLE_VARIANT[user.role] ?? "secondary"}>
                {user.role}
              </Badge>
            </div>
            <Separator />
            <div className="space-y-1 pt-1">
              {navItems.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    )
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setMobileMenuOpen(false);
                setLogoutDialogOpen(true);
              }}
              className="w-full justify-start"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </Button>
          </div>
        )}
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>

      <Dialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Sign out of GridFlow WMS?</DialogTitle>
            <DialogDescription>
              You are currently signed in as{" "}
              <strong className="text-foreground">{user.username}</strong> (
              {user.role}). Confirm to end your active session.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setLogoutDialogOpen(false)}
              data-testid="cancel-logout-button"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmLogout}
              data-testid="confirm-logout-button"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
