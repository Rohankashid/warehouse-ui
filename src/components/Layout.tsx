import React, { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Bot,
  Grid2x2,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const ROLE_STYLES: Record<string, string> = {
  ADMIN: "bg-indigo-100 text-indigo-800 border-indigo-200",
  AUDITOR: "bg-amber-100 text-amber-800 border-amber-200",
  TECHNICIAN: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

export const Layout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white font-bold">
                GF
              </div>
              <div>
                <div className="text-sm font-semibold tracking-tight text-slate-900">
                  GridFlow WMS
                </div>
                <div className="text-xs text-slate-500 hidden sm:block">
                  5×5 Automated Pallet Storage
                </div>
              </div>
            </div>

            <nav className="hidden md:flex items-center gap-1" aria-label="Primary">
              {navItems.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>

            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1">
                <ShieldCheck className="h-4 w-4 text-slate-500" />
                <span className="text-sm font-medium text-slate-800" data-testid="current-username">
                  {user.username}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${
                    ROLE_STYLES[user.role] ?? "bg-slate-100 text-slate-700"
                  }`}
                  data-testid="current-role"
                >
                  {user.role}
                </span>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>

              <button
                type="button"
                aria-label="Toggle navigation menu"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="md:hidden inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-sm font-medium text-slate-800">{user.username}</span>
              <span
                className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${
                  ROLE_STYLES[user.role] ?? "bg-slate-100 text-slate-700"
                }`}
              >
                {user.role}
              </span>
            </div>
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive
                      ? "bg-slate-900 text-white"
                      : "text-slate-700 hover:bg-slate-100"
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </NavLink>
            ))}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
};
