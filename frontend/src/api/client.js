export class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export function formatApiError(err) {
  if (!err) return 'Unexpected error';
  const detailMsg = err.details?.map((d) => `${d.field}: ${d.message}`).join(' • ');
  return detailMsg ? `${err.message} (${detailMsg})` : err.message;
}

const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload?.error?.message || `Request failed with status ${response.status}`;
    const details = payload?.error?.details || [];
    throw new ApiError(message, response.status, details);
  }

  return payload;
}

export const api = {
  getHealth: () => request('/health'),

  getMetrics: () => request('/incidents/metrics'),

  listIncidents: (params = {}) => {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        searchParams.set(k, String(v).trim());
      }
    });
    const qs = searchParams.toString();
    return request(`/incidents${qs ? `?${qs}` : ''}`);
  },

  getIncident: (id) => request(`/incidents/${id}`),

  createIncident: (body) =>
    request('/incidents', { method: 'POST', body: JSON.stringify(body) }),

  updateIncident: (id, body) =>
    request(`/incidents/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),

  transitionIncidentStatus: (id, body) =>
    request(`/incidents/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) }),

  addIncidentNote: (id, body) =>
    request(`/incidents/${id}/notes`, { method: 'POST', body: JSON.stringify(body) }),

  deleteIncident: (id) => request(`/incidents/${id}`, { method: 'DELETE' }),

  listRunbooks: (params = {}) => {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        searchParams.set(k, String(v).trim());
      }
    });
    const qs = searchParams.toString();
    return request(`/runbooks${qs ? `?${qs}` : ''}`);
  },

  createRunbook: (body) =>
    request('/runbooks', { method: 'POST', body: JSON.stringify(body) }),

  updateRunbook: (id, body) =>
    request(`/runbooks/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),

  deleteRunbook: (id) => request(`/runbooks/${id}`, { method: 'DELETE' }),
};
