import { useEffect, useState } from 'react';
import { Plus, Building2, Pencil, Trash2, Users, GitBranch } from 'lucide-react';
import { departmentApi, employeeApi } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Avatar, Modal, ConfirmDialog, EmptyState, Spinner, StatusBadge } from '../components/ui.jsx';

const BLANK = { name: '', code: '', description: '', headId: '', parentDepartmentId: '' };

function OrgBranch({ employee, allEmployees }) {
  const reports = allEmployees.filter(
    (e) => (e.reportingManagerId?._id || e.reportingManagerId) === employee._id
  );
  return (
    <div>
      <div className="org-node">
        <div className="cell-user">
          <Avatar name={employee.name} size="sm" />
          <div className="cell-user-text">
            <span style={{ fontWeight: 600 }}>{employee.name}</span>
            <span className="cell-sub">{employee.designation} · {employee.department}</span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {reports.length > 0 && <span className="muted small-text">{reports.length} direct report{reports.length > 1 ? 's' : ''}</span>}
          <StatusBadge status={employee.status} />
        </div>
      </div>
      {reports.length > 0 && (
        <div className="org-children">
          {reports.map((child) => (
            <OrgBranch key={child._id} employee={child} allEmployees={allEmployees} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function DepartmentsPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState('list');
  const [departments, setDepartments] = useState([]);
  const [legacy, setLegacy] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(BLANK);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);

  async function loadAll() {
    setLoading(true);
    try {
      const [dRes, eRes] = await Promise.all([departmentApi.list(), employeeApi.list()]);
      setDepartments(dRes.data || []);
      setLegacy(dRes.legacyDepartments || []);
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

  function openCreate(prefillName = '') {
    setEditing(null);
    setForm({ ...BLANK, name: prefillName });
    setModalOpen(true);
  }

  function openEdit(dept) {
    setEditing(dept);
    setForm({
      name: dept.name,
      code: dept.code || '',
      description: dept.description || '',
      headId: dept.headId?._id || '',
      parentDepartmentId: dept.parentDepartmentId?._id || ''
    });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await departmentApi.update(editing._id, form);
        toast.success('Department updated');
      } else {
        await departmentApi.create(form);
        toast.success('Department created and matching employees linked');
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await departmentApi.remove(deleting._id);
      toast.success('Department deleted');
      setDeleting(null);
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  const rootEmployees = employees.filter(
    (emp) => !emp.reportingManagerId || !employees.some((p) => p._id === (emp.reportingManagerId?._id || emp.reportingManagerId))
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Departments & Organization Structure</h2>
          <p>Manage departments, heads, and company-wide reporting hierarchy.</p>
        </div>
        {isAdmin && (
          <button type="button" className="btn btn-primary" onClick={() => openCreate('')}>
            <Plus size={16} />
            Add Department
          </button>
        )}
      </div>

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'list' ? 'active' : ''}`} onClick={() => setTab('list')}>
          <Building2 size={14} style={{ marginRight: 6, verticalAlign: -2 }} />
          Departments ({departments.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'org' ? 'active' : ''}`} onClick={() => setTab('org')}>
          <GitBranch size={14} style={{ marginRight: 6, verticalAlign: -2 }} />
          Org Chart
        </button>
      </div>

      {loading ? (
        <Spinner label="Loading organization structure..." />
      ) : tab === 'list' ? (
        <>
          {isAdmin && legacy.length > 0 && (
            <div className="auth-notice" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <span>
                Found existing employee department names not yet created as structured departments:{' '}
                <strong>{legacy.map((l) => `${l.name} (${l.employeeCount})`).join(', ')}</strong>
              </span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {legacy.map((l) => (
                  <button
                    key={l.name}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => openCreate(l.name)}
                  >
                    + Create {l.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {departments.length === 0 ? (
            <section className="card">
              <EmptyState
                icon={Building2}
                title="No structured departments yet"
                description="Create departments to organize employees, assign heads, and build your org chart."
                action={isAdmin ? (
                  <button type="button" className="btn btn-primary" onClick={() => openCreate('')}>
                    <Plus size={16} /> Add Department
                  </button>
                ) : null}
              />
            </section>
          ) : (
            <div className="dept-grid">
              {departments.map((dept) => (
                <div key={dept._id} className="dept-card">
                  <div className="dept-card-head">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <h3 style={{ margin: 0, fontSize: 16 }}>{dept.name}</h3>
                        {dept.code && <span className="dept-code">{dept.code}</span>}
                      </div>
                      {dept.parentDepartmentId && (
                        <div className="muted small-text">Under {dept.parentDepartmentId.name}</div>
                      )}
                    </div>
                    {isAdmin && (
                      <div style={{ display: 'flex', gap: 2 }}>
                        <button type="button" className="icon-btn" onClick={() => openEdit(dept)} title="Edit">
                          <Pencil size={14} />
                        </button>
                        <button type="button" className="icon-btn" style={{ color: 'var(--danger)' }} onClick={() => setDeleting(dept)} title="Delete">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  {dept.description && <p className="muted small-text" style={{ margin: 0 }}>{dept.description}</p>}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Users size={15} className="muted" />
                      <span className="tabular" style={{ fontWeight: 600 }}>{dept.employeeCount}</span>
                      <span className="muted small-text">employees ({dept.activeCount} active)</span>
                    </div>
                    {dept.headId && (
                      <span className="small-text muted" title={`Head: ${dept.headId.name}`}>
                        Head: <strong>{dept.headId.name.split(' ')[0]}</strong>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <section className="card">
          <div className="card-header">
            <h3>Reporting Hierarchy</h3>
            <span className="muted small-text">Assign reporting managers in Employee Edit to build tiers</span>
          </div>
          <div className="card-body">
            {rootEmployees.length === 0 ? (
              <p className="muted">No active employees found.</p>
            ) : (
              <div className="org-tree">
                {rootEmployees.map((emp) => (
                  <OrgBranch key={emp._id} employee={emp} allEmployees={employees} />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Department' : 'Create Department'}
        width={480}
      >
        <form onSubmit={handleSubmit} className="stack-form">
          <div className="form-grid">
            <label className="field">
              <span>Department Name *</span>
              <input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Engineering" />
            </label>
            <label className="field">
              <span>Code</span>
              <input value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} placeholder="ENG" />
            </label>
          </div>
          <label className="field">
            <span>Description</span>
            <textarea rows={3} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Department responsibilities..." />
          </label>
          <div className="form-grid">
            <label className="field">
              <span>Department Head</span>
              <select value={form.headId} onChange={(e) => setForm((f) => ({ ...f, headId: e.target.value }))}>
                <option value="">Not assigned</option>
                {employees.map((e) => (
                  <option key={e._id} value={e._id}>{e.name}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Parent Department</span>
              <select value={form.parentDepartmentId} onChange={(e) => setForm((f) => ({ ...f, parentDepartmentId: e.target.value }))}>
                <option value="">Top-level</option>
                {departments.filter((d) => d._id !== editing?._id).map((d) => (
                  <option key={d._id} value={d._id}>{d.name}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Department'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete Department"
        message={`Delete ${deleting?.name}? Assigned employees will remain in the directory with their department text intact.`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
