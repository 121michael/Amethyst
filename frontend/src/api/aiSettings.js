import client from './client';

export const listAiSettings = () => client.get('/admin/ai-settings');

export const updateAiSetting = (key, data) =>
  client.patch(`/admin/ai-settings/${key}`, data);
