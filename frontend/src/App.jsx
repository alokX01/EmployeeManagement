import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import Layout from './components/Layout.jsx';
import { Spinner } from './components/ui.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import EmployeesPage from './pages/EmployeesPage.jsx';
import DepartmentsPage from './pages/DepartmentsPage.jsx';
import AttendancePage from './pages/AttendancePage.jsx';
import LeavesPage from './pages/LeavesPage.jsx';
import PayrollPage from './pages/PayrollPage.jsx';
import PerformancePage from './pages/PerformancePage.jsx';
import RecruitmentPage from './pages/RecruitmentPage.jsx';
import AnnouncementsPage from './pages/AnnouncementsPage.jsx';
import ReportsPage from './pages/ReportsPage.jsx';
import UsersPage from './pages/UsersPage.jsx';

function ProtectedApp() {
  const { loading, isAuthenticated, role } = useAuth();

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Spinner label="Starting HRMS..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  const canSeeUsers = ['super_admin', 'hr_admin'].includes(role);
  const canSeeManagerPages = ['super_admin', 'hr_admin', 'manager'].includes(role);

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<DashboardPage />} />
        <Route path="/employees" element={<EmployeesPage />} />
        <Route path="/departments" element={<DepartmentsPage />} />
        <Route path="/attendance" element={<AttendancePage />} />
        <Route path="/leaves" element={<LeavesPage />} />
        <Route path="/payroll" element={<PayrollPage />} />
        <Route path="/performance" element={<PerformancePage />} />
        <Route
          path="/recruitment"
          element={canSeeManagerPages ? <RecruitmentPage /> : <Navigate to="/" replace />}
        />
        <Route path="/announcements" element={<AnnouncementsPage />} />
        <Route
          path="/reports"
          element={canSeeManagerPages ? <ReportsPage /> : <Navigate to="/" replace />}
        />
        <Route
          path="/users"
          element={canSeeUsers ? <UsersPage /> : <Navigate to="/" replace />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <ProtectedApp />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
