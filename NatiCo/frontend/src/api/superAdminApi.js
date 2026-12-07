import api from './axiosClient'

export const getMetrics = () => api.get('/api/superadmin/metrics').then((r) => r.data)
export const listAdmins = () => api.get('/api/superadmin/admins').then((r) => r.data)
export const createAdmin = (payload) => api.post('/api/superadmin/admins', payload).then((r) => r.data)
export const setAdminStatus = (id, is_active) =>
  api.patch(`/api/superadmin/admins/${id}/status`, { is_active }).then((r) => r.data)
