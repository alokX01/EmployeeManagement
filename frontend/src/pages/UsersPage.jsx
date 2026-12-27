import { useEffect, useState } from 'react';
import { Plus, Pencil, ShieldCheck } from 'lucide-react';
import { authApi, employeeApi } from '../api.js';
import { ROLE_LABELS, useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Avatar, Modal, StatusBadge, Spinner, EmptyState } from '../components/ui.jsx';

const BLANK_FORM = {
  name: '',
  email: '',
  password: '',
  role: 'employee',
  employeeId: '',
  isActive: true
};

export default function UsersPage() {
  const { user: currentUser, isSuperAdmin } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(BLANK_FORM);
  const [saving, setSaving] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const [uRes, eRes] = await Promise.all([authApi.listUsers(), employeeApi.list()]);
      setUsers(uRes.data || []);
      setEmployees(eRes.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function openCreate() {
    setEditing(null);
    setForm(BLANK_FORM);
    setModalOpen(true);
  }

  function openEdit(account) {
    setEditing(account);
    setForm({
      name: account.name,
      email: account.email,
      password: '',
      role: account.role,
      employeeId: account.employeeId?._id || '',
      isActive: account.isActive
    });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const payload = {
          name: form.name,
          role: form.role,
          employeeId: form.employeeId || null,
          isActive: form.isActive
        };
        if (form.password.trim()) payload.password = form.password;
        await authApi.updateUser(editing._id, payload);
        toast.success('User account updated');
      } else {
        await authApi.createUser({
          name: form.name,
          email: form.email,
          password: form.password,
          role: form.role,
          employeeId: form.employeeId || null
        });
        toast.success('User account created');
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>User Accounts & Roles</h2>
          <p>Manage sign-in access and role-based permissions across your company.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} />
          Create Account
        </button>
      </div>

      <section className="card">
        {loading ? (
          <Spinner label="Loading accounts..." />
        ) : users.length === 0 ? (
          <EmptyState icon={ShieldCheck} title="No accounts found" description="Create your first user account to grant HRMS access." />
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Linked Employee</th>
                  <th>Last Login</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((acct) => (
                  <tr key={acct._id}>
                    <td>
                      <div className="cell-user">
                        <Avatar name={acct.name} size="sm" />
                        <div className="cell-user-text">
                          <span style={{ fontWeight: 500 }}>
                            {acct.name}
                            {acct._id === currentUser?._id && <span className="muted small-text"> (you)</span>}
                          </span>
                          <span className="cell-sub">{acct.email}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`role-chip role-${acct.role}`}>{ROLE_LABELS[acct.role] || acct.role}</span>
                    </td>
                    <td>
                      {acct.employeeId ? (
                        <div>
                          <div>{acct.employeeId.name}</div>
                          <div className="cell-sub">{acct.employeeId.department}</div>
                        </div>
                      ) : (
                        <span className="muted">Not linked</span>
                      )}
                    </td>
                    <td className="tabular muted">
                      {acct.lastLoginAt
                        ? new Date(acct.lastLoginAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                        : 'Never'}
                    </td>
                    <td><StatusBadge status={acct.isActive ? 'Active' : 'Deactivated'} /></td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="icon-btn"
                        title="Edit user"
                        onClick={() => openEdit(acct)}
                        disabled={!isSuperAdmin && acct.role === 'super_admin'}
                      >
                        <Pencil size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit User Account' : 'Create User Account'}
        subtitle="Assign role permissions and optionally link to an employee record"
        width={520}
      >
        <form onSubmit={handleSubmit} className="stack-form">
          <label className="field">
            <span>Full Name</span>
            <input
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </label>
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              required
              disabled={Boolean(editing)}
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
          </label>
          <label className="field">
            <span>{editing ? 'Reset Password (leave blank to keep current)' : 'Initial Password'}</span>
            <input
              type="password"
              required={!editing}
              minLength={8}
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              placeholder="Minimum 8 characters"
            />
          </label>
          <div className="form-grid">
            <label className="field">
              <span>Role</span>
              <select
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                disabled={editing?._id === currentUser?._id}
              >
                {isSuperAdmin && <option value="super_admin">Super Admin</option>}
                <option value="hr_admin">HR Admin</option>
                <option value="manager">Manager</option>
                <option value="employee">Employee</option>
              </select>
            </label>
            <label className="field">
              <span>Linked Employee</span>
              <select
                value={form.employeeId}
                onChange={(e) => setForm((f) => ({ ...f, employeeId: e.target.value }))}
              >
                <option value="">None</option>
                {employees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.name} ({emp.department})
                  </option>
                ))}
              </select>
            </label>
          </div>
          {editing && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.isActive}
                disabled={editing._id === currentUser?._id}
                onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
              />
              Account is active and can sign in
            </label>
          )}
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Account'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
