import client from './client';

export const listArchived = () => client.get('/admin/archived');

export const getArchived = (id) => client.get(`/admin/archived/${id}`);

export const restoreArchived = (id) =>
  client.post(`/admin/archived/${id}/restore`);

export const deleteArchived = (id) => client.delete(`/admin/archived/${id}`);
