import api from './axiosClient'

export const getSummary = () => api.get('/api/socio/me/summary').then((r) => r.data)
export const getMovements = () => api.get('/api/socio/me/movements').then((r) => r.data)
export const getLoans = () => api.get('/api/socio/me/loans').then((r) => r.data)
export const getEvents = () => api.get('/api/socio/me/events').then((r) => r.data)
export const claimToSavings = (eventId) => api.post(`/api/socio/events/${eventId}/claim-to-savings`).then((r) => r.data)
