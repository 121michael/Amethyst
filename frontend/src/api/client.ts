import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('dentasync_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('dentasync_token');
      localStorage.removeItem('dentasync_user');
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;

export const authApi = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  register: (data: Record<string, unknown>) => api.post('/auth/register', data),
};

export const dashboardApi = {
  stats: () => api.get('/admin/dashboard/stats'),
  systemStatus: () => api.get('/admin/dashboard/system-status'),
};

export const usersApi = {
  list: (params?: { role?: string; status?: string }) =>
    api.get('/admin/users', { params }),
  pending: () => api.get('/admin/users/pending'),
  get: (id: string) => api.get(`/admin/users/${id}`),
  create: (data: Record<string, unknown>) => api.post('/admin/users', data),
  update: (id: string, data: Record<string, unknown>) =>
    api.patch(`/admin/users/${id}`, data),
  approve: (id: string) => api.post(`/admin/users/${id}/approve`),
  reject: (id: string) => api.post(`/admin/users/${id}/reject`),
  suspend: (id: string) => api.post(`/admin/users/${id}/suspend`),
  verify: (id: string) => api.post(`/admin/users/${id}/verify`),
  archive: (id: string) => api.post(`/admin/users/${id}/archive`),
  restore: (id: string) => api.post(`/admin/users/${id}/restore`),
  resetPassword: (id: string, newPassword: string) =>
    api.post(`/admin/users/${id}/reset-password`, { newPassword }),
  changeRole: (id: string, role: string) =>
    api.post(`/admin/users/${id}/change-role`, { role }),
  activity: (id: string) => api.get(`/admin/users/${id}/activity`),
  remove: (id: string) => api.delete(`/admin/users/${id}`),
};

export const patientsApi = {
  list: (q?: string, includeArchived?: boolean) =>
    api.get('/admin/patients', { params: { q, includeArchived } }),
  get: (id: string) => api.get(`/admin/patients/${id}`),
  create: (data: Record<string, unknown>) => api.post('/admin/patients', data),
  update: (id: string, data: Record<string, unknown>) =>
    api.patch(`/admin/patients/${id}`, data),
  archive: (id: string) => api.post(`/admin/patients/${id}/archive`),
  restore: (id: string) => api.post(`/admin/patients/${id}/restore`),
  remove: (id: string) => api.delete(`/admin/patients/${id}`),
};

export const archivedApi = {
  list: () => api.get('/admin/archived'),
  get: (id: string) => api.get(`/admin/archived/${id}`),
  restore: (id: string) => api.post(`/admin/archived/${id}/restore`),
  remove: (id: string) => api.delete(`/admin/archived/${id}`),
};

export const scheduleApi = {
  get: () => api.get('/admin/schedule'),
  create: (data: Record<string, unknown>) => api.post('/admin/schedule', data),
  update: (id: string, data: Record<string, unknown>) =>
    api.patch(`/admin/schedule/${id}`, data),
  remove: (id: string) => api.delete(`/admin/schedule/${id}`),
  updateClinicHours: (data: Record<string, unknown>) =>
    api.put('/admin/schedule/clinic-hours', data),
};

export const analyticsApi = {
  get: (params: { period?: string; from?: string; to?: string }) =>
    api.get('/admin/analytics', { params }),
  export: (params: { period?: string; from?: string; to?: string }) =>
    api.get('/admin/analytics/export', { params, responseType: 'blob' }),
};

export const aiSettingsApi = {
  list: () => api.get('/admin/ai-settings'),
  update: (key: string, data: { enabled?: boolean; config?: unknown; confirm: boolean }) =>
    api.patch(`/admin/ai-settings/${key}`, data),
  bulk: (updates: Array<{ key: string; enabled: boolean }>, confirm: boolean) =>
    api.post('/admin/ai-settings/bulk', { updates, confirm }),
};

export const syncApi = {
  status: () => api.get('/admin/sync/status'),
  start: (branchName?: string) => api.post('/admin/sync/start', { branchName }),
  jobs: () => api.get('/admin/sync/jobs'),
  documents: () => api.get('/admin/sync/documents'),
  upload: (file: File) => {
    const form = new FormData();
    form.append('document', file);
    return api.post('/admin/sync/documents/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  updateDocument: (id: string, data: Record<string, unknown>) =>
    api.patch(`/admin/sync/documents/${id}`, data),
  confirmDocument: (id: string, data: Record<string, unknown>) =>
    api.post(`/admin/sync/documents/${id}/confirm`, data),
};

export const auditApi = {
  list: (params?: { limit?: number; result?: string; action?: string }) =>
    api.get('/admin/audit-logs', { params }),
  summary: () => api.get('/admin/audit-logs/summary'),
};
