import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  Mail,
  Phone,
  Building2,
  Briefcase,
  Calendar,
  MapPin,
  Users,
  FileText,
  ExternalLink,
  CheckSquare
} from 'lucide-react';
import { employeeApi, departmentApi } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  Avatar,
  StatusBadge,
  Modal,
  Drawer,
  ConfirmDialog,
  EmptyState,
  Spinner
} from '../components/ui.jsx';

const BLANK_EMPLOYEE = {
  name: '',
  email: '',
  phoneNumber: '',
  employeeCode: '',
  department: '',
  departmentId: '',
  designation: '',
  reportingManagerId: '',
  employmentType: 'Full-time',
  workLocation: '',
  joiningDate: '',
  status: 'Active',
  address: '',
  emergencyContact: { name: '', phone: '', relation: '' }
};

function dateInput(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : '';
}

function displayDate(value) {
  return value
    ? new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '—';
}

export default function EmployeesPage() {
  const { canManageEmployees } = useAuth();
  const toast = useToast();

  const [employees, setEmployees] = useState([]);
  const [deptRecords, setDeptRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [form, setForm] = useState(BLANK_EMPLOYEE);
  const [saving, setSaving] = useState(false);

  const [viewing, setViewing] = useState(null);
  const [drawerTab, setDrawerTab] = useState('overview');
  const [newTask, setNewTask] = useState('');
  const [docForm, setDocForm] = useState({ title: '', category: 'Contract', url: '' });

  const [deleting, setDeleting] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const [empRes, deptRes] = await Promise.all([
        employeeApi.list(),
        departmentApi.list().catch(() => ({ data: [] }))
      ]);
      setEmployees(empRes.data || []);
      setDeptRecords(deptRes.data || []);
      if (viewing) {
        const refreshed = (empRes.data || []).find((e) => e._id === viewing._id);
        if (refreshed) setViewing(refreshed);
      }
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

  const departments = useMemo(() => {
    const names = new Set([
      ...employees.map((e) => e.department).filter(Boolean),
      ...deptRecords.map((d) => d.name).filter(Boolean)
    ]);
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [employees, deptRecords]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return employees.filter((emp) => {
      const matchesQuery = !query || [
        emp.name,
        emp.email,
        emp.department,
        emp.designation,
        emp.phoneNumber,
        emp.employeeCode || ''
      ]
        .join(' ')
        .toLowerCase()
        .includes(query);
      const matchesStatus = statusFilter === 'All' || emp.status === statusFilter;
      const matchesDept = departmentFilter === 'All' || emp.department === departmentFilter;
      return matchesQuery && matchesStatus && matchesDept;
    });
  }, [employees, search, statusFilter, departmentFilter]);

  function openAdd() {
    setEditingId('');
    setForm(BLANK_EMPLOYEE);
    setFormOpen(true);
  }

  function openEdit(employee) {
    setEditingId(employee._id);
    setForm({
      name: employee.name,
      email: employee.email,
      phoneNumber: employee.phoneNumber,
      employeeCode: employee.employeeCode || '',
      department: employee.department,
      departmentId: employee.departmentId?._id || employee.departmentId || '',
      designation: employee.designation,
      reportingManagerId: employee.reportingManagerId?._id || employee.reportingManagerId || '',
      employmentType: employee.employmentType || 'Full-time',
      workLocation: employee.workLocation || '',
      joiningDate: dateInput(employee.joiningDate),
      status: employee.status,
      address: employee.address || '',
      emergencyContact: {
        name: employee.emergencyContact?.name || '',
        phone: employee.emergencyContact?.phone || '',
        relation: employee.emergencyContact?.relation || ''
      }
    });
    setFormOpen(true);
  }

  function handleChange(e) {
    const { name, value } = e.target;
    if (name === 'departmentId') {
      const found = deptRecords.find((d) => d._id === value);
      setForm((curr) => ({
        ...curr,
        departmentId: value,
        department: found ? found.name : curr.department
      }));
      return;
    }
    if (name.startsWith('ec_')) {
      const key = name.slice(3);
      setForm((curr) => ({ ...curr, emergencyContact: { ...curr.emergencyContact, [key]: value } }));
      return;
    }
    setForm((curr) => ({ ...curr, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await employeeApi.update(editingId, form);
        toast.success('Employee updated successfully');
      } else {
        await employeeApi.create(form);
        toast.success('Employee added with onboarding checklist');
      }
      setFormOpen(false);
      setEditingId('');
      setForm(BLANK_EMPLOYEE);
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await employeeApi.remove(deleting._id);
      toast.success(`${deleting.name} removed`);
      if (viewing?._id === deleting._id) setViewing(null);
      setDeleting(null);
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleteLoading(false);
    }
  }

  async function handleChecklist(type, action, payload = {}) {
    if (!viewing) return;
    try {
      const res = await employeeApi.checklist(viewing._id, { type, action, ...payload });
      setViewing(res.data);
      setEmployees((prev) => prev.map((e) => (e._id === res.data._id ? res.data : e)));
      if (action === 'add') setNewTask('');
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleAddDoc(e) {
    e.preventDefault();
    if (!viewing) return;
    try {
      const res = await employeeApi.addDocument(viewing._id, docForm);
      setViewing(res.data);
      setEmployees((prev) => prev.map((emp) => (emp._id === res.data._id ? res.data : emp)));
      setDocForm({ title: '', category: 'Contract', url: '' });
      toast.success('Document link added');
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleRemoveDoc(docId) {
    if (!viewing) return;
    try {
      const res = await employeeApi.removeDocument(viewing._id, docId);
      setViewing(res.data);
      toast.success('Document removed');
    } catch (err) {
      toast.error(err.message);
    }
  }

  const checklistKey = drawerTab === 'offboarding' ? 'offboardingChecklist' : 'onboardingChecklist';
  const checklistItems = viewing?.[checklistKey] || [];
  const completedCount = checklistItems.filter((i) => i.completed).length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Employees</h2>
          <p>{employees.length} total records in the company directory</p>
        </div>
        {canManageEmployees && (
          <button type="button" className="btn btn-primary" onClick={openAdd}>
            <Plus size={16} />
            Add Employee
          </button>
        )}
      </div>

      <section className="card">
        <div className="toolbar">
          <div className="toolbar-filters">
            <div className="input-icon-wrap toolbar-search">
              <Search size={15} />
              <input
                className="input"
                placeholder="Search name, email, ID, department..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search employees"
              />
            </div>

            <select
              className="select toolbar-select"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              aria-label="Filter by department"
            >
              <option value="All">All Departments</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>

            <select
              className="select toolbar-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Onboarding">Onboarding</option>
              <option value="On Leave">On Leave</option>
              <option value="Inactive">Inactive</option>
              <option value="Terminated">Terminated</option>
            </select>
          </div>

          <span className="muted small-text tabular">
            Showing {filtered.length} of {employees.length}
          </span>
        </div>

        {loading ? (
          <Spinner label="Loading employees..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No employees found"
            description={
              employees.length === 0
                ? 'Start building your company directory by adding your first employee.'
                : 'Try adjusting your search or filter criteria.'
            }
            action={
              canManageEmployees && employees.length === 0 ? (
                <button type="button" className="btn btn-primary" onClick={openAdd}>
                  <Plus size={16} />
                  Add Employee
                </button>
              ) : null
            }
          />
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Designation</th>
                  <th>Manager</th>
                  <th>Joined</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((emp) => (
                  <tr key={emp._id}>
                    <td>
                      <div className="cell-user">
                        <Avatar name={emp.name} size="md" />
                        <div className="cell-user-text">
                          <button
                            type="button"
                            className="link-btn"
                            onClick={() => {
                              setViewing(emp);
                              setDrawerTab('overview');
                            }}
                          >
                            {emp.name}
                          </button>
                          <span className="cell-sub">
                            {emp.employeeCode ? `${emp.employeeCode} · ` : ''}{emp.email}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td>{emp.department}</td>
                    <td>
                      <div>{emp.designation}</div>
                      <div className="cell-sub">{emp.employmentType || 'Full-time'}</div>
                    </td>
                    <td className="muted">
                      {emp.reportingManagerId?.name || '—'}
                    </td>
                    <td className="tabular">{displayDate(emp.joiningDate)}</td>
                    <td><StatusBadge status={emp.status} /></td>
                    <td>
                      <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="icon-btn"
                          title="View profile"
                          onClick={() => {
                            setViewing(emp);
                            setDrawerTab('overview');
                          }}
                        >
                          <Eye size={16} />
                        </button>
                        {canManageEmployees && (
                          <>
                            <button
                              type="button"
                              className="icon-btn"
                              title="Edit employee"
                              onClick={() => openEdit(emp)}
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              style={{ color: 'var(--danger)' }}
                              title="Delete employee"
                              onClick={() => setDeleting(emp)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Employee' : 'Add New Employee'}
        subtitle="Core profile, reporting hierarchy, and employment details"
        width={680}
      >
        <form onSubmit={handleSubmit} className="form-grid">
          <label className="field">
            <span>Full Name *</span>
            <input name="name" value={form.name} onChange={handleChange} required minLength={2} placeholder="Jane Doe" />
          </label>
          <label className="field">
            <span>Work Email *</span>
            <input name="email" type="email" value={form.email} onChange={handleChange} required placeholder="jane@company.com" />
          </label>
          <label className="field">
            <span>Phone Number *</span>
            <input name="phoneNumber" type="tel" value={form.phoneNumber} onChange={handleChange} required placeholder="+91 98765 43210" />
          </label>
          <label className="field">
            <span>Employee ID / Code</span>
            <input name="employeeCode" value={form.employeeCode} onChange={handleChange} placeholder="EMP-001" />
          </label>
          {deptRecords.length > 0 && (
            <label className="field">
              <span>Select Department</span>
              <select name="departmentId" value={form.departmentId} onChange={handleChange}>
                <option value="">Custom / Manual entry</option>
                {deptRecords.map((d) => (
                  <option key={d._id} value={d._id}>{d.name}</option>
                ))}
              </select>
            </label>
          )}
          <label className="field">
            <span>Department Name *</span>
            <input name="department" value={form.department} onChange={handleChange} required placeholder="Engineering" />
          </label>
          <label className="field">
            <span>Designation *</span>
            <input name="designation" value={form.designation} onChange={handleChange} required placeholder="Software Engineer" />
          </label>
          <label className="field">
            <span>Reporting Manager</span>
            <select name="reportingManagerId" value={form.reportingManagerId} onChange={handleChange}>
              <option value="">None</option>
              {employees
                .filter((e) => e._id !== editingId)
                .map((e) => (
                  <option key={e._id} value={e._id}>{e.name} — {e.designation}</option>
                ))}
            </select>
          </label>
          <label className="field">
            <span>Employment Type</span>
            <select name="employmentType" value={form.employmentType} onChange={handleChange}>
              <option>Full-time</option>
              <option>Part-time</option>
              <option>Contract</option>
              <option>Intern</option>
            </select>
          </label>
          <label className="field">
            <span>Work Location</span>
            <input name="workLocation" value={form.workLocation} onChange={handleChange} placeholder="Bengaluru / Remote" />
          </label>
          <label className="field">
            <span>Joining Date *</span>
            <input name="joiningDate" type="date" value={form.joiningDate} onChange={handleChange} required />
          </label>
          <label className="field">
            <span>Status *</span>
            <select name="status" value={form.status} onChange={handleChange}>
              <option value="Active">Active</option>
              <option value="Onboarding">Onboarding</option>
              <option value="On Leave">On Leave</option>
              <option value="Inactive">Inactive</option>
              <option value="Terminated">Terminated</option>
            </select>
          </label>
          <label className="field full">
            <span>Address</span>
            <input name="address" value={form.address} onChange={handleChange} placeholder="City, State, Country" />
          </label>
          <label className="field">
            <span>Emergency Contact Name</span>
            <input name="ec_name" value={form.emergencyContact.name} onChange={handleChange} />
          </label>
          <label className="field">
            <span>Emergency Contact Phone</span>
            <input name="ec_phone" value={form.emergencyContact.phone} onChange={handleChange} />
          </label>

          <div className="form-actions full" style={{ marginTop: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Employee'}
            </button>
          </div>
        </form>
      </Modal>

      <Drawer
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title="Employee Profile"
        subtitle={viewing?.employeeCode || 'Directory Record'}
        footer={
          canManageEmployees && viewing ? (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  const target = viewing;
                  setViewing(null);
                  openEdit(target);
                }}
              >
                <Pencil size={15} />
                Edit Profile
              </button>
              <button type="button" className="btn btn-danger" onClick={() => setDeleting(viewing)}>
                <Trash2 size={15} />
                Delete
              </button>
            </>
          ) : null
        }
      >
        {viewing && (
          <>
            <div className="profile-hero">
              <Avatar name={viewing.name} size="lg" />
              <div>
                <h4>{viewing.name}</h4>
                <p className="muted small-text" style={{ marginBottom: 6 }}>
                  {viewing.designation} · {viewing.employmentType || 'Full-time'}
                </p>
                <StatusBadge status={viewing.status} />
              </div>
            </div>

            <div className="tabs">
              {['overview', 'onboarding', 'offboarding', 'documents'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={`tab-btn ${drawerTab === tab ? 'active' : ''}`}
                  onClick={() => setDrawerTab(tab)}
                >
                  {tab[0].toUpperCase() + tab.slice(1)}
                </button>
              ))}
            </div>

            {drawerTab === 'overview' && (
              <div className="detail-list">
                <div className="detail-item"><Mail size={16} /><div><div className="detail-label">Email</div><div className="detail-value">{viewing.email}</div></div></div>
                <div className="detail-item"><Phone size={16} /><div><div className="detail-label">Phone</div><div className="detail-value tabular">{viewing.phoneNumber}</div></div></div>
                <div className="detail-item"><Building2 size={16} /><div><div className="detail-label">Department</div><div className="detail-value">{viewing.department}</div></div></div>
                <div className="detail-item"><Briefcase size={16} /><div><div className="detail-label">Reporting Manager</div><div className="detail-value">{viewing.reportingManagerId?.name || 'Not assigned'}</div></div></div>
                <div className="detail-item"><MapPin size={16} /><div><div className="detail-label">Work Location</div><div className="detail-value">{viewing.workLocation || 'Not specified'}</div></div></div>
                <div className="detail-item"><Calendar size={16} /><div><div className="detail-label">Joining Date</div><div className="detail-value tabular">{displayDate(viewing.joiningDate)}</div></div></div>
                {viewing.emergencyContact?.name && (
                  <div className="detail-item">
                    <Phone size={16} />
                    <div>
                      <div className="detail-label">Emergency Contact</div>
                      <div className="detail-value">{viewing.emergencyContact.name} ({viewing.emergencyContact.phone})</div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {(drawerTab === 'onboarding' || drawerTab === 'offboarding') && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span className="small-text muted tabular">
                    {completedCount} of {checklistItems.length} completed
                  </span>
                  {canManageEmployees && checklistItems.length === 0 && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleChecklist(drawerTab, 'init')}
                    >
                      <CheckSquare size={14} /> Load Default Checklist
                    </button>
                  )}
                </div>
                {checklistItems.length > 0 && (
                  <div className="progress-track" style={{ marginBottom: 14 }}>
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.round((completedCount / checklistItems.length) * 100)}%` }}
                    />
                  </div>
                )}
                <div className="checklist">
                  {checklistItems.map((item) => (
                    <div key={item._id} className={`checklist-row ${item.completed ? 'done' : ''}`}>
                      <label>
                        <input
                          type="checkbox"
                          checked={Boolean(item.completed)}
                          disabled={!canManageEmployees}
                          onChange={() => handleChecklist(drawerTab, 'toggle', { itemId: item._id })}
                        />
                        <span>{item.task}</span>
                      </label>
                      {canManageEmployees && (
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 26, height: 26 }}
                          onClick={() => handleChecklist(drawerTab, 'remove', { itemId: item._id })}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {canManageEmployees && (
                  <form
                    style={{ display: 'flex', gap: 8, marginTop: 12 }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (newTask.trim()) handleChecklist(drawerTab, 'add', { task: newTask });
                    }}
                  >
                    <input
                      className="input"
                      placeholder={`Add ${drawerTab} task...`}
                      value={newTask}
                      onChange={(e) => setNewTask(e.target.value)}
                    />
                    <button type="submit" className="btn btn-secondary btn-sm">Add</button>
                  </form>
                )}
              </div>
            )}

            {drawerTab === 'documents' && (
              <div>
                <div className="detail-list" style={{ marginBottom: 16 }}>
                  {(viewing.documents || []).length === 0 ? (
                    <p className="muted small-text">No documents attached yet.</p>
                  ) : (
                    viewing.documents.map((doc) => (
                      <div key={doc._id} className="detail-item" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                          <FileText size={16} />
                          <div>
                            <div className="detail-value">{doc.title}</div>
                            <div className="detail-label">{doc.category}</div>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <a href={doc.url} target="_blank" rel="noreferrer" className="icon-btn" title="Open link">
                            <ExternalLink size={14} />
                          </a>
                          {canManageEmployees && (
                            <button type="button" className="icon-btn" onClick={() => handleRemoveDoc(doc._id)} title="Remove">
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {canManageEmployees && (
                  <form onSubmit={handleAddDoc} className="stack-form">
                    <label className="field">
                      <span>Document Title</span>
                      <input required value={docForm.title} onChange={(e) => setDocForm((d) => ({ ...d, title: e.target.value }))} placeholder="Signed Offer Letter" />
                    </label>
                    <label className="field">
                      <span>Category</span>
                      <select value={docForm.category} onChange={(e) => setDocForm((d) => ({ ...d, category: e.target.value }))}>
                        <option>Offer Letter</option>
                        <option>Contract</option>
                        <option>ID Proof</option>
                        <option>Tax</option>
                        <option>Certificate</option>
                        <option>Policy</option>
                        <option>Other</option>
                      </select>
                    </label>
                    <label className="field">
                      <span>Document URL</span>
                      <input required type="url" value={docForm.url} onChange={(e) => setDocForm((d) => ({ ...d, url: e.target.value }))} placeholder="https://drive.google.com/..." />
                    </label>
                    <button type="submit" className="btn btn-primary btn-sm">Attach Document Link</button>
                  </form>
                )}
              </div>
            )}
          </>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete Employee"
        message={`Are you sure you want to permanently remove ${deleting?.name || 'this employee'} from the directory?`}
        confirmLabel="Delete Employee"
        danger
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
