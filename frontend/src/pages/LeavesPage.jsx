import { useEffect, useMemo, useState } from 'react';
import { Plus, CalendarDays, Check, X, Ban } from 'lucide-react';
import { leaveApi, employeeApi } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { StatusBadge, Avatar, Modal, Spinner, EmptyState } from '../components/ui.jsx';

const LEAVE_TYPES = ['Casual', 'Sick', 'Paid', 'Earned', 'Unpaid'];

export default function LeavesPage() {
  const { isAdmin, isManager, user } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState('requests');
  const [requests, setRequests] = useState([]);
  const [balance, setBalance] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    employeeId: '',
    type: 'Casual',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    halfDay: false,
    reason: ''
  });

  async function loadAll() {
    setLoading(true);
    try {
      const [reqRes, balRes, empRes] = await Promise.all([
        leaveApi.list({ status: statusFilter }),
        leaveApi.balances().catch(() => ({ data: null })),
        isAdmin ? employeeApi.list() : Promise.resolve({ data: [] })
      ]);
      setRequests(reqRes.data || []);
      setBalance(balRes.data || null);
      setEmployees(empRes.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  async function handleApply(e) {
    e.preventDefault();
    try {
      await leaveApi.apply(form);
      toast.success('Leave application submitted');
      setModalOpen(false);
      setForm((f) => ({ ...f, reason: '', halfDay: false }));
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleReview(id, decision) {
    try {
      await leaveApi.review(id, { decision });
      toast.success(`Request ${decision.toLowerCase()}`);
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  const calendarData = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    const firstDay = new Date(y, m - 1, 1).getDay();
    const totalDays = new Date(y, m, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i += 1) cells.push(null);
    for (let d = 1; d <= totalDays; d += 1) {
      const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const items = requests.filter(
        (r) => !['Rejected', 'Cancelled'].includes(r.status) && r.startDate <= iso && r.endDate >= iso
      );
      cells.push({ day: d, iso, items });
    }
    return cells;
  }, [month, requests]);

  const ownEmpId = user?.employeeId?._id || user?.employeeId;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Leave Management</h2>
          <p>Leave balances, applications, Manager → HR approval workflow, and calendar.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <Plus size={16} />
          Apply for Leave
        </button>
      </div>

      {balance?.balances && (
        <section className="balance-grid">
          {LEAVE_TYPES.map((type) => {
            const slot = balance.balances[type] || { allocated: 0, used: 0 };
            const remaining = Math.max(0, slot.allocated - slot.used);
            return (
              <div key={type} className="balance-card">
                <div className="balance-type">{type}</div>
                <div className="balance-num tabular">{type === 'Unpaid' ? slot.used : remaining}</div>
                <div className="small-text muted tabular">
                  {type === 'Unpaid' ? 'days taken this year' : `left of ${slot.allocated} (${slot.used} used)`}
                </div>
              </div>
            );
          })}
        </section>
      )}

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'requests' ? 'active' : ''}`} onClick={() => setTab('requests')}>
          Leave Requests ({requests.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'calendar' ? 'active' : ''}`} onClick={() => setTab('calendar')}>
          <CalendarDays size={14} style={{ marginRight: 6, verticalAlign: -2 }} />
          Leave Calendar
        </button>
      </div>

      {loading ? (
        <Spinner label="Loading leaves..." />
      ) : tab === 'requests' ? (
        <section className="card">
          <div className="toolbar">
            <select className="select toolbar-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="All">All Statuses</option>
              <option value="Pending Manager">Pending Manager</option>
              <option value="Pending HR">Pending HR</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="Cancelled">Cancelled</option>
            </select>
            <span className="muted small-text tabular">{requests.length} request(s)</span>
          </div>
          {requests.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No leave requests" description="Submitted leave applications will appear here." />
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Type</th>
                    <th>Dates</th>
                    <th>Days</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((r) => {
                    const isMine = r.employeeId?._id === ownEmpId;
                    const canApprove =
                      (r.status === 'Pending Manager' && (isAdmin || (isManager && !isMine))) ||
                      (r.status === 'Pending HR' && isAdmin);
                    const canCancel = (isMine || isAdmin) && ['Pending Manager', 'Pending HR'].includes(r.status);
                    return (
                      <tr key={r._id}>
                        <td>
                          <div className="cell-user">
                            <Avatar name={r.employeeId?.name || '?'} size="sm" />
                            <div className="cell-user-text">
                              <span style={{ fontWeight: 500 }}>{r.employeeId?.name || 'Unknown'}</span>
                              <span className="cell-sub">{r.employeeId?.department || ''}</span>
                            </div>
                          </div>
                        </td>
                        <td>{r.type}</td>
                        <td className="tabular">{r.startDate} → {r.endDate}</td>
                        <td className="tabular">{r.days}</td>
                        <td className="muted small-text" style={{ maxWidth: 220 }}>{r.reason}</td>
                        <td><StatusBadge status={r.status} /></td>
                        <td>
                          <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                            {canApprove && (
                              <>
                                <button type="button" className="icon-btn" style={{ color: 'var(--success)' }} title="Approve" onClick={() => handleReview(r._id, 'Approved')}>
                                  <Check size={16} />
                                </button>
                                <button type="button" className="icon-btn" style={{ color: 'var(--danger)' }} title="Reject" onClick={() => handleReview(r._id, 'Rejected')}>
                                  <X size={16} />
                                </button>
                              </>
                            )}
                            {canCancel && (
                              <button type="button" className="icon-btn" title="Cancel request" onClick={() => handleReview(r._id, 'Cancelled')}>
                                <Ban size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <section className="card">
          <div className="toolbar">
            <input type="month" className="input" style={{ width: 170 }} value={month} onChange={(e) => setMonth(e.target.value)} />
            <div style={{ display: 'flex', gap: 10 }} className="small-text muted">
              <span><strong style={{ color: 'var(--success)' }}>■</strong> Approved</span>
              <span><strong style={{ color: 'var(--warning)' }}>■</strong> Pending</span>
            </div>
          </div>
          <div className="calendar-grid">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="calendar-head">{d}</div>
            ))}
            {calendarData.map((cell, idx) =>
              cell ? (
                <div key={cell.iso} className="calendar-cell">
                  <div className="calendar-day-num">{cell.day}</div>
                  {cell.items.slice(0, 3).map((item) => (
                    <div
                      key={item._id}
                      className={`calendar-event ${item.status === 'Approved' ? 'approved' : 'pending'}`}
                      title={`${item.employeeId?.name} — ${item.type} (${item.status})`}
                    >
                      {item.employeeId?.name?.split(' ')[0]} · {item.type}
                    </div>
                  ))}
                  {cell.items.length > 3 && <div className="small-text muted">+{cell.items.length - 3} more</div>}
                </div>
              ) : (
                <div key={`empty-${idx}`} className="calendar-cell empty" />
              )
            )}
          </div>
        </section>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Apply for Leave" width={480}>
        <form onSubmit={handleApply} className="stack-form">
          {isAdmin && employees.length > 0 && (
            <label className="field">
              <span>Employee (defaults to your linked record)</span>
              <select value={form.employeeId} onChange={(e) => setForm((f) => ({ ...f, employeeId: e.target.value }))}>
                <option value="">Self</option>
                {employees.map((e) => (
                  <option key={e._id} value={e._id}>{e.name} ({e.department})</option>
                ))}
              </select>
            </label>
          )}
          <label className="field">
            <span>Leave Type *</span>
            <select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
              {LEAVE_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          <div className="form-grid">
            <label className="field">
              <span>Start Date *</span>
              <input type="date" required value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} />
            </label>
            <label className="field">
              <span>End Date *</span>
              <input type="date" required value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} />
            </label>
          </div>
          {form.startDate === form.endDate && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
              <input type="checkbox" checked={form.halfDay} onChange={(e) => setForm((f) => ({ ...f, halfDay: e.target.checked }))} />
              Half-day leave (0.5 day)
            </label>
          )}
          <label className="field">
            <span>Reason *</span>
            <textarea rows={3} required value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} placeholder="Brief reason for leave..." />
          </label>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Submit Request</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
