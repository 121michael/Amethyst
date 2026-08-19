import api from './client';

export const authApi = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  me: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
};

export const dashboardApi = {
  stats: () => api.get('/admin/dashboard/stats'),
  systemStatus: () => api.get('/admin/dashboard/system-status'),
};

export const usersApi = {
  list: (params) => api.get('/admin/users', { params }),
  pending: () => api.get('/admin/users/pending'),
  get: (id) => api.get(`/admin/users/${id}`),
  create: (data) => api.post('/admin/users', data),
  update: (id, data) => api.patch(`/admin/users/${id}`, data),
  approve: (id) => api.post(`/admin/users/${id}/approve`),
  reject: (id) => api.post(`/admin/users/${id}/reject`),
  verify: (id) => api.post(`/admin/users/${id}/verify`),
  suspend: (id) => api.post(`/admin/users/${id}/suspend`),
  archive: (id) => api.post(`/admin/users/${id}/archive`),
  restore: (id) => api.post(`/admin/users/${id}/restore`),
  resetPassword: (id, password) => api.post(`/admin/users/${id}/reset-password`, { password }),
  remove: (id) => api.delete(`/admin/users/${id}`),
};

export const patientsApi = {
  list: (params) => api.get('/admin/patients', { params }),
  get: (id) => api.get(`/admin/patients/${id}`),
  create: (data) => api.post('/admin/patients', data),
  update: (id, data) => api.patch(`/admin/patients/${id}`, data),
  archive: (id) => api.post(`/admin/patients/${id}/archive`),
  restore: (id) => api.post(`/admin/patients/${id}/restore`),
  remove: (id) => api.delete(`/admin/patients/${id}`),
};

export const archivedApi = {
  list: () => api.get('/admin/archived'),
  get: (id) => api.get(`/admin/archived/${id}`),
  restore: (id) => api.post(`/admin/archived/${id}/restore`),
  remove: (id) => api.delete(`/admin/archived/${id}`),
};

export const scheduleApi = {
  list: (params) => api.get('/admin/schedule', { params }),
  hours: () => api.get('/admin/schedule/hours'),
  updateHours: (hours) => api.put('/admin/schedule/hours', { hours }),
  create: (data) => api.post('/admin/schedule', data),
  update: (id, data) => api.patch(`/admin/schedule/${id}`, data),
  remove: (id) => api.delete(`/admin/schedule/${id}`),
  assignable: () => api.get('/admin/schedule/personnel/assignable'),
};

export const analyticsApi = {
  get: (params) => api.get('/admin/analytics', { params }),
  exportUrl: (params) => {
    const token = localStorage.getItem('dentasync_token');
    const qs = new URLSearchParams(params).toString();
    return `${api.defaults.baseURL}/admin/analytics/export?${qs}&token=${token}`;
  },
  exportCsv: (params) => api.get('/admin/analytics/export', { params, responseType: 'blob' }),
};

export const aiSettingsApi = {
  list: () => api.get('/admin/ai-settings'),
  update: (id, data) => api.patch(`/admin/ai-settings/${id}`, data),
};

export const syncApi = {
  status: () => api.get('/admin/sync/status'),
  start: () => api.post('/admin/sync/start'),
  documents: () => api.get('/admin/sync/documents'),
  upload: (formData) => api.post('/admin/sync/documents/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  review: (id, reviewedData) => api.patch(`/admin/sync/documents/${id}`, { reviewedData }),
  confirm: (id, overwrite = false) => api.post(`/admin/sync/documents/${id}/confirm`, { overwrite }),
};

export const auditApi = {
  list: (params) => api.get('/admin/audit-logs', { params }),
};
