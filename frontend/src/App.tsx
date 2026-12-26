import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import { MockDataProvider } from "./contexts/MockDataContext";
import DashboardPage from "./pages/dashboard/DashboardPage";
import InventoryPage from "./pages/inventory/InventoryPage";
import RequestsPage from "./pages/requests/RequestsPage";
import AircraftPage from "./pages/aircraft/AircraftPage";
import RoutePlanningPage from "./pages/routes/RoutePlanningPage";
import MissionsPage from "./pages/missions/MissionsPage";
import SimulationPage from "./pages/simulation/SimulationPage";
import ReportsPage from "./pages/reports/ReportsPage";
import SettingsPage from "./pages/settings/SettingsPage";
import NotFoundPage from "./pages/NotFoundPage";

export default function App() {
  return (
    <BrowserRouter>
      <MockDataProvider>
        <Routes>
          <Route element={<MainLayout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="inventory" element={<InventoryPage />} />
            <Route path="requests" element={<RequestsPage />} />
            <Route path="aircraft" element={<AircraftPage />} />
            <Route path="routes" element={<RoutePlanningPage />} />
            <Route path="missions" element={<MissionsPage />} />
            <Route path="simulation" element={<SimulationPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </MockDataProvider>
    </BrowserRouter>
  );
}