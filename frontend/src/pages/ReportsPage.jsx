import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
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
  Legend,
  LineChart,
  Line
} from 'recharts';
import { reportApi, employeeApi } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Spinner } from '../components/ui.jsx';

const COLORS = ['#1754a5', '#0f766e', '#d97706', '#64748b', '#b42318', '#4f46e5'];

function downloadCsv(filename, rows) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','))
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    reportApi.overview()
      .then((res) => setData(res.data))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleExportEmployees() {
    try {
      const res = await employeeApi.list();
      const rows = (res.data || []).map((e) => ({
        EmployeeCode: e.employeeCode || '',
        Name: e.name,
        Email: e.email,
        Phone: e.phoneNumber,
        Department: e.department,
        Designation: e.designation,
        EmploymentType: e.employmentType || 'Full-time',
        JoiningDate: e.joiningDate ? new Date(e.joiningDate).toISOString().slice(0, 10) : '',
        Status: e.status
      }));
      downloadCsv('employees-report.csv', rows);
      toast.success('Employee CSV exported');
    } catch (err) {
      toast.error(err.message);
    }
  }

  if (loading) return <Spinner label="Generating live reports..." />;
  if (!data) return null;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Reports & Analytics</h2>
          <p>Live metrics aggregated across employees, attendance, leaves, payroll, and hiring.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={handleExportEmployees}>
          <Download size={15} /> Export Employees CSV
        </button>
      </div>

      <section className="charts-grid">
        <div className="card">
          <div className="card-header"><h3>Department Headcount (Total vs Active)</h3></div>
          <div className="card-body">
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.departmentBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e5ea" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="total" name="Total" fill="#1754a5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="active" name="Active" fill="#0f766e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header"><h3>Attendance Mix ({data.currentMonth})</h3></div>
          <div className="card-body">
            {data.attendanceThisMonth.length === 0 ? (
              <p className="muted">No attendance records logged this month yet.</p>
            ) : (
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.attendanceThisMonth} dataKey="value" nameKey="name" innerRadius={52} outerRadius={84} paddingAngle={2}>
                      {data.attendanceThisMonth.map((entry, idx) => (
                        <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="charts-grid">
        <div className="card">
          <div className="card-header"><h3>Leave Utilization by Type (Days)</h3></div>
          <div className="card-body">
            {data.leavesByType.length === 0 ? (
              <p className="muted">No leave requests submitted yet.</p>
            ) : (
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.leavesByType}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e5ea" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="days" name="Total Days" fill="#d97706" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3>{isAdmin ? 'Monthly Payroll Trend' : 'Recruitment Pipeline'}</h3>
            {!isAdmin && <span className="muted small-text">{data.recruitment.openJobs} open jobs</span>}
          </div>
          <div className="card-body">
            {isAdmin ? (
              data.payrollTrend.length === 0 ? (
                <p className="muted">No payroll runs recorded yet.</p>
              ) : (
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.payrollTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e5ea" vertical={false} />
                      <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="gross" name="Gross Pay" stroke="#1754a5" strokeWidth={2} />
                      <Line type="monotone" dataKey="net" name="Net Pay" stroke="#0f766e" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )
            ) : data.recruitment.pipeline.length === 0 ? (
              <p className="muted">No candidates in pipeline yet.</p>
            ) : (
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.recruitment.pipeline}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e5ea" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="value" name="Candidates" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
