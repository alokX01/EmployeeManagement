import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  Building2,
  UserPlus,
  ArrowRight,
  ShieldCheck,
  Clock,
  CalendarDays,
  Wallet
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import { dashboardApi } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { StatCard, Avatar, StatusBadge, Spinner } from '../components/ui.jsx';

const PIE_COLORS = ['#1754a5', '#d97706', '#0f766e', '#64748b'];

function formatDate(val) {
  return val ? new Date(val).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
}

export default function DashboardPage() {
  const { user, roleLabel, isAdmin } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await dashboardApi.summary();
        if (active) {
          setSummary(res.data);
          setError('');
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  if (loading) return <Spinner label="Loading workspace overview..." />;
  if (error) return <div className="auth-error" role="alert">{error}</div>;
  if (!summary) return null;

  const activeRate = summary.totalEmployees > 0
    ? Math.round((summary.activeEmployees / summary.totalEmployees) * 100)
    : 0;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Welcome back, {user?.name?.split(' ')[0]}</h2>
          <p>Here is a live snapshot of your workforce from the database ({roleLabel} view).</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link to="/employees" className="btn btn-primary">
            <Users size={16} />
            Open Directory
          </Link>
        </div>
      </div>

      <section className="stats-grid">
        <StatCard
          label="Total Employees"
          value={summary.totalEmployees}
          subtext={`${summary.inactiveEmployees} inactive`}
          icon={Users}
          tone="blue"
        />
        <StatCard
          label="Active Workforce"
          value={summary.activeEmployees}
          subtext={`${activeRate}% of total headcount`}
          icon={UserCheck}
          tone="green"
        />
        <StatCard
          label="Departments"
          value={summary.departmentsCount}
          subtext="Across active records"
          icon={Building2}
          tone="slate"
        />
        <StatCard
          label="Joined (Last 30 Days)"
          value={summary.recentJoinersCount}
          subtext="New onboarding activity"
          icon={UserPlus}
          tone="amber"
        />
      </section>

      <section className="charts-grid">
        <div className="card">
          <div className="card-header">
            <h3>Headcount by Department</h3>
            <span className="muted small-text">{summary.departmentsCount} departments</span>
          </div>
          <div className="card-body">
            {summary.byDepartment.length === 0 ? (
              <p className="muted">No department data available yet.</p>
            ) : (
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.byDepartment} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e5ea" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#4e5d73' }} axisLine={{ stroke: '#e2e5ea' }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#4e5d73' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ borderRadius: 6, border: '1px solid #e2e5ea', fontSize: 13 }}
                      cursor={{ fill: '#f1f4f8' }}
                    />
                    <Bar dataKey="count" name="Employees" fill="#1754a5" radius={[4, 4, 0, 0]} maxBarSize={44} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Employment Status</h3>
            <span className="muted small-text">Live breakdown</span>
          </div>
          <div className="card-body">
            {summary.byStatus.length === 0 ? (
              <p className="muted">No employees added yet.</p>
            ) : (
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.byStatus}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="46%"
                      innerRadius={56}
                      outerRadius={86}
                      paddingAngle={2}
                    >
                      {summary.byStatus.map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 6, border: '1px solid #e2e5ea', fontSize: 13 }} />
                    <Legend verticalAlign="bottom" height={28} iconType="circle" wrapperStyle={{ fontSize: 12.5 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="dashboard-bottom-grid">
        <div className="card">
          <div className="card-header">
            <h3>Recent Joiners</h3>
            <Link to="/employees" className="small-text" style={{ fontWeight: 500 }}>
              View all →
            </Link>
          </div>
          <div className="table-scroll">
            {summary.recentJoiners.length === 0 ? (
              <div className="card-body">
                <p className="muted" style={{ margin: 0 }}>No employees found in the database yet.</p>
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Department</th>
                    <th>Joined</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.recentJoiners.map((emp) => (
                    <tr key={emp._id}>
                      <td>
                        <div className="cell-user">
                          <Avatar name={emp.name} size="sm" />
                          <div className="cell-user-text">
                            <span style={{ fontWeight: 500 }}>{emp.name}</span>
                            <span className="cell-sub">{emp.designation}</span>
                          </div>
                        </div>
                      </td>
                      <td>{emp.department}</td>
                      <td className="tabular">{formatDate(emp.joiningDate)}</td>
                      <td><StatusBadge status={emp.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Quick Actions</h3>
            {isAdmin && summary.userStats && (
              <span className="muted small-text">{summary.userStats.activeUsers} active logins</span>
            )}
          </div>
          <div className="card-body">
            <div className="quick-list">
              <Link to="/employees" className="quick-item">
                <span className="quick-item-left"><Users size={16} /> Manage Employees</span>
                <ArrowRight size={15} />
              </Link>
              {isAdmin && (
                <Link to="/users" className="quick-item">
                  <span className="quick-item-left"><ShieldCheck size={16} /> Users & Role Access</span>
                  <ArrowRight size={15} />
                </Link>
              )}
              <Link to="/attendance" className="quick-item">
                <span className="quick-item-left"><Clock size={16} /> Attendance Check-In</span>
                <ArrowRight size={15} />
              </Link>
              <Link to="/leaves" className="quick-item">
                <span className="quick-item-left"><CalendarDays size={16} /> Leave Requests & Calendar</span>
                <ArrowRight size={15} />
              </Link>
              <Link to="/payroll" className="quick-item">
                <span className="quick-item-left"><Wallet size={16} /> Payroll & Payslips</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
