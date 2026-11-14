const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers
      }
    });
  } catch {
    throw new Error('Could not reach the server. Check that the API is running.');
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.message || 'Request failed. Please try again.');
  }
  return result;
}

export const employeeApi = {
  list: () => request('/employees'),
  create: (employee) => request('/employees', { method: 'POST', body: JSON.stringify(employee) }),
  update: (id, employee) => request(`/employees/${id}`, {
    method: 'PUT',
    body: JSON.stringify(employee)
  }),
  remove: (id) => request(`/employees/${id}`, { method: 'DELETE' })
};
