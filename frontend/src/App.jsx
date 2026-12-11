import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { Layout } from "./components/Layout";
import { GuestRoute, ProtectedRoute } from "./components/ProtectedRoute";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { DashboardPage } from "./pages/DashboardPage";
import { BrowseItemsPage } from "./pages/BrowseItemsPage";
import { ReportItemPage } from "./pages/ReportItemPage";
import { ItemDetailsPage } from "./pages/ItemDetailsPage";
import { AiMatchesPage } from "./pages/AiMatchesPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Guest-only auth routes */}
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Protected campus app routes */}
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/items" element={<BrowseItemsPage />} />
              <Route path="/items/:id" element={<ItemDetailsPage />} />
              <Route path="/matches" element={<AiMatchesPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />

              {/* Student-only report creation */}
              <Route element={<ProtectedRoute allowedRoles={["student"]} />}>
                <Route
                  path="/report-lost"
                  element={<ReportItemPage key="lost" defaultType="lost" />}
                />
                <Route
                  path="/report-found"
                  element={<ReportItemPage key="found" defaultType="found" />}
                />
              </Route>

              {/* Admin-only console */}
              <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
                <Route path="/admin" element={<AdminDashboardPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
