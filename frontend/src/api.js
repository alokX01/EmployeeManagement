const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
const TOKEN_KEY = 'hrms_auth_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

function toQuery(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && v !== 'All') query.set(k, String(v));
  });
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

async function request(path, options = {}) {
  const token = getToken();
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers
      }
    });
  } catch {
    throw new Error('Could not reach the server. Check that the API is running.');
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(result.message || 'Request failed. Please try again.');
    err.status = response.status;
    throw err;
  }
  return result;
}

export const authApi = {
  status: () => request('/auth/status'),
  setup: (payload) => request('/auth/setup', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/auth/me'),
  changePassword: (payload) => request('/auth/change-password', { method: 'PUT', body: JSON.stringify(payload) }),
  listUsers: () => request('/auth/users'),
  createUser: (payload) => request('/auth/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateUser: (id, payload) => request(`/auth/users/${id}`, { method: 'PATCH', body: JSON.stringify(payload) })
};

export const dashboardApi = {
  summary: () => request('/dashboard/summary')
};

export const employeeApi = {
  list: (params = {}) => request(`/employees${toQuery(params)}`),
  get: (id) => request(`/employees/${id}`),
  create: (employee) => request('/employees', { method: 'POST', body: JSON.stringify(employee) }),
  update: (id, employee) => request(`/employees/${id}`, { method: 'PUT', body: JSON.stringify(employee) }),
  remove: (id) => request(`/employees/${id}`, { method: 'DELETE' }),
  checklist: (id, payload) => request(`/employees/${id}/checklist`, { method: 'PATCH', body: JSON.stringify(payload) }),
  addDocument: (id, payload) => request(`/employees/${id}/documents`, { method: 'POST', body: JSON.stringify(payload) }),
  removeDocument: (id, docId) => request(`/employees/${id}/documents/${docId}`, { method: 'DELETE' })
};

export const departmentApi = {
  list: () => request('/departments'),
  orgChart: () => request('/departments/org-chart'),
  create: (payload) => request('/departments', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id, payload) => request(`/departments/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  remove: (id) => request(`/departments/${id}`, { method: 'DELETE' })
};

export const attendanceApi = {
  list: (params = {}) => request(`/attendance${toQuery(params)}`),
  today: () => request('/attendance/today'),
  checkIn: (payload = {}) => request('/attendance/check-in', { method: 'POST', body: JSON.stringify(payload) }),
  checkOut: (payload = {}) => request('/attendance/check-out', { method: 'POST', body: JSON.stringify(payload) }),
  save: (payload) => request('/attendance', { method: 'POST', body: JSON.stringify(payload) }),
  remove: (id) => request(`/attendance/${id}`, { method: 'DELETE' })
};

export const leaveApi = {
  list: (params = {}) => request(`/leaves${toQuery(params)}`),
  balances: (params = {}) => request(`/leaves/balances${toQuery(params)}`),
  updateBalances: (employeeId, payload) => request(`/leaves/balances/${employeeId}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  }),
  apply: (payload) => request('/leaves', { method: 'POST', body: JSON.stringify(payload) }),
  review: (id, payload) => request(`/leaves/${id}/review`, { method: 'PATCH', body: JSON.stringify(payload) })
};

export const payrollApi = {
  structures: () => request('/payroll/structures'),
  saveStructure: (employeeId, payload) => request(`/payroll/structures/${employeeId}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  }),
  records: (params = {}) => request(`/payroll/records${toQuery(params)}`),
  generate: (payload) => request('/payroll/generate', { method: 'POST', body: JSON.stringify(payload) }),
  updateRecord: (id, payload) => request(`/payroll/records/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  removeRecord: (id) => request(`/payroll/records/${id}`, { method: 'DELETE' })
};

export const performanceApi = {
  goals: (params = {}) => request(`/performance/goals${toQuery(params)}`),
  createGoal: (payload) => request('/performance/goals', { method: 'POST', body: JSON.stringify(payload) }),
  updateGoal: (id, payload) => request(`/performance/goals/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteGoal: (id) => request(`/performance/goals/${id}`, { method: 'DELETE' }),
  reviews: () => request('/performance/reviews'),
  createReview: (payload) => request('/performance/reviews', { method: 'POST', body: JSON.stringify(payload) }),
  updateReview: (id, payload) => request(`/performance/reviews/${id}`, { method: 'PATCH', body: JSON.stringify(payload) })
};

export const recruitmentApi = {
  jobs: () => request('/recruitment/jobs'),
  createJob: (payload) => request('/recruitment/jobs', { method: 'POST', body: JSON.stringify(payload) }),
  updateJob: (id, payload) => request(`/recruitment/jobs/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteJob: (id) => request(`/recruitment/jobs/${id}`, { method: 'DELETE' }),
  candidates: (params = {}) => request(`/recruitment/candidates${toQuery(params)}`),
  createCandidate: (payload) => request('/recruitment/candidates', { method: 'POST', body: JSON.stringify(payload) }),
  updateCandidate: (id, payload) => request(`/recruitment/candidates/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteCandidate: (id) => request(`/recruitment/candidates/${id}`, { method: 'DELETE' })
};

export const announcementApi = {
  list: () => request('/announcements'),
  create: (payload) => request('/announcements', { method: 'POST', body: JSON.stringify(payload) }),
  remove: (id) => request(`/announcements/${id}`, { method: 'DELETE' }),
  holidays: () => request('/announcements/holidays'),
  createHoliday: (payload) => request('/announcements/holidays', { method: 'POST', body: JSON.stringify(payload) }),
  deleteHoliday: (id) => request(`/announcements/holidays/${id}`, { method: 'DELETE' })
};

export const reportApi = {
  overview: () => request('/reports/overview')
};
