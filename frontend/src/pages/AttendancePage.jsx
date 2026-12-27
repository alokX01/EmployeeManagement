import { useEffect, useState } from 'react';
import { Clock, LogIn, LogOut, Plus, Trash2, Home, CheckCircle2, AlertTriangle } from 'lucide-react';
import { attendanceApi, employeeApi } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { StatCard, StatusBadge, Avatar, Modal, Spinner, EmptyState } from '../components/ui.jsx';

function formatTime(dt) {
  return dt ? new Date(dt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';
}

export default function AttendancePage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [statusFilter, setStatusFilter] = useState('All');
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({ total: 0, present: 0, wfh: 0, halfDay: 0, absent: 0, avgHours: 0 });
  const [todayRec, setTodayRec] = useState(null);
  const [linked, setLinked] = useState(true);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    employeeId: '',
    date: new Date().toISOString().slice(0, 10),
    status: 'Present',
    checkIn: '09:30',
    checkOut: '18:00',
    notes: ''
  });

  async function loadAll() {
    setLoading(true);
    try {
      const [listRes, todayRes, empRes] = await Promise.all([
        attendanceApi.list({ month, status: statusFilter }),
        attendanceApi.today(),
        isAdmin ? employeeApi.list() : Promise.resolve({ data: [] })
      ]);
      setRecords(listRes.data || []);
      setSummary(listRes.summary || {});
      setTodayRec(todayRes.data || null);
      setLinked(todayRes.linked !== false);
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
  }, [month, statusFilter]);

  async function handleCheckIn(mode = 'Present') {
    setBusy(true);
    try {
      await attendanceApi.checkIn({ status: mode });
      toast.success(`Checked in (${mode})`);
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckOut() {
    setBusy(true);
    try {
      await attendanceApi.checkOut();
      toast.success('Checked out — working hours calculated');
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleManualSave(e) {
    e.preventDefault();
    try {
      await attendanceApi.save(form);
      toast.success('Attendance record saved');
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleDelete(id) {
    try {
      await attendanceApi.remove(id);
      toast.success('Record deleted');
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Attendance Management</h2>
          <p>Daily check-in/check-out, WFH tracking, and monthly working hours.</p>
        </div>
        {isAdmin && (
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <Plus size={16} />
            Mark Attendance
          </button>
        )}
      </div>

      <div className="checkin-bar">
        <div className="checkin-meta">
          <div className="stat-icon stat-icon-blue">
            <Clock size={18} />
          </div>
          <div>
            <div style={{ fontWeight: 600 }}>Today&apos;s Attendance</div>
            {!linked ? (
              <div className="small-text muted">Link your login to an employee record in Users & Roles to enable self check-in.</div>
            ) : todayRec ? (
              <div className="small-text muted tabular">
                In: <strong>{formatTime(todayRec.checkIn)}</strong> · Out: <strong>{formatTime(todayRec.checkOut)}</strong>
                {todayRec.workingHours ? ` · ${todayRec.workingHours} hrs` : ''}
              </div>
            ) : (
              <div className="small-text muted">You haven&apos;t checked in yet today.</div>
            )}
          </div>
        </div>

        <div className="checkin-actions">
          {linked && !todayRec?.checkIn && (
            <>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => handleCheckIn('Present')}>
                <LogIn size={14} /> Check In (Office)
              </button>
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => handleCheckIn('WFH')}>
                <Home size={14} /> Check In (WFH)
              </button>
            </>
          )}
          {linked && todayRec?.checkIn && !todayRec?.checkOut && (
            <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={handleCheckOut}>
              <LogOut size={14} /> Check Out
            </button>
          )}
          {linked && todayRec?.checkOut && <StatusBadge status={todayRec.status} />}
        </div>
      </div>

      <section className="stats-grid">
        <StatCard label="Present Days" value={summary.present || 0} icon={CheckCircle2} tone="green" />
        <StatCard label="Work From Home" value={summary.wfh || 0} icon={Home} tone="blue" />
        <StatCard label="Half-Day / Absent" value={(summary.halfDay || 0) + (summary.absent || 0)} icon={AlertTriangle} tone="amber" />
        <StatCard label="Avg Working Hours" value={`${summary.avgHours || 0}h`} subtext={`Across ${summary.total || 0} entries`} icon={Clock} tone="slate" />
      </section>

      <section className="card">
        <div className="toolbar">
          <div className="toolbar-filters">
            <input type="month" className="input" style={{ width: 170 }} value={month} onChange={(e) => setMonth(e.target.value)} />
            <select className="select toolbar-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="All">All Statuses</option>
              <option value="Present">Present</option>
              <option value="WFH">WFH</option>
              <option value="Half-Day">Half-Day</option>
              <option value="Absent">Absent</option>
              <option value="On Leave">On Leave</option>
            </select>
          </div>
          <span className="muted small-text tabular">{records.length} record(s)</span>
        </div>

        {loading ? (
          <Spinner label="Loading attendance..." />
        ) : records.length === 0 ? (
          <EmptyState icon={Clock} title="No attendance records" description="No attendance logged for the selected month and filter." />
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Employee</th>
                  <th>Check In</th>
                  <th>Check Out</th>
                  <th>Hours</th>
                  <th>Status</th>
                  <th>Notes</th>
                  {isAdmin && <th style={{ textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {records.map((rec) => (
                  <tr key={rec._id}>
                    <td className="tabular">{rec.date}</td>
                    <td>
                      <div className="cell-user">
                        <Avatar name={rec.employeeId?.name || '?'} size="sm" />
                        <div className="cell-user-text">
                          <span style={{ fontWeight: 500 }}>{rec.employeeId?.name || 'Unknown'}</span>
                          <span className="cell-sub">{rec.employeeId?.department || ''}</span>
                        </div>
                      </div>
                    </td>
                    <td className="tabular">{formatTime(rec.checkIn)}</td>
                    <td className="tabular">{formatTime(rec.checkOut)}</td>
                    <td className="tabular">{rec.workingHours ? `${rec.workingHours}h` : '—'}</td>
                    <td><StatusBadge status={rec.status} /></td>
                    <td className="muted small-text">{rec.notes || '—'}</td>
                    {isAdmin && (
                      <td style={{ textAlign: 'right' }}>
                        <button type="button" className="icon-btn" style={{ color: 'var(--danger)' }} onClick={() => handleDelete(rec._id)}>
                          <Trash2 size={14} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Mark / Update Attendance" width={480}>
        <form onSubmit={handleManualSave} className="stack-form">
          <label className="field">
            <span>Employee *</span>
            <select required value={form.employeeId} onChange={(e) => setForm((f) => ({ ...f, employeeId: e.target.value }))}>
              <option value="">Select employee</option>
              {employees.map((e) => (
                <option key={e._id} value={e._id}>{e.name} ({e.department})</option>
              ))}
            </select>
          </label>
          <div className="form-grid">
            <label className="field">
              <span>Date *</span>
              <input type="date" required value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} />
            </label>
            <label className="field">
              <span>Status *</span>
              <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                <option>Present</option>
                <option>WFH</option>
                <option>Half-Day</option>
                <option>Absent</option>
                <option>On Leave</option>
              </select>
            </label>
            <label className="field">
              <span>Check In</span>
              <input type="time" value={form.checkIn} onChange={(e) => setForm((f) => ({ ...f, checkIn: e.target.value }))} />
            </label>
            <label className="field">
              <span>Check Out</span>
              <input type="time" value={form.checkOut} onChange={(e) => setForm((f) => ({ ...f, checkOut: e.target.value }))} />
            </label>
          </div>
          <label className="field">
            <span>Notes</span>
            <input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Optional regularization note" />
          </label>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Attendance</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
