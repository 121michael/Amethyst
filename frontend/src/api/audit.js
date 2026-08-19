import client from './client';

export const listAuditLogs = (params = {}) =>
  client.get('/admin/audit', { params });

export const runSecurityAudit = () => client.post('/admin/audit/run');
