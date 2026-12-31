// comments in English only
import type { ReactNode } from "react";
import React, { lazy, useEffect } from "react";
import {
  BrowserRouter as Router,
  Route,
  Routes,
  Navigate,
  useLocation,
} from "react-router-dom";
import { ToastContainer } from "react-toastify";
import { useTheme } from "./contexts/useTheme";
import { Header } from "./components/ui/Header.tsx";
import Footer from "./components/ui/Footer.tsx";
import "react-toastify/dist/ReactToastify.css";
import "./css/ToastifyDark.css";
import "./App.css";

import LoginPage from "./components/auth/LoginPage";
import RegisterPage from "./components/auth/RegisterPage";
import ForgotPasswordPage from "./components/auth/ForgotPasswordPage";
import ResetPasswordPage from "./components/auth/ResetPasswordPage";
import ConfirmEmailPage from "./components/auth/ConfirmEmailPage";
import { PrivateRoute } from "./components/auth/PrivateRoute.tsx";
import { isAuthenticated } from "./utils/auth/authSelectors.ts";
import { restoreAuthSessionOnStartup } from "./utils/auth/authStartup.ts";
import { RequireAdmin } from "./components/auth/RequireAdmin.tsx";
import { RequireAdminTotpSetup } from "./components/auth/RequireAdminTotpSetup.tsx";
import { withSuspense } from "./utils/withSuspense.tsx";
import { CookieConsentProvider } from "./contexts/CookieConsentContext.tsx";
import CookieConsentBanner from "./components/gdpr/CookieConsentBanner.tsx";
import CookieSettingsPanel from "./components/gdpr/CookieSettingsPanel.tsx";
import { AdminIdleWarningModal } from "./components/auth/AdminIdleWarningModal.tsx";
import { PendingServerDiscoveryModal } from "./components/servers/PendingServerDiscoveryModal.tsx";

