import { useEffect, useState } from 'react';
import { Wallet, Plus, Printer, Trash2, CheckCircle2, Play } from 'lucide-react';
import { payrollApi, employeeApi } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { StatCard, StatusBadge, Avatar, Modal, Spinner, EmptyState } from '../components/ui.jsx';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function fmtMoney(amount, currency = 'INR') {
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount || 0);
  } catch {
    return `${currency} ${Number(amount || 0).toLocaleString()}`;
  }
}

export default function PayrollPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState('history');
  const [records, setRecords] = useState([]);
  const [structures, setStructures] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const now = new Date();
  const [genForm, setGenForm] = useState({ month: now.getMonth() + 1, year: now.getFullYear() });
  const [genOpen, setGenOpen] = useState(false);

  const [structOpen, setStructOpen] = useState(false);
  const [structForm, setStructForm] = useState({
    employeeId: '',
    currency: 'INR',
    basicSalary: '',
    hra: '',
    allowances: [{ label: 'Transport', amount: '' }],
    deductions: [{ label: 'PF / Tax', amount: '' }]
  });

  const [payslip, setPayslip] = useState(null);
  const [bonusModal, setBonusModal] = useState(null);
  const [bonusValue, setBonusValue] = useState('0');

  async function loadAll() {
    setLoading(true);
    try {
      const [recRes, strRes, empRes] = await Promise.all([
        payrollApi.records(),
        isAdmin ? payrollApi.structures() : Promise.resolve({ data: [] }),
        isAdmin ? employeeApi.list() : Promise.resolve({ data: [] })
      ]);
      setRecords(recRes.data || []);
      setStructures(strRes.data || []);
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
  }, []);

  async function handleSaveStructure(e) {
    e.preventDefault();
    try {
      await payrollApi.saveStructure(structForm.employeeId, {
        currency: structForm.currency,
        basicSalary: Number(structForm.basicSalary),
        hra: Number(structForm.hra) || 0,
        allowances: structForm.allowances.filter((a) => a.label.trim()).map((a) => ({ label: a.label.trim(), amount: Number(a.amount) || 0 })),
        deductions: structForm.deductions.filter((d) => d.label.trim()).map((d) => ({ label: d.label.trim(), amount: Number(d.amount) || 0 }))
      });
      toast.success('Salary structure saved');
      setStructOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleGenerate(e) {
    e.preventDefault();
    try {
      const res = await payrollApi.generate(genForm);
      toast.success(res.message);
      setGenOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleStatus(id, status) {
    try {
      await payrollApi.updateRecord(id, { status });
      toast.success(`Marked as ${status}`);
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleBonusSave(e) {
    e.preventDefault();
    if (!bonusModal) return;
    try {
      await payrollApi.updateRecord(bonusModal._id, { bonus: Number(bonusValue) || 0 });
      toast.success('Bonus updated');
      setBonusModal(null);
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  function editStructure(s) {
    setStructForm({
      employeeId: s.employeeId?._id || '',
      currency: s.currency || 'INR',
      basicSalary: String(s.basicSalary),
      hra: String(s.hra || 0),
      allowances: s.allowances?.length ? s.allowances.map((a) => ({ ...a })) : [{ label: '', amount: '' }],
      deductions: s.deductions?.length ? s.deductions.map((d) => ({ ...d })) : [{ label: '', amount: '' }]
    });
    setStructOpen(true);
  }

  const totalNet = records.reduce((s, r) => s + (r.netPay || 0), 0);
  const paidCount = records.filter((r) => r.status === 'Paid').length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Payroll Management</h2>
          <p>{isAdmin ? 'Manage salary structures, monthly payroll runs, bonuses, and payslips.' : 'View and print your monthly payslips.'}</p>
        </div>
        {isAdmin && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setStructOpen(true)}>
              <Plus size={15} /> Set Salary Structure
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setGenOpen(true)}>
              <Play size={15} /> Run Monthly Payroll
            </button>
          </div>
        )}
      </div>

      <section className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <StatCard label="Payroll Records" value={records.length} subtext={`${paidCount} paid`} icon={Wallet} tone="blue" />
        <StatCard label="Total Net Payout" value={fmtMoney(totalNet)} subtext="Across displayed records" icon={CheckCircle2} tone="green" />
        <StatCard label="Configured Salaries" value={isAdmin ? structures.length : records.length ? 1 : 0} subtext={isAdmin ? 'Active structures' : 'Self record'} icon={Wallet} tone="slate" />
      </section>

      {isAdmin && (
        <div className="tabs">
          <button type="button" className={`tab-btn ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>
            Payroll History & Payslips ({records.length})
          </button>
          <button type="button" className={`tab-btn ${tab === 'structures' ? 'active' : ''}`} onClick={() => setTab('structures')}>
            Salary Structures ({structures.length})
          </button>
        </div>
      )}

      {loading ? (
        <Spinner label="Loading payroll..." />
      ) : tab === 'history' || !isAdmin ? (
        <section className="card">
          {records.length === 0 ? (
            <EmptyState icon={Wallet} title="No payroll records yet" description={isAdmin ? 'Set salary structures first, then run monthly payroll to generate payslips.' : 'Your payslips will appear here once payroll is generated.'} />
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Period</th>
                    <th>Gross</th>
                    <th>Deductions</th>
                    <th>Bonus</th>
                    <th>Net Pay</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((r) => (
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
                      <td className="tabular">{MONTHS[(r.month || 1) - 1]} {r.year}</td>
                      <td className="tabular">{fmtMoney(r.grossPay, r.currency)}</td>
                      <td className="tabular muted">{fmtMoney(r.totalDeductions, r.currency)}</td>
                      <td className="tabular">
                        {isAdmin && r.status !== 'Paid' ? (
                          <button type="button" className="link-btn tabular" onClick={() => { setBonusModal(r); setBonusValue(String(r.bonus || 0)); }}>
                            {fmtMoney(r.bonus, r.currency)}
                          </button>
                        ) : fmtMoney(r.bonus, r.currency)}
                      </td>
                      <td className="tabular" style={{ fontWeight: 600 }}>{fmtMoney(r.netPay, r.currency)}</td>
                      <td><StatusBadge status={r.status} /></td>
                      <td>
                        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPayslip(r)}>
                            <Printer size={13} /> Payslip
                          </button>
                          {isAdmin && r.status === 'Draft' && (
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleStatus(r._id, 'Processed')}>Process</button>
                          )}
                          {isAdmin && r.status !== 'Paid' && (
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => handleStatus(r._id, 'Paid')}>Mark Paid</button>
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
      ) : (
        <section className="card">
          {structures.length === 0 ? (
            <EmptyState icon={Wallet} title="No salary structures" description="Configure an employee's base salary, HRA, allowances, and deductions." />
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Basic</th>
                    <th>HRA</th>
                    <th>Allowances</th>
                    <th>Deductions</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {structures.map((s) => (
                    <tr key={s._id}>
                      <td>
                        <div style={{ fontWeight: 500 }}>{s.employeeId?.name || 'Unknown'}</div>
                        <div className="cell-sub">{s.employeeId?.designation}</div>
                      </td>
                      <td className="tabular">{fmtMoney(s.basicSalary, s.currency)}</td>
                      <td className="tabular">{fmtMoney(s.hra, s.currency)}</td>
                      <td className="tabular">{fmtMoney((s.allowances || []).reduce((a, b) => a + b.amount, 0), s.currency)}</td>
                      <td className="tabular muted">{fmtMoney((s.deductions || []).reduce((a, b) => a + b.amount, 0), s.currency)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => editStructure(s)}>Edit</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <Modal open={structOpen} onClose={() => setStructOpen(false)} title="Configure Salary Structure" width={560}>
        <form onSubmit={handleSaveStructure} className="stack-form">
          <label className="field">
            <span>Employee *</span>
            <select required value={structForm.employeeId} onChange={(e) => setStructForm((f) => ({ ...f, employeeId: e.target.value }))}>
              <option value="">Select employee</option>
              {employees.map((e) => <option key={e._id} value={e._id}>{e.name} — {e.department}</option>)}
            </select>
          </label>
          <div className="form-grid">
            <label className="field">
              <span>Basic Salary (Monthly) *</span>
              <input type="number" min="0" required value={structForm.basicSalary} onChange={(e) => setStructForm((f) => ({ ...f, basicSalary: e.target.value }))} />
            </label>
            <label className="field">
              <span>HRA</span>
              <input type="number" min="0" value={structForm.hra} onChange={(e) => setStructForm((f) => ({ ...f, hra: e.target.value }))} />
            </label>
          </div>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span className="small-text" style={{ fontWeight: 600 }}>Allowances</span>
              <button type="button" className="link-btn small-text" onClick={() => setStructForm((f) => ({ ...f, allowances: [...f.allowances, { label: '', amount: '' }] }))}>+ Add allowance</button>
            </div>
            <div style={{ display: 'grid', gap: 6 }}>
              {structForm.allowances.map((a, idx) => (
                <div key={idx} className="line-item-row">
                  <input className="input" placeholder="Label" value={a.label} onChange={(e) => {
                    const copy = [...structForm.allowances];
                    copy[idx] = { ...copy[idx], label: e.target.value };
                    setStructForm((f) => ({ ...f, allowances: copy }));
                  }} />
                  <input className="input" type="number" min="0" placeholder="Amount" value={a.amount} onChange={(e) => {
                    const copy = [...structForm.allowances];
                    copy[idx] = { ...copy[idx], amount: e.target.value };
                    setStructForm((f) => ({ ...f, allowances: copy }));
                  }} />
                  <button type="button" className="icon-btn" onClick={() => setStructForm((f) => ({ ...f, allowances: f.allowances.filter((_, i) => i !== idx) }))}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span className="small-text" style={{ fontWeight: 600 }}>Deductions</span>
              <button type="button" className="link-btn small-text" onClick={() => setStructForm((f) => ({ ...f, deductions: [...f.deductions, { label: '', amount: '' }] }))}>+ Add deduction</button>
            </div>
            <div style={{ display: 'grid', gap: 6 }}>
              {structForm.deductions.map((d, idx) => (
                <div key={idx} className="line-item-row">
                  <input className="input" placeholder="Label" value={d.label} onChange={(e) => {
                    const copy = [...structForm.deductions];
                    copy[idx] = { ...copy[idx], label: e.target.value };
                    setStructForm((f) => ({ ...f, deductions: copy }));
                  }} />
                  <input className="input" type="number" min="0" placeholder="Amount" value={d.amount} onChange={(e) => {
                    const copy = [...structForm.deductions];
                    copy[idx] = { ...copy[idx], amount: e.target.value };
                    setStructForm((f) => ({ ...f, deductions: copy }));
                  }} />
                  <button type="button" className="icon-btn" onClick={() => setStructForm((f) => ({ ...f, deductions: f.deductions.filter((_, i) => i !== idx) }))}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setStructOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Structure</button>
          </div>
        </form>
      </Modal>

      <Modal open={genOpen} onClose={() => setGenOpen(false)} title="Run Monthly Payroll" width={400}>
        <form onSubmit={handleGenerate} className="stack-form">
          <div className="form-grid">
            <label className="field">
              <span>Month</span>
              <select value={genForm.month} onChange={(e) => setGenForm((g) => ({ ...g, month: Number(e.target.value) }))}>
                {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Year</span>
              <input type="number" min="2020" max="2100" value={genForm.year} onChange={(e) => setGenForm((g) => ({ ...g, year: Number(e.target.value) }))} />
            </label>
          </div>
          <p className="muted small-text" style={{ margin: 0 }}>
            Generates Draft payroll records for all active employees with a configured salary structure. Existing records for the same month are skipped safely.
          </p>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setGenOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Generate Payroll</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(bonusModal)} onClose={() => setBonusModal(null)} title="Update Bonus" width={360}>
        <form onSubmit={handleBonusSave} className="stack-form">
          <label className="field">
            <span>Bonus Amount ({bonusModal?.currency || 'INR'})</span>
            <input type="number" min="0" value={bonusValue} onChange={(e) => setBonusValue(e.target.value)} />
          </label>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setBonusModal(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Bonus</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(payslip)}
        onClose={() => setPayslip(null)}
        title="Employee Payslip"
        width={620}
        footer={
          <div className="no-print" style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setPayslip(null)}>Close</button>
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>
              <Printer size={15} /> Print / Save PDF
            </button>
          </div>
        }
      >
        {payslip && (
          <div className="payslip-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0 }}>Employee Management</h3>
                <div className="muted small-text">Salary Statement — {MONTHS[(payslip.month || 1) - 1]} {payslip.year}</div>
              </div>
              <StatusBadge status={payslip.status} />
            </div>

            <div className="form-grid" style={{ marginTop: 14, fontSize: 13 }}>
              <div><span className="muted">Employee:</span> <strong>{payslip.employeeId?.name}</strong></div>
              <div><span className="muted">Department:</span> {payslip.employeeId?.department}</div>
              <div><span className="muted">Designation:</span> {payslip.employeeId?.designation}</div>
              <div><span className="muted">Code:</span> {payslip.employeeId?.employeeCode || '—'}</div>
            </div>

            <div className="payslip-grid">
              <div>
                <h4 style={{ margin: '0 0 8px', fontSize: 13, textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Earnings</h4>
                <div className="payslip-line"><span>Basic Salary</span><span className="tabular">{fmtMoney(payslip.basicSalary, payslip.currency)}</span></div>
                <div className="payslip-line"><span>HRA</span><span className="tabular">{fmtMoney(payslip.hra, payslip.currency)}</span></div>
                {(payslip.allowances || []).map((a, i) => (
                  <div key={i} className="payslip-line"><span>{a.label}</span><span className="tabular">{fmtMoney(a.amount, payslip.currency)}</span></div>
                ))}
                {payslip.bonus > 0 && (
                  <div className="payslip-line"><span>Bonus</span><span className="tabular">{fmtMoney(payslip.bonus, payslip.currency)}</span></div>
                )}
                <div className="payslip-line" style={{ fontWeight: 600 }}><span>Gross Earnings</span><span className="tabular">{fmtMoney(payslip.grossPay, payslip.currency)}</span></div>
              </div>

              <div>
                <h4 style={{ margin: '0 0 8px', fontSize: 13, textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Deductions</h4>
                {(payslip.deductions || []).length === 0 ? (
                  <div className="payslip-line muted"><span>No deductions</span><span>{fmtMoney(0, payslip.currency)}</span></div>
                ) : (
                  payslip.deductions.map((d, i) => (
                    <div key={i} className="payslip-line"><span>{d.label}</span><span className="tabular">{fmtMoney(d.amount, payslip.currency)}</span></div>
                  ))
                )}
                <div className="payslip-line" style={{ fontWeight: 600 }}><span>Total Deductions</span><span className="tabular">{fmtMoney(payslip.totalDeductions, payslip.currency)}</span></div>
              </div>
            </div>

            <div className="payslip-total">
              <span>Net Payable</span>
              <span className="tabular">{fmtMoney(payslip.netPay, payslip.currency)}</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
