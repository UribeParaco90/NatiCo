import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as authApi from '../api/authApi'
import { TOKEN_KEY, USER_KEY } from '../api/axiosClient'

const AuthContext = createContext(null)

export const ROLE_HOME = { superadmin: '/superadmin', admin: '/admin', socio: '/socio' }
export const ROLE_LABEL = { superadmin: 'SuperAdmin', admin: 'Administrador', socio: 'Socio' }

const readStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null')
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser)
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)))

  const persist = useCallback((data) => {
    localStorage.setItem(TOKEN_KEY, data.access_token)
    localStorage.setItem(USER_KEY, JSON.stringify(data.user))
    setUser(data.user)
    return data.user
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setUser(null)
  }, [])

  // Valida la sesión guardada al abrir la app
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return
    authApi
      .me()
      .then((u) => {
        localStorage.setItem(USER_KEY, JSON.stringify(u))
        setUser(u)
      })
      .catch((err) => {
        if (err.response?.status === 401 || err.response?.status === 403) logout()
      })
      .finally(() => setLoading(false))
  }, [logout])

  const login = useCallback(async (username, password) => persist(await authApi.login(username, password)), [persist])
  const registerSocio = useCallback(async (payload) => persist(await authApi.registerSocio(payload)), [persist])

  const value = useMemo(
    () => ({ user, token: localStorage.getItem(TOKEN_KEY), loading, login, registerSocio, logout }),
    [user, loading, login, registerSocio, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return ctx
}
