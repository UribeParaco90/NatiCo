import api from './axiosClient'

const get = (url, params) => api.get(`/api/admin${url}`, { params }).then((r) => r.data)
const post = (url, body) => api.post(`/api/admin${url}`, body).then((r) => r.data)
const patch = (url, body) => api.patch(`/api/admin${url}`, body).then((r) => r.data)

// Natillera
export const getNatillera = () => get('/natillera')
export const setJoinWindow = (join_deadline) => patch('/natillera/join-window', { join_deadline })
export const getMembers = () => get('/members')

// Ahorros
export const deposit = (payload) => post('/savings/deposit', payload)
export const deduct = (payload) => post('/savings/deduct', payload)
export const getRanking = () => get('/savings/ranking')
export const getMovements = (socio_id) => get('/savings/movements', socio_id ? { socio_id } : undefined)

// Préstamos
export const createLoan = (payload) => post('/loans', payload)
export const getLoans = () => get('/loans')
export const getLoanPayments = (id) => get(`/loans/${id}/payments`)
export const payLoan = (id, payload) => post(`/loans/${id}/payments`, payload)
export const toggleMora = (id) => patch(`/loans/${id}/mora`)

// Eventos, rifas y pollas
export const createEvent = (payload) => post('/events', payload)
export const getEvents = () => get('/events')
export const getEvent = (id) => get(`/events/${id}`)
export const addEntry = (id, payload) => post(`/events/${id}/entries`, payload)
export const setEntryPaid = (id, entryId, is_paid) => patch(`/events/${id}/entries/${entryId}/payment`, { is_paid })
export const declareWinner = (id, entry_id) => post(`/events/${id}/winner`, { entry_id })
