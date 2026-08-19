import client from './client';

export const listPatients = (params = {}) =>
  client.get('/admin/patients', { params });

export const getPatient = (id) => client.get(`/admin/patients/${id}`);

export const createPatient = (data) => client.post('/admin/patients', data);

export const updatePatient = (id, data) =>
  client.patch(`/admin/patients/${id}`, data);

export const archivePatient = (id) =>
  client.post(`/admin/patients/${id}/archive`);

export const restorePatient = (id) =>
  client.post(`/admin/patients/${id}/restore`);

export const deletePatient = (id) => client.delete(`/admin/patients/${id}`);
