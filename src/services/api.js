/* =============================================
   VEDA - API Service Layer
   ============================================= */

const API_BASE = import.meta.env.VITE_API_BASE
  || (import.meta.env.DEV ? 'http://localhost:3001/api' : '/api');

const TOKEN_KEY = 'veda_token';
const REQUEST_TIMEOUT_MS = 15000;

export const tokenStore = {
  get: () => {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
  },
  set: (token) => {
    try { localStorage.setItem(TOKEN_KEY, token); } catch { /* storage unavailable */ }
  },
  clear: () => {
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* storage unavailable */ }
  },
};

/** Error thrown for every failed request. `status` is 0 for network failures. */
export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
  get isNetworkError() { return this.status === 0; }
}

// AbortSignal.timeout is missing on older Safari versions.
function timeoutSignal(ms) {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return AbortSignal.timeout(ms);
  }
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

async function apiFetch(endpoint, { method = 'GET', body, signal, anonymous = false } = {}) {
  const token = anonymous ? null : tokenStore.get();
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${API_BASE}${endpoint}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: signal || timeoutSignal(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    if (err?.name === 'AbortError' && signal?.aborted) throw err;
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    throw new ApiError(
      offline ? 'You appear to be offline. Check your connection and try again.' : 'Could not reach the server. Please try again.',
      0,
    );
  }

  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  const data = isJson ? await res.json().catch(() => ({})) : {};

  if (!res.ok) {
    // A rejected token means the session is over everywhere in the app.
    if (res.status === 401 && token && tokenStore.get() === token) {
      tokenStore.clear();
      window.dispatchEvent(new CustomEvent('veda-auth-expired'));
    }
    throw new ApiError(data.error || `Request failed (${res.status})`, res.status);
  }
  return data;
}

// ============= AUTH =============
export const authAPI = {
  login: (email, password) => apiFetch('/auth/login', { method: 'POST', body: { email, password } }),
  register: (data) => apiFetch('/auth/register', { method: 'POST', body: data }),
  getProfile: () => apiFetch('/auth/me'),
  updateProfile: (data) => apiFetch('/auth/profile', { method: 'PUT', body: data }),
  changePassword: (currentPassword, newPassword) =>
    apiFetch('/auth/password', { method: 'PUT', body: { currentPassword, newPassword } }),
  setAgeGroup: (age_group) => apiFetch('/auth/age-group', { method: 'PUT', body: { age_group } }),
  deleteAccount: (password) => apiFetch('/auth/account', { method: 'DELETE', body: { password } }),
};

// ============= PUBLIC =============
export const publicAPI = {
  getConditions: () => apiFetch('/public/conditions'),
  getSymptoms: () => apiFetch('/public/symptoms'),
  getFirstAid: () => apiFetch('/public/first-aid'),
  getDoctors: () => apiFetch('/public/doctors'),
  getDoctorRequest: () => apiFetch('/public/doctor-request'),
  sendDoctorRequest: (data) => apiFetch('/public/doctor-request', { method: 'POST', body: data }),
  /** Times with a doctor that someone already has, as moments (ISO text). */
  getTakenTimes: (doctorId) => apiFetch(`/public/doctors/${encodeURIComponent(doctorId)}/taken`),
  getSubscriptionPlans: () => apiFetch('/public/subscription-plans'),

  /** Counts a check for the statistics, without saying who made it. */
  countCheck: (data) => apiFetch('/public/symptom-check', { method: 'POST', body: data, anonymous: true }).catch(() => {}),
  /** Adds a check to the signed-in person's history. */
  saveCheck: (data) => apiFetch('/public/symptom-check', { method: 'POST', body: { ...data, saved: true } }),
  trackEvent: (event_type, event_data) =>
    apiFetch('/public/analytics', { method: 'POST', body: { event_type, event_data } }).catch(() => {}),

  bookConsultation: (data) => apiFetch('/public/consultations', { method: 'POST', body: data }),
  /** Another time with the same doctor, who then answers again. */
  moveConsultation: (id, scheduled_at) => apiFetch(`/public/consultations/${encodeURIComponent(id)}/time`, { method: 'PUT', body: { scheduled_at } }),
  cancelConsultation: (id) => apiFetch(`/public/consultations/${encodeURIComponent(id)}/cancel`, { method: 'PUT' }),
  /** The doctor's own answer to a booking made with them: 'confirm', 'cancel' or 'complete'. */
  answerConsultation: (id, answer) => apiFetch(`/public/consultations/${encodeURIComponent(id)}/answer`, { method: 'PUT', body: { answer } }),
  getMyConsultations: () => apiFetch('/public/consultations/my'),
  getAlertKey: () => apiFetch('/public/alerts'),
  addAlertDevice: (endpoint) => apiFetch('/public/alerts', { method: 'POST', body: { endpoint } }),
  getMyHistory: () => apiFetch('/public/history'),
  clearMyHistory: () => apiFetch('/public/history', { method: 'DELETE' }),
};