// Lazy pages
const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const ServersWithDetails = lazy(() => import("./pages/ServersWithDetails"));
const ServerDetails = lazy(() => import("./pages/ServerDetails"));
const ServerForm = lazy(() => import("./pages/ServerForm"));
const PendingServerDiscoveriesPage = lazy(() => import("./pages/PendingServerDiscoveriesPage"));
const PendingServerDiscoveryReviewPage = lazy(
  () => import("./pages/PendingServerDiscoveryReviewPage"),
);
const NotFound = lazy(() => import("./pages/NotFound"));
const PiHoleServerTab = lazy(() => import("./pages/PiHoleServerTab"));
const AvailabilityCheckServerTab = lazy(() => import("./pages/AvailabilityCheckServerTab"));
const ServerReport = lazy(() => import("./pages/ServerReport"));
const ServerAccessTab = lazy(() => import("./pages/ServerAccessTab"));
const Settings = lazy(() => import("./pages/Settings"));
const ApplicationSettings = lazy(() => import("./pages/ApplicationSettings"));
const GeneralTab = lazy(() => import("./pages/GeneralServerDetails"));
const CertificatesTab = lazy(() => import("./pages/Certificates"));
const WebConsole = lazy(() => import("./pages/WebConsole"));
const Events = lazy(() => import("./pages/Events"));
const GeneralSettings = lazy(() => import("./pages/GeneralSettings"));
const GeoLiteDbSettings = lazy(() => import("./pages/GeoLiteDbSettings"));
const NotificationVpnProfileSettings = lazy(() => import("./pages/NotificationVpnProfileSettings"));
const AndroidCrashReportsSettings = lazy(() => import("./pages/AndroidCrashReportsSettings"));
const AndroidSettings = lazy(() => import("./pages/AndroidSettings"));
const AndroidInstalledApps = lazy(() => import("./pages/AndroidInstalledApps"));
const AndroidBypassApps = lazy(() => import("./pages/AndroidBypassApps"));
const WindowsCrashReportsSettings = lazy(() => import("./pages/WindowsCrashReportsSettings"));
const PerformanceSettings = lazy(() => import("./pages/PerformanceSettings"));
const TelegramBotSettings = lazy(() => import("./pages/TelegramBotSettings"));
const UsersSettings = lazy(() => import("./pages/UsersSettings/UsersSettings"));
const FreeTierEnforcementSettings = lazy(() => import("./pages/FreeTierEnforcementSettings"));
const TvLoginSessionsSettings = lazy(() => import("./pages/TvLoginSessionsSettings"));
const UserQuotasPage = lazy(() => import("./pages/UsersSettings/UserQuotasPage"));
const UserDetailPage = lazy(() => import("./pages/UsersSettings/UserDetailPage"));
const CertExpirySettings = lazy(() => import("./pages/CertExpirySettings"));
const CertExpiryRunDetailPage = lazy(() => import("./pages/CertExpiryRunDetailPage"));
const AnnouncementsSettings = lazy(() => import("./pages/AnnouncementsSettings"));
const EmailBroadcastSettings = lazy(() => import("./pages/EmailBroadcastSettings"));
const AdminPasswordRecoverySettings = lazy(() => import("./pages/AdminPasswordRecoverySettings"));
const AdminSecuritySettings = lazy(() => import("./pages/AdminSecuritySettings"));
const QuotaPlansSettings = lazy(() => import("./pages/QuotaPlansSettings/QuotaPlansSettings"));
const VpnAccessSettings = lazy(() => import("./pages/VpnAccessSettings/VpnAccessSettings"));
const NotificationsPage = lazy(() => import("./pages/Notifications/NotificationsPage"));
const ServersOverview = lazy(() => import("./pages/ServersOverview"));
const OvpnFileConfigForm = lazy(() => import("./pages/OvpnFileConfigForm"));
const StatusStreamLogs = lazy(() => import("./pages/StatusStreamLogs"));
const XrayLoginPage = lazy(() => import("./pages/xray/XrayLoginPage.tsx"));
const XrayPortalPage = lazy(() => import("./pages/xray/XrayPortalPage.tsx"));
const XrayRegisterPage = lazy(() => import("./pages/xray/XrayRegisterPage.tsx"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy.tsx"));
const TvLinkPage = lazy(() => import("./pages/tv/TvLinkPage.tsx"));

const XrayPrivateRoute = ({ children }: { children: ReactNode }): React.ReactElement =>
  isAuthenticated() ? <>{children}</> : <Navigate to="/xray/login" replace />;

// Small helper to hide header/footer on login
const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const isAuthPage =
    location.pathname === "/privacy" ||
    location.pathname === "/login" ||
    location.pathname === "/xray/login" ||
    location.pathname === "/xray/register" ||
    location.pathname === "/register" ||
    location.pathname === "/forgot-password" ||
    location.pathname === "/reset-password" ||
    location.pathname === "/confirm-email" ||
    location.pathname === "/xray/confirm-email" ||
    location.pathname === "/tv/link" ||
    location.pathname === "/xray" ||
    location.pathname.startsWith("/xray/");

  return (
    <>
      {/* Render header/footer everywhere except login */}
      {!isAuthPage && <Header />}

      <main className="main-content">{children}</main>

      {!isAuthPage && <Footer />}
    </>
  );
};

function App() {
  const { newYear } = useTheme();
  // Restore JWT expiry timer after full page load so idle refresh runs even if the tab was closed overnight.
  // If the access JWT is already expired, scheduleAutoLogout triggers refresh immediately (same as after 401).
  useEffect(() => restoreAuthSessionOnStartup(), []);

  return (
    <div className="app-container" data-new-year={newYear || undefined}>
      <Router>
        <CookieConsentProvider>
        <AdminIdleWarningModal />
        <PendingServerDiscoveryModal />
        <Layout>
          <Routes>
            <Route path="/privacy" element={withSuspense(<PrivacyPolicy />)} />
            <Route path="/tv/link" element={withSuspense(<TvLinkPage />)} />
            <Route path="/login" element={withSuspense(<LoginPage />)} />
            <Route path="/xray/login" element={withSuspense(<XrayLoginPage />)} />
            <Route path="/xray/register" element={withSuspense(<XrayRegisterPage />)} />
            <Route path="/register" element={withSuspense(<RegisterPage />)} />
            <Route path="/forgot-password" element={withSuspense(<ForgotPasswordPage />)} />
            <Route path="/reset-password" element={withSuspense(<ResetPasswordPage />)} />
            <Route path="/confirm-email" element={withSuspense(<ConfirmEmailPage />)} />
            <Route
              path="/xray/confirm-email"
              element={withSuspense(
                <ConfirmEmailPage loginPath="/xray/login" registerPath="/xray/register" />,
              )}
            />
            <Route
              path="/xray"
              element={
                <XrayPrivateRoute>
                  {withSuspense(<XrayPortalPage />)}
                </XrayPrivateRoute>
              }
            />
            <Route
              path="/xray/*"
              element={
                <XrayPrivateRoute>
                  {withSuspense(<XrayPortalPage />)}
                </XrayPrivateRoute>
              }
            />

            <Route
              path="/*"
              element={
                <PrivateRoute>
                  <RequireAdminTotpSetup>
                  {/* Route content below loads lazily in small chunks */}
                  <Routes>
                    <Route path="/" element={<Navigate to="/servers" replace />} />

                    <Route path="/overview" element={withSuspense(<ServersOverview />)} />

                    <Route path="/servers" element={withSuspense(<ServersWithDetails />)}>
                      <Route index element={null} />
                      <Route path="status-stream-logs" element={withSuspense(<StatusStreamLogs />)} />
                      <Route path="statistics/:externalId" element={withSuspense(<ServersOverview />)} />
                      <Route path="groups/:groupId" element={<Navigate to="/servers" replace />} />

                      <Route path=":vpnServerId" element={withSuspense(<ServerDetails />)}>
                        <Route index element={withSuspense(<GeneralTab />)} />
                        <Route path="certificates" element={withSuspense(<CertificatesTab />)} />
                        <Route path="ovpn-file-config" element={withSuspense(<OvpnFileConfigForm />)} />
                        <Route path="export-template" element={withSuspense(<OvpnFileConfigForm />)} />
                        <Route path="console" element={withSuspense(<WebConsole />)} />

                        <Route path="statistics">
                          <Route index element={withSuspense(<ServersOverview />)} />
                          <Route path=":externalId" element={withSuspense(<ServersOverview />)} />
                        </Route>

                        <Route path="events" element={withSuspense(<Events />)} />
                        <Route path="access" element={withSuspense(<ServerAccessTab />)} />
                        <Route path="pi-hole" element={withSuspense(<PiHoleServerTab />)} />
                        <Route
                          path="check-available"
                          element={withSuspense(<AvailabilityCheckServerTab />)}
                        />
                      </Route>
                    </Route>

                    <Route
                      path="/settings"
                      element={
                        <RequireAdmin>
                          {withSuspense(<Settings />)}
                        </RequireAdmin>
                      }
                    >
                      <Route index element={<Navigate to="general" replace />} />
                      <Route path="general" element={withSuspense(<GeneralSettings />)} />
                      <Route path="applications" element={withSuspense(<ApplicationSettings />)} />
                      <Route path="quotas" element={withSuspense(<QuotaPlansSettings />)} />
                      <Route path="access" element={withSuspense(<VpnAccessSettings />)} />
                      <Route path="geolitedb" element={withSuspense(<GeoLiteDbSettings />)} />
                      <Route path="vpn-notifications" element={withSuspense(<NotificationVpnProfileSettings />)} />
                      <Route path="cert-expiry" element={withSuspense(<CertExpirySettings />)} />
                      <Route path="availability" element={<Navigate to="/server-report" replace />} />
                      <Route path="cert-expiry/runs/:runId" element={withSuspense(<CertExpiryRunDetailPage />)} />
                      <Route path="telegrambot" element={withSuspense(<TelegramBotSettings />)} />
                      <Route path="users/quotas" element={withSuspense(<UserQuotasPage />)} />
                      <Route path="users" element={withSuspense(<UsersSettings />)} />
                      <Route path="users/:userId" element={withSuspense(<UserDetailPage />)} />
                      <Route
                        path="tv-login"
                        element={withSuspense(<TvLoginSessionsSettings />)}
                      />
                      <Route
                        path="free-tier-enforcement"
                        element={withSuspense(<FreeTierEnforcementSettings />)}
                      />
                      <Route path="announcements" element={withSuspense(<AnnouncementsSettings />)} />
                      <Route path="email-broadcast" element={withSuspense(<EmailBroadcastSettings />)} />
                      <Route path="android" element={withSuspense(<AndroidSettings />)}>
                        <Route index element={<Navigate to="crashes" replace />} />
                        <Route path="crashes" element={withSuspense(<AndroidCrashReportsSettings />)} />
                        <Route path="apps" element={withSuspense(<AndroidInstalledApps />)} />
                        <Route path="bypass" element={withSuspense(<AndroidBypassApps />)} />
                      </Route>
                      <Route path="android-crashes" element={<Navigate to="../android/crashes" replace />} />
                      <Route path="windows-crashes" element={withSuspense(<WindowsCrashReportsSettings />)} />
                      <Route path="performance" element={withSuspense(<PerformanceSettings />)} />
                      <Route path="admin-password" element={withSuspense(<AdminPasswordRecoverySettings />)} />
                      <Route path="security" element={withSuspense(<AdminSecuritySettings />)} />
                    </Route>

                    <Route
                      path="/server-report"
                      element={
                        <RequireAdmin>
                          {withSuspense(<ServerReport />)}
                        </RequireAdmin>
                      }
                    />

                    <Route
                      path="/notifications"
                      element={
                        <RequireAdmin>
                          {withSuspense(<NotificationsPage />)}
                        </RequireAdmin>
                      }
                    />

                    {/* legacy direct paths */}
                    <Route
                      path="/settings/applications"
                      element={
                        <RequireAdmin>
                          {withSuspense(<ApplicationSettings />)}
                        </RequireAdmin>
                      }
                    />
                    <Route
                      path="/servers/add"
                      element={
                        <RequireAdmin>
                          {withSuspense(<ServerForm />)}
                        </RequireAdmin>
                      }
                    />
                    <Route
                      path="/servers/pending-discoveries"
                      element={
                        <RequireAdmin>
                          {withSuspense(<PendingServerDiscoveriesPage />)}
                        </RequireAdmin>
                      }
                    />
                    <Route
                      path="/servers/pending-discoveries/:discoveryId"
                      element={
                        <RequireAdmin>
                          {withSuspense(<PendingServerDiscoveryReviewPage />)}
                        </RequireAdmin>
                      }
                    />
                    <Route
                      path="/servers/edit/:serverId"
                      element={
                        <RequireAdmin>
                          {withSuspense(<ServerForm />)}
                        </RequireAdmin>
                      }
                    />
                    <Route path="/about" element={withSuspense(<About />)} />
                    <Route path="/contact" element={withSuspense(<Contact />)} />

                    <Route path="*" element={withSuspense(<NotFound />)} />
                  </Routes>
                  </RequireAdminTotpSetup>
                </PrivateRoute>
              }
            />
          </Routes>
        </Layout>
        <CookieConsentBanner />
        <CookieSettingsPanel />
        </CookieConsentProvider>
      </Router>

      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick={false}
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="dark"
      />
    </div>
  );
}

export default App;
