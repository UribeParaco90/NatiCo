import { Navigate, Route, Routes } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { ROLE_HOME, useAuth } from './context/AuthContext'
import AuthPage from './pages/AuthPage'
import SuperAdminDashboard from './pages/SuperAdminDashboard'
import AdminDashboard from './pages/AdminDashboard'
import SocioDashboard from './pages/SocioDashboard'

function Protected({ role, children }) {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="nt-loading">
        <Loader2 className="nt-spin" />
      </div>
    )
  }
  if (!user) return <Navigate to="/" replace />
  if (user.role !== role) return <Navigate to={ROLE_HOME[user.role]} replace />
  return children
}

export default function App() {
  const { user, loading } = useAuth()
  return (
    <Routes>
      <Route
        path="/"
        element={
          loading ? (
            <div className="nt-loading">
              <Loader2 className="nt-spin" />
            </div>
          ) : user ? (
            <Navigate to={ROLE_HOME[user.role]} replace />
          ) : (
            <AuthPage />
          )
        }
      />
      <Route path="/superadmin" element={<Protected role="superadmin"><SuperAdminDashboard /></Protected>} />
      <Route path="/admin" element={<Protected role="admin"><AdminDashboard /></Protected>} />
      <Route path="/socio" element={<Protected role="socio"><SocioDashboard /></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
