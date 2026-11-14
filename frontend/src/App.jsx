import { Fragment, useEffect, useState } from 'react';
import { employeeApi } from './api.js';

const blankEmployee = {
  name: '',
  email: '',
  phoneNumber: '',
  department: '',
  designation: '',
  joiningDate: '',
  status: 'Active'
};

function dateInput(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : '';
}

function displayDate(value) {
  return value ? new Date(value).toLocaleDateString() : '';
}

// Main page: keeps the employee list, form, search, filter, and selected details.
export default function App() {
  const [employees, setEmployees] = useState([]);
  const [form, setForm] = useState(blankEmployee);
  const [editingId, setEditingId] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Load the latest employee records from the Express API.
  async function loadEmployees() {
    setLoading(true);
    try {
      const result = await employeeApi.list();
      setEmployees(result.data);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEmployees();
  }, []);

  const filteredEmployees = employees.filter((employee) => {
    const text = [employee.name, employee.email, employee.department, employee.designation]
      .join(' ')
      .toLowerCase();
    return text.includes(search.toLowerCase()) && (status === 'All' || employee.status === status);
  });

  function changeField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function clearForm() {
    setForm(blankEmployee);
    setEditingId('');
  }

  async function submitEmployee(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingId) await employeeApi.update(editingId, form);
      else await employeeApi.create(form);
      clearForm();
      await loadEmployees();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  function editEmployee(employee) {
    setEditingId(employee._id);
    setForm({
      name: employee.name,
      email: employee.email,
      phoneNumber: employee.phoneNumber,
      department: employee.department,
      designation: employee.designation,
      joiningDate: dateInput(employee.joiningDate),
      status: employee.status
    });
  }

  async function deleteEmployee(employee) {
    if (!window.confirm(`Delete ${employee.name}?`)) return;
    try {
      await employeeApi.remove(employee._id);
      setSelectedId('');
      await loadEmployees();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <main className="container">
      <header>
        <h1>Employee Management</h1>
      </header>

      {error && <p className="error" role="alert">{error}</p>}

      <section className="section">
        <h2>{editingId ? 'Edit employee' : 'Add employee'}</h2>
        <form onSubmit={submitEmployee}>
          <div className="form-grid">
            <label>Name<input name="name" value={form.name} onChange={changeField} required minLength="2" /></label>
            <label>Email<input name="email" type="email" value={form.email} onChange={changeField} required /></label>
            <label>Phone number<input name="phoneNumber" type="tel" value={form.phoneNumber} onChange={changeField} required /></label>
            <label>Department<input name="department" value={form.department} onChange={changeField} required /></label>
            <label>Designation<input name="designation" value={form.designation} onChange={changeField} required /></label>
            <label>Joining date<input name="joiningDate" type="date" value={form.joiningDate} onChange={changeField} required /></label>
            <label>Status<select name="status" value={form.status} onChange={changeField}><option>Active</option><option>Inactive</option></select></label>
          </div>
          <div className="buttons">
            <button type="submit" disabled={saving}>{saving ? 'Saving...' : editingId ? 'Save changes' : 'Add employee'}</button>
            {editingId && <button type="button" className="plain-button" onClick={clearForm}>Cancel</button>}
          </div>
        </form>
      </section>

      <section className="section">
        <div className="list-heading">
          <h2>Employees ({filteredEmployees.length})</h2>
          <div className="filters">
            <input aria-label="Search employees" placeholder="Search name, email, department..." value={search} onChange={(event) => setSearch(event.target.value)} />
            <select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option>All</option><option>Active</option><option>Inactive</option>
            </select>
          </div>
        </div>

        {loading ? <p>Loading employees...</p> : filteredEmployees.length === 0 ? <p>No employees found.</p> : (
          <div className="table-scroll">
            <table>
              <thead><tr><th>Name / Email</th><th>Department</th><th>Designation</th><th>Phone</th><th>Joining date</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {filteredEmployees.map((employee) => (
                  <Fragment key={employee._id}>
                    <tr key={employee._id}>
                      <td><button type="button" className="plain-button name-button" onClick={() => setSelectedId(selectedId === employee._id ? '' : employee._id)}>{employee.name}</button><small>{employee.email}</small></td>
                      <td>{employee.department}</td>
                      <td>{employee.designation}</td>
                      <td>{employee.phoneNumber}</td>
                      <td>{displayDate(employee.joiningDate)}</td>
                      <td>{employee.status}</td>
                      <td className="row-actions">
                        <button type="button" className="plain-button" onClick={() => setSelectedId(selectedId === employee._id ? '' : employee._id)}>{selectedId === employee._id ? 'Hide' : 'View'}</button>
                        <button type="button" className="plain-button" onClick={() => editEmployee(employee)}>Edit</button>
                        <button type="button" className="delete-button" onClick={() => deleteEmployee(employee)}>Delete</button>
                      </td>
                    </tr>
                    {selectedId === employee._id && (
                      <tr key={`${employee._id}-details`} className="details-row">
                        <td colSpan="7"><strong>Employee details:</strong> {employee.name}, {employee.email}, {employee.phoneNumber}, {employee.department}, {employee.designation}, joined {displayDate(employee.joiningDate)}, {employee.status}</td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