// ============= ADMIN =============
const id = (value) => encodeURIComponent(value);

export const adminAPI = {
  getDashboard: () => apiFetch('/admin/dashboard'),
  getAnalytics: (days = 30) => apiFetch(`/admin/analytics?days=${days}`),

  getConditions: () => apiFetch('/admin/conditions'),
  createCondition: (data) => apiFetch('/admin/conditions', { method: 'POST', body: data }),
  updateCondition: (key, data) => apiFetch(`/admin/conditions/${id(key)}`, { method: 'PUT', body: data }),
  deleteCondition: (key) => apiFetch(`/admin/conditions/${id(key)}`, { method: 'DELETE' }),

  getSymptoms: () => apiFetch('/admin/symptoms'),
  createSymptom: (data) => apiFetch('/admin/symptoms', { method: 'POST', body: data }),
  updateSymptom: (key, data) => apiFetch(`/admin/symptoms/${id(key)}`, { method: 'PUT', body: data }),
  deleteSymptom: (key) => apiFetch(`/admin/symptoms/${id(key)}`, { method: 'DELETE' }),

  getMedicines: () => apiFetch('/admin/medicines'),
  createMedicine: (data) => apiFetch('/admin/medicines', { method: 'POST', body: data }),
  updateMedicine: (key, data) => apiFetch(`/admin/medicines/${id(key)}`, { method: 'PUT', body: data }),
  deleteMedicine: (key) => apiFetch(`/admin/medicines/${id(key)}`, { method: 'DELETE' }),

  getDoctors: () => apiFetch('/admin/doctors'),
  createDoctor: (data) => apiFetch('/admin/doctors', { method: 'POST', body: data }),
  updateDoctor: (key, data) => apiFetch(`/admin/doctors/${id(key)}`, { method: 'PUT', body: data }),
  decideDoctor: (key, decision, note = '') => apiFetch(`/admin/doctors/${id(key)}/approval`, { method: 'PUT', body: { decision, note } }),

  getUsers: () => apiFetch('/admin/users'),
  updateUserRole: (key, role) => apiFetch(`/admin/users/${id(key)}/role`, { method: 'PUT', body: { role } }),
  updateUserPlan: (key, plan) => apiFetch(`/admin/users/${id(key)}/plan`, { method: 'PUT', body: { plan } }),
  resetUserPassword: (key, password) => apiFetch(`/admin/users/${id(key)}/password`, { method: 'PUT', body: { password } }),

  getConsultations: () => apiFetch('/admin/consultations'),
  getPendingCount: () => apiFetch('/admin/consultations/pending'),
  updateConsultationStatus: (key, status, meeting_link) =>
    apiFetch(`/admin/consultations/${id(key)}/status`, { method: 'PUT', body: { status, meeting_link } }),

  getFirstAid: () => apiFetch('/admin/first-aid'),
  createFirstAid: (data) => apiFetch('/admin/first-aid', { method: 'POST', body: data }),
  updateFirstAid: (key, data) => apiFetch(`/admin/first-aid/${id(key)}`, { method: 'PUT', body: data }),
};
