import api from './axiosClient'

/** Despierta el servidor (Render gratis se duerme) sin molestar al usuario. */
export const wakeServer = () => api.get('/health', { timeout: 90000 }).catch(() => {})
export const login = (username, password) => api.post('/api/auth/login', { username, password }).then((r) => r.data)
export const me = () => api.get('/api/auth/me').then((r) => r.data)
export const registerSocio = (payload) => api.post('/api/auth/register-socio', payload).then((r) => r.data)
export const usernameSuggestions = (full_name) =>
  api.get('/api/auth/username-suggestions', { params: { full_name } }).then((r) => r.data.suggestions)
export const usernameCheck = (username) => api.get('/api/auth/username-check', { params: { username } }).then((r) => r.data)
export const joinCodeCheck = (code) => api.get('/api/auth/join-code-check', { params: { code } }).then((r) => r.data)
export const recoverVerify = (cedula, fecha_expedicion_cedula) =>
  api.post('/api/auth/recover-password/verify', { cedula, fecha_expedicion_cedula }).then((r) => r.data)
export const recoverReset = (reset_token, new_password) =>
  api.post('/api/auth/recover-password/reset', { reset_token, new_password }).then((r) => r.data)
