import client from './client';

export const getOverview = () => client.get('/admin/dashboard/overview');

export const getSystemStatus = () => client.get('/admin/dashboard/system-status');
