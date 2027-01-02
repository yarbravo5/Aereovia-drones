import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import { MockDataProvider } from "./contexts/MockDataContext";
import { ToastProvider } from "./contexts/ToastContext";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import LoginPage from "./pages/auth/LoginPage";
import DashboardPage from "./pages/dashboard/DashboardPage";
import InventoryPage from "./pages/inventory/InventoryPage";
import RequestsPage from "./pages/requests/RequestsPage";
import AircraftPage from "./pages/aircraft/AircraftPage";
import RoutePlanningPage from "./pages/routes/RoutePlanningPage";
import MissionsPage from "./pages/missions/MissionsPage";
import ReportsPage from "./pages/reports/ReportsPage";
import SettingsPage from "./pages/settings/SettingsPage";
import NotFoundPage from "./pages/NotFoundPage";

/** 3D Mission Control: lazy-loaded so CesiumJS stays out of the main bundle. */
const SimulationPage = lazy(() => import("./pages/simulation/SimulationPage"));

/** Minimal fallback while the (heavy) simulation chunk downloads. */
function SimulationFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-canvas">
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-soft">
        {"Cargando centro de control..."}
      </p>
    </div>
  );
}
/**
 * Route guard: every screen behind the layout requires a valid session
 * (JWT). While the persisted token is being validated a minimal splash
 * is shown; unauthenticated visitors land on /login.
 */
function RequireAuth() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-soft">
          {"Cargando sesi\u00f3n..."}
        </p>
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <MockDataProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route element={<RequireAuth />}>
                <Route element={<MainLayout />}>
                  <Route index element={<Navigate to="/dashboard" replace />} />
                  <Route path="dashboard" element={<DashboardPage />} />
                  <Route path="inventory" element={<InventoryPage />} />
                  <Route path="requests" element={<RequestsPage />} />
                  <Route path="aircraft" element={<AircraftPage />} />
                  <Route path="routes" element={<RoutePlanningPage />} />
                  <Route path="missions" element={<MissionsPage />} />
                  <Route
                    path="simulation"
                    element={
                      <Suspense fallback={<SimulationFallback />}>
                        <SimulationPage />
                      </Suspense>
                    }
                  />
                  <Route path="reports" element={<ReportsPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                </Route>
              </Route>
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </MockDataProvider>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}