import { CamerasPage } from './pages/cameras/CamerasPage';
import { AutomationPage } from './pages/automation/AutomationPage';
import { SecurityPage } from './pages/security/SecurityPage';
import { AnalyticsPage } from './pages/analytics/AnalyticsPage';
import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireAuth, RequirePermission } from './auth/RequirePermission';
import { AppLayout } from './layout/AppLayout';
import { NotFoundPage } from './pages/NotFoundPage';
import { ChangePasswordPage } from './pages/account/ChangePasswordPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { LoginPage } from './pages/login/LoginPage';
import { UsersPage } from './pages/users/UsersPage';
import { CustomersPage } from './pages/customers/CustomersPage';
import { FloorPage } from './pages/floor/FloorPage';
import { PricingPage } from './pages/pricing/PricingPage';
import { SessionsPage } from './pages/sessions/SessionsPage';
import { StationsPage } from './pages/stations/StationsPage';
import { QrPaymentsPage } from './pages/payments/QrPaymentsPage';
import { ClientPage } from './pages/client/ClientPage';
import { ChatPage } from './pages/chat/ChatPage';
import { MenuPage } from './pages/orders/MenuPage';
import { OrdersPage } from './pages/orders/OrdersPage';
import { AnnouncementsPage } from './pages/announcements/AnnouncementsPage';
import { AnnouncementPopup } from './pages/announcements/AnnouncementPopup';
import { CustomerHome } from './pages/account/CustomerHome';

const Forbidden = <NotFoundPage title="Bạn không có quyền xem trang này" />;
const AnalyticsExperimentsPage = lazy(() => import('./pages/analytics/AnalyticsExperimentsPage').then((module) => ({ default: module.AnalyticsExperimentsPage })));
const guard = (code: string, el: ReactNode) => (
  <RequirePermission code={code} fallback={Forbidden}>
    {el}
  </RequirePermission>
);

export function App() {
  return (
    <>
      <AnnouncementPopup />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/client" element={<ClientPage />} />
        <Route
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="member" element={guard('self.read', <CustomerHome />)} />
          <Route path="users" element={guard('users.read', <UsersPage />)} />
          <Route path="floor" element={guard('stations.read', <FloorPage />)} />
          <Route path="sessions" element={guard('sessions.read', <SessionsPage />)} />
          <Route path="qr-payments" element={guard('payments.confirm', <QrPaymentsPage />)} />
          <Route path="chat" element={<ChatPage />} />
          <Route path="menu" element={guard('menu.manage', <MenuPage />)} />
          <Route path="announcements" element={guard('announcements.manage', <AnnouncementsPage />)} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="customers" element={guard('customers.read', <CustomersPage />)} />
          <Route path="stations" element={guard('stations.read', <StationsPage />)} />
          <Route path="pricing" element={guard('pricing.read', <PricingPage />)} />
          <Route path="cameras" element={guard('cameras.manage', <CamerasPage />)} />
          <Route path="automation" element={guard('automation.read', <AutomationPage />)} />
          <Route path="security" element={guard('events.read', <SecurityPage />)} />
          <Route path="analytics" element={guard('analytics.read', <AnalyticsPage />)} />
          <Route path="analytics/experiments" element={guard('analytics.read', <Suspense fallback={<p className="p-6 text-base text-slate-500">Đang tải biểu đồ thực nghiệm…</p>}><AnalyticsExperimentsPage /></Suspense>)} />
          <Route path="account" element={<ChangePasswordPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
