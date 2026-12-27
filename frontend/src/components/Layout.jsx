import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Building2,
  Clock,
  CalendarDays,
  Wallet,
  Target,
  Briefcase,
  Megaphone,
  BarChart3,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  KeyRound
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { authApi } from '../api.js';
import { Avatar, Modal } from './ui.jsx';

const NAV_GROUPS = [
  {
    label: 'Core',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/employees', label: 'Employees', icon: Users },
      { to: '/departments', label: 'Departments', icon: Building2 }
    ]
  },
  {
    label: 'Workforce',
    items: [
      { to: '/attendance', label: 'Attendance', icon: Clock },
      { to: '/leaves', label: 'Leave Management', icon: CalendarDays },
      { to: '/performance', label: 'Performance', icon: Target }
    ]
  },
  {
    label: 'Operations',
    items: [
      { to: '/payroll', label: 'Payroll', icon: Wallet },
      { to: '/recruitment', label: 'Recruitment', icon: Briefcase, roles: ['super_admin', 'hr_admin', 'manager'] },
      { to: '/announcements', label: 'Announcements', icon: Megaphone },
      { to: '/reports', label: 'Reports & Analytics', icon: BarChart3, roles: ['super_admin', 'hr_admin', 'manager'] }
    ]
  },
  {
    label: 'Administration',
    items: [
      { to: '/users', label: 'User & Roles', icon: ShieldCheck, roles: ['super_admin', 'hr_admin'] }
    ]
  }
];

const ROUTE_TITLES = {
  '/': 'Dashboard',
  '/employees': 'Employee Directory',
  '/departments': 'Departments & Org Chart',
  '/attendance': 'Attendance Management',
  '/leaves': 'Leave Management',
  '/payroll': 'Payroll Management',
  '/performance': 'Performance Management',
  '/recruitment': 'Recruitment',
  '/announcements': 'Company Announcements',
  '/reports': 'Reports & Analytics',
  '/users': 'Users & Role Access'
};

export default function Layout() {
  const { user, role, roleLabel, logout } = useAuth();
  const toast = useToast();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwdSaving, setPwdSaving] = useState(false);

  const pageTitle = ROUTE_TITLES[location.pathname] || 'HRMS';

  async function handleChangePassword(e) {
    e.preventDefault();
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    setPwdSaving(true);
    try {
      await authApi.changePassword({
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword
      });
      toast.success('Password updated successfully');
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPwdModalOpen(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPwdSaving(false);
    }
  }

  return (
    <div className={`app-shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      {mobileOpen && (
        <div className="sidebar-backdrop" onClick={() => setMobileOpen(false)} aria-hidden="true" />
      )}

      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark" aria-hidden="true">EM</div>
          {!collapsed && (
            <div className="brand-text">
              <span className="brand-name">Employee Management</span>
              <span className="brand-sub">HRMS</span>
            </div>
          )}
          <button
            type="button"
            className="icon-btn mobile-only"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter(
              (item) => !item.roles || item.roles.includes(role)
            );
            if (!visibleItems.length) return null;

            return (
              <div key={group.label} className="nav-group">
                {!collapsed && <div className="nav-group-label">{group.label}</div>}
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                      title={collapsed ? item.label : undefined}
                    >
                      <Icon size={17} strokeWidth={1.9} />
                      {!collapsed && <span>{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="nav-item collapse-toggle desktop-only"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn mobile-only"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 className="topbar-title">{pageTitle}</h1>
            </div>
          </div>

          <div className="topbar-right">
            <span className={`role-chip role-${role}`}>{roleLabel}</span>
            <div className="user-summary">
              <Avatar name={user?.name} size="sm" />
              <div className="user-meta">
                <span className="user-name">{user?.name}</span>
                <span className="user-email">{user?.email}</span>
              </div>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setPwdModalOpen(true)}
              title="Change password"
              aria-label="Change password"
            >
              <KeyRound size={17} />
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={logout}
              title="Sign out"
            >
              <LogOut size={15} />
              <span className="desktop-inline">Sign out</span>
            </button>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>

      <Modal
        open={pwdModalOpen}
        onClose={() => setPwdModalOpen(false)}
        title="Change Password"
        subtitle="Update your account sign-in password"
        width={420}
      >
        <form onSubmit={handleChangePassword} className="stack-form">
          <label className="field">
            <span>Current password</span>
            <input
              type="password"
              required
              value={pwdForm.currentPassword}
              onChange={(e) => setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))}
            />
          </label>
          <label className="field">
            <span>New password</span>
            <input
              type="password"
              required
              minLength={8}
              value={pwdForm.newPassword}
              onChange={(e) => setPwdForm((p) => ({ ...p, newPassword: e.target.value }))}
            />
          </label>
          <label className="field">
            <span>Confirm new password</span>
            <input
              type="password"
              required
              minLength={8}
              value={pwdForm.confirmPassword}
              onChange={(e) => setPwdForm((p) => ({ ...p, confirmPassword: e.target.value }))}
            />
          </label>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setPwdModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={pwdSaving}>
              {pwdSaving ? 'Updating...' : 'Update password'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
