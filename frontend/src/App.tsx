import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './app/AuthProvider';
import { GuestOnlyRoute, ProtectedRoute, RoleGuard } from './app/RouteGuards';
import { ToastProvider } from './components/ui';
import { AdminSettingsPage } from './pages/AdminSettingsPage';
import { AdminUsersTeamsPage } from './pages/AdminUsersTeamsPage';
import { AgentQueuePage } from './pages/AgentQueuePage';
import { CreateTicketPage } from './pages/CreateTicketPage';
import { DashboardPage } from './pages/DashboardPage';
import { KnowledgeBasePage } from './pages/KnowledgeBasePage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { TicketDetailPage } from './pages/TicketDetailPage';
import { TicketsListPage } from './pages/TicketsListPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />

      <Route element={<GuestOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/app" element={<DashboardPage />} />
        <Route path="/app/tickets/new" element={<CreateTicketPage />} />
        <Route path="/app/tickets" element={<TicketsListPage />} />
        <Route path="/app/tickets/:id" element={<TicketDetailPage />} />
        <Route path="/app/knowledge-base" element={<KnowledgeBasePage />} />
        <Route path="/app/notifications" element={<NotificationsPage />} />
        <Route path="/app/profile" element={<ProfilePage />} />

        <Route element={<RoleGuard allowedRoles={['AGENT', 'ADMIN']} />}>
          <Route path="/app/agent/queue" element={<AgentQueuePage />} />
        </Route>

        <Route element={<RoleGuard allowedRoles={['ADMIN']} />}>
          <Route path="/app/admin/users" element={<AdminUsersTeamsPage />} />
          <Route path="/app/admin/settings" element={<AdminSettingsPage />} />
        </Route>
      </Route>

      <Route path="/unauthorized" element={<UnauthorizedPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
