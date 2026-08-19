import client from './client';

export const getScheduleData = () => client.get('/admin/schedule');

export const createSchedule = (data) => client.post('/admin/schedule', data);

export const updateSchedule = (id, data) =>
  client.patch(`/admin/schedule/${id}`, data);

export const deleteSchedule = (id) => client.delete(`/admin/schedule/${id}`);

export const updateOperatingHours = (operating_hours) =>
  client.put('/admin/schedule/operating-hours', { operating_hours });
