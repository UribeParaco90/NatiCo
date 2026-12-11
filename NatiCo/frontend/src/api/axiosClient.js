import axios from 'axios'

export const TOKEN_KEY = 'natico_token'
export const USER_KEY = 'natico_user'

const axiosClient = axios.create({
  baseURL: (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, ''),
  timeout: 90000, // Render (plan gratuito) tarda hasta ~1 min en despertar tras un rato sin uso
})

axiosClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

axiosClient.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url || ''
    const isAuthCall = url.includes('/api/auth/login') || url.includes('/api/auth/recover') || url.includes('/api/auth/register')
    if (err.response?.status === 401 && !isAuthCall && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(USER_KEY)
      window.location.assign('/')
    }
    return Promise.reject(err)
  },
)

export default axiosClient
