const TOKEN_KEY = 'improvex_token';
const API_BASE = `${(import.meta.env.VITE_API_URL || '').replace(/\/$/, '')}/api`;

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, { method = 'GET', body = null, isFormData = false } = {}) {
  const headers = {};
  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
  });

  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text || 'Unexpected response from server' };
  }

  if (!res.ok) {
    const err = new Error(data.message || data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.details = data.details || data.issues;
    throw err;
  }

  return data;
}

export const api = {
  health: () => request('/health'),
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
  enterDemo: () => request('/auth/demo', { method: 'POST' }),
  me: () => request('/auth/me'),
  updateProfile: (payload) => request('/auth/me', { method: 'PATCH', body: payload }),

  getCompany: () => request('/companies'),
  saveCompany: (payload) => request('/companies', { method: 'POST', body: payload }),
  resetDemo: () => request('/companies/reset-demo', { method: 'POST' }),

  getDepartments: () => request('/departments'),
  createDepartment: (payload) => request('/departments', { method: 'POST', body: payload }),
  deleteDepartment: (id) => request(`/departments/${id}`, { method: 'DELETE' }),

  getDashboard: () => request('/dashboard'),

  listDocuments: () => request('/documents'),
  uploadDocument: (formData) => request('/documents', { method: 'POST', body: formData, isFormData: true }),
  deleteDocument: (id) => request(`/documents/${id}`, { method: 'DELETE' }),

  getQuestionnaires: () => request('/questionnaires'),
  listQuestionnaireResponses: () => request('/questionnaire-responses'),
  submitQuestionnaireResponse: (payload) =>
    request('/questionnaire-responses', { method: 'POST', body: payload }),

  listReviews: () => request('/reviews'),
  createReview: (payload) => request('/reviews', { method: 'POST', body: payload }),
  previewReviewImport: (formData) =>
    request('/reviews/import/preview', { method: 'POST', body: formData, isFormData: true }),
  importReviewsFile: (formData) =>
    request('/reviews/import', { method: 'POST', body: formData, isFormData: true }),
  importReviewsJson: (reviews) => request('/reviews/import', { method: 'POST', body: { reviews } }),
  deleteReview: (id) => request(`/reviews/${id}`, { method: 'DELETE' }),
  getReviewIntelligence: () => request('/reviews/intelligence'),

  runAnalysis: (payload = {}) => request('/analysis/run', { method: 'POST', body: payload }),
  listAnalyses: () => request('/analysis'),
  getAnalysis: (id) => request(`/analysis/${id}`),
  listFindings: (params = '') => request(`/findings${params ? `?${params}` : ''}`),
  listRecommendations: (params = '') => request(`/recommendations${params ? `?${params}` : ''}`),
  reviewRecommendation: (id, payload) =>
    request(`/recommendations/${id}`, { method: 'PATCH', body: payload }),

  listTasks: (params = '') => request(`/tasks${params ? `?${params}` : ''}`),
  createTask: (payload) => request('/tasks', { method: 'POST', body: payload }),
  updateTask: (id, payload) => request(`/tasks/${id}`, { method: 'PATCH', body: payload }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),

  listMetrics: () => request('/metrics'),
  createMetric: (payload) => request('/metrics', { method: 'POST', body: payload }),
  recordMeasurement: (id, payload) =>
    request(`/metrics/${id}/measurements`, { method: 'POST', body: payload }),
  deleteMetric: (id) => request(`/metrics/${id}`, { method: 'DELETE' }),

  getReport: () => request('/reports'),
};
