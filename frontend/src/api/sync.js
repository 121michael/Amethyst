import client from './client';

export const getSyncStatus = () => client.get('/admin/sync/status');

export const getSyncHistory = () => client.get('/admin/sync/history');

export const startSync = (data = {}) => client.post('/admin/sync/start', data);

export const listDocuments = () => client.get('/admin/sync/documents');

export const uploadDocument = (file) => {
  const form = new FormData();
  form.append('document', file);
  return client.post('/admin/sync/documents/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const confirmDocument = (id, data) =>
  client.post(`/admin/sync/documents/${id}/confirm`, data);
