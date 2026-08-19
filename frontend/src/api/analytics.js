import client from './client';

export const getAnalytics = (params = {}) =>
  client.get('/admin/analytics', { params });

export const exportAnalytics = (params = {}) =>
  client.get('/admin/analytics/export', {
    params,
    responseType: 'blob',
  });
