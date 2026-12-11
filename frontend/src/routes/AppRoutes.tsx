import { useEffect, useState } from "react";
import { Route, Routes } from "react-router-dom";
import { WifiOff } from "lucide-react";
import { PublicLayout } from "@/layouts/PublicLayout";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { AuthLayout } from "@/layouts/AuthLayout";
import { GuestRoute, ProtectedRoute } from "./ProtectedRoute";
import { useAuthContext } from "@/context/AuthContext";
import { LoadingState } from "@/components/ui/states";

import HomePage from "@/pages/HomePage";
import NotFoundPage from "@/pages/NotFoundPage";
import BrowsePage from "@/pages/items/BrowsePage";
import ItemDetailPage from "@/pages/items/ItemDetailPage";
import LoginPage from "@/pages/auth/LoginPage";
import RegisterPage from "@/pages/auth/RegisterPage";
import ForgotPasswordPage from "@/pages/auth/ForgotPasswordPage";
import ResetPasswordPage from "@/pages/auth/ResetPasswordPage";
import DashboardPage from "@/pages/dashboard/DashboardPage";
import ReportLostPage from "@/pages/reports/ReportLostPage";
import ReportFoundPage from "@/pages/reports/ReportFoundPage";
import MyReportsPage from "@/pages/reports/MyReportsPage";
import MatchesPage from "@/pages/matches/MatchesPage";
import MyClaimsPage from "@/pages/claims/MyClaimsPage";
import NotificationsPage from "@/pages/notifications/NotificationsPage";
import FeedbackPage from "@/pages/feedback/FeedbackPage";
import ProfilePage from "@/pages/profile/ProfilePage";
import SettingsPage from "@/pages/settings/SettingsPage";
import AssignedItemsPage from "@/pages/security/AssignedItemsPage";
import ClaimVerificationPage from "@/pages/security/ClaimVerificationPage";
import ItemReturnsPage from "@/pages/security/ItemReturnsPage";
import QrScannerPage from "@/pages/security/QrScannerPage";
import CampusMapPage from "@/pages/map/CampusMapPage";
import UsersPage from "@/pages/admin/UsersPage";
import AdminVerificationsPage from "@/pages/admin/AdminVerificationsPage";
import AdminFeedbackPage from "@/pages/admin/FeedbackPage";
import AdminItemsPage from "@/pages/admin/ItemsPage";
import CategoriesPage from "@/pages/admin/CategoriesPage";
import LocationsPage from "@/pages/admin/LocationsPage";
import AdminClaimsPage from "@/pages/admin/ClaimsPage";
import SecurityOfficersPage from "@/pages/admin/SecurityOfficersPage";
import AnalyticsPage from "@/pages/admin/AnalyticsPage";
import AuditLogsPage from "@/pages/admin/AuditLogsPage";
import AdminNotificationsPage from "@/pages/admin/NotificationsPage";
import SystemSettingsPage from "@/pages/admin/SystemSettingsPage";

function AdaptiveLayout() {
  const { user, loading } = useAuthContext();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingState label="Loading…" />
      </div>
    );
  }
  return user ? <DashboardLayout /> : <PublicLayout />;
}

function OfflineBanner() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);
  if (online) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-sm font-medium text-amber-950"
    >
      <WifiOff className="h-4 w-4" />
      You are offline. Cached pages stay available, but changes cannot be saved
      until the connection returns.
    </div>
  );
}

export function AppRoutes() {
  return (
    <>
      <OfflineBanner />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route element={<AdaptiveLayout />}>
          <Route path="/items" element={<BrowsePage />} />
          <Route path="/items/:id" element={<ItemDetailPage />} />
        </Route>

        <Route element={<GuestRoute />}>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/map" element={<CampusMapPage />} />
            <Route path="/report/lost" element={<ReportLostPage />} />
            <Route path="/report/found" element={<ReportFoundPage />} />
            <Route path="/my-reports" element={<MyReportsPage />} />
            <Route path="/matches" element={<MatchesPage />} />
            <Route path="/my-claims" element={<MyClaimsPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/feedback" element={<FeedbackPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />

            <Route element={<ProtectedRoute roles={["security", "admin"]} />}>
              <Route
                path="/security/assigned-items"
                element={<AssignedItemsPage />}
              />
              <Route path="/security/scan" element={<QrScannerPage />} />
              <Route
                path="/security/claims"
                element={<ClaimVerificationPage />}
              />
              <Route path="/security/returns" element={<ItemReturnsPage />} />
            </Route>

            <Route element={<ProtectedRoute roles={["admin"]} />}>
              <Route path="/admin/users" element={<UsersPage />} />
              <Route
                path="/admin/verifications"
                element={<AdminVerificationsPage />}
              />
              <Route path="/admin/feedback" element={<AdminFeedbackPage />} />
              <Route path="/admin/items" element={<AdminItemsPage />} />
              <Route path="/admin/categories" element={<CategoriesPage />} />
              <Route path="/admin/locations" element={<LocationsPage />} />
              <Route path="/admin/claims" element={<AdminClaimsPage />} />
              <Route
                path="/admin/officers"
                element={<SecurityOfficersPage />}
              />
              <Route path="/admin/analytics" element={<AnalyticsPage />} />
              <Route path="/admin/audit-logs" element={<AuditLogsPage />} />
              <Route
                path="/admin/notifications"
                element={<AdminNotificationsPage />}
              />
              <Route path="/admin/settings" element={<SystemSettingsPage />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </>
  );
}
