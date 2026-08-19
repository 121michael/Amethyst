import client from './client';

export const listUsers = (params = {}) => client.get('/admin/users', { params });

export const getPending = () => client.get('/admin/users/pending');

export const getUser = (id) => client.get(`/admin/users/${id}`);

export const createUser = (data) => client.post('/admin/users', data);

export const updateUser = (id, data) => client.patch(`/admin/users/${id}`, data);

export const approveUser = (id) => client.post(`/admin/users/${id}/approve`);

export const rejectUser = (id) => client.post(`/admin/users/${id}/reject`);

export const verifyUser = (id) => client.post(`/admin/users/${id}/verify`);

export const suspendUser = (id) => client.post(`/admin/users/${id}/suspend`);

export const archiveUser = (id) => client.post(`/admin/users/${id}/archive`);

export const restoreUser = (id) => client.post(`/admin/users/${id}/restore`);

export const resetPassword = (id, password) =>
  client.post(`/admin/users/${id}/reset-password`, { password });

export const changeRole = (id, data) =>
  client.post(`/admin/users/${id}/change-role`, data);

export const deleteUser = (id) => client.delete(`/admin/users/${id}`);
