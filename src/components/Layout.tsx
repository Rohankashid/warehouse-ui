import React, { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Bot,
  Grid2x2,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Users,
  Warehouse,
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

const ROLE_VARIANT: Record<string, "info" | "warning" | "success" | "secondary"> = {
  ADMIN: "info",
  AUDITOR: "warning",
  TECHNICIAN: "success",
};

const SIDEBAR_STORAGE_KEY = "wms_sidebar_collapsed";

export const Layout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });

  if (!user) return null;

  const canViewAuditor = user.role === "ADMIN" || user.role === "AUDITOR";
  const canManageUsers = user.role === "ADMIN";

  const navItems = [
    {
      to: "/map",
      label: "Warehouse Map",
      description: "Live 5x5 warehouse floor map for pallet inspection, loading, and unloading.",
      icon: Grid2x2,
      visible: true,
    },
    {
      to: "/shuttle",
      label: "Shuttle Status",
      description: "Operational status and battery level of the warehouse transfer shuttle.",
      icon: Bot,
      visible: true,
    },
    {
      to: "/auditor",
      label: "Auditor Dashboard",
      description: "Occupied and free storage counts, 7-day history chart, and transfer logs.",
      icon: BarChart3,
      visible: canViewAuditor,
    },
    {
      to: "/users",
      label: "User Management",
      description: "Create accounts, assign roles, reset passwords, and manage user access.",
      icon: Users,
      visible: canManageUsers,
    },
  ].filter((item) => item.visible);

  const activeNav = navItems.find((item) =>
    location.pathname.startsWith(item.to)
  );

  React.useEffect(() => {
    document.title = activeNav
      ? `${activeNav.label} · GridFlow WMS`
      : "GridFlow WMS";
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && activeNav) {
      metaDesc.setAttribute("content", activeNav.description);
    }
  }, [activeNav]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  };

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
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        aria-label="Sidebar navigation"
        data-collapsed={collapsed ? "true" : "false"}
        className={cn(
          "hidden md:flex flex-col shrink-0 sticky top-0 h-screen border-r bg-card transition-[width] duration-200 ease-in-out z-30",
          collapsed ? "w-16" : "w-64"
        )}
      >
        {/* Brand + Collapse Toggle */}
        <div
          className={cn(
            "flex h-15 items-center border-b px-3",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          {!collapsed && (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
                <Warehouse className="h-4 w-4" />
              </div>
              <div className="leading-tight truncate">
                <div className="text-sm font-semibold tracking-tight truncate">
                  GridFlow WMS
                </div>
                <div className="text-[11px] text-muted-foreground truncate">
                  5×5 Automated Storage
                </div>
              </div>
            </div>
          )}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleCollapsed}
            data-testid="sidebar-toggle"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="h-8 w-8 shrink-0"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </Button>
        </div>

        {/* Stacked Vertical Navigation */}
        <div className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1">
          {!collapsed && (
            <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Operations
            </div>
          )}
          <nav className="flex flex-col gap-1" aria-label="Primary">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                title={collapsed ? label : undefined}
                aria-label={label}
                className={({ isActive }) =>
                  cn(
                    "flex items-center rounded-lg text-sm font-medium transition-colors",
                    collapsed
                      ? "justify-center h-10 w-full px-0"
                      : "gap-3 px-3 py-2",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{label}</span>}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Sidebar Footer: User Identity & Sign Out */}
        <div className="border-t p-2.5 space-y-2">
          <div
            className={cn(
              "flex items-center rounded-lg border bg-muted/40",
              collapsed ? "justify-center p-1.5" : "gap-2.5 px-2.5 py-2"
            )}
            title={`${user.username} (${user.role})`}
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold uppercase text-primary">
              {user.username.slice(0, 2)}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div
                  className="text-sm font-medium truncate"
                  data-testid="current-username"
                >
                  {user.username}
                </div>
                <Badge
                  variant={ROLE_VARIANT[user.role] ?? "secondary"}
                  data-testid="current-role"
                  className="mt-0.5 text-[10px] px-1.5 py-0"
                >
                  {user.role}
                </Badge>
              </div>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size={collapsed ? "icon" : "sm"}
            onClick={() => setLogoutDialogOpen(true)}
            data-testid="logout-trigger-button"
            aria-label="Sign out"
            title={collapsed ? "Sign out" : undefined}
            className={cn("w-full", collapsed && "h-9 w-full")}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </Button>
        </div>
      </aside>

      {/* Main Column (Mobile Top Bar + Desktop Subheader + Content) */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80 md:hidden">
          <div className="flex h-14 items-center justify-between px-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Warehouse className="h-4 w-4" />
              </div>
              <div className="leading-tight">
                <div className="text-sm font-semibold">GridFlow WMS</div>
                {activeNav && (
                  <div className="text-[11px] text-muted-foreground">
                    {activeNav.label}
                  </div>
                )}
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {/* Right-side Mobile Navigation Drawer (Sheet) */}
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetContent side="right" className="gap-4">
            <div className="flex items-center gap-2.5 pr-8">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Warehouse className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <SheetTitle className="truncate">GridFlow WMS</SheetTitle>
                <SheetDescription className="truncate">
                  5×5 Automated Storage
                </SheetDescription>
              </div>
            </div>

            <Separator />

            <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold uppercase text-primary">
                  {user.username.slice(0, 2)}
                </div>
                <span className="text-sm font-medium truncate">
                  {user.username}
                </span>
              </div>
              <Badge variant={ROLE_VARIANT[user.role] ?? "secondary"}>
                {user.role}
              </Badge>
            </div>

            <nav
              className="flex flex-col gap-1 flex-1"
              aria-label="Mobile navigation"
            >
              {navItems.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>

            <Separator />

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setMobileMenuOpen(false);
                setLogoutDialogOpen(true);
              }}
              className="w-full justify-center"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </Button>
          </SheetContent>
        </Sheet>

        <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>

      {/* Sign Out Confirmation Dialog */}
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
