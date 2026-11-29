import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Toaster } from "@/components/ui/sonner";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Layout } from "@/components/Layout";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { AuditorDashboardPage } from "@/pages/AuditorDashboardPage";
import { LoginPage } from "@/pages/LoginPage";
import { ShuttleStatusPage } from "@/pages/ShuttleStatusPage";
import { UsersAdminPage } from "@/pages/UsersAdminPage";
import { WarehouseMapPage } from "@/pages/WarehouseMapPage";
import type { UserRole } from "@/types";

function RequireAuth({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-sm text-muted-foreground">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <Alert variant="destructive" className="p-6">
        <ShieldAlert className="h-5 w-5 mt-0.5 shrink-0 text-rose-600" />
        <AlertDescription>
          <div className="font-semibold text-base">Access Restricted</div>
          <p className="text-sm mt-1">
            Your current role ({user.role}) does not have permission to view
            this page.
          </p>
        </AlertDescription>
      </Alert>
    );
  }

  return <>{children}</>;
}

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <RequireAuth>
                  <Layout />
                </RequireAuth>
              }
            >
              <Route index element={<Navigate to="/map" replace />} />
              <Route path="map" element={<WarehouseMapPage />} />
              <Route path="shuttle" element={<ShuttleStatusPage />} />
              <Route
                path="auditor"
                element={
                  <RequireAuth allowedRoles={["ADMIN", "AUDITOR"]}>
                    <AuditorDashboardPage />
                  </RequireAuth>
                }
              />
              <Route
                path="users"
                element={
                  <RequireAuth allowedRoles={["ADMIN"]}>
                    <UsersAdminPage />
                  </RequireAuth>
                }
              />
            </Route>
            <Route path="*" element={<Navigate to="/map" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster richColors position="bottom-right" />
      </AuthProvider>
    </ErrorBoundary>
  );
};

export default App;
