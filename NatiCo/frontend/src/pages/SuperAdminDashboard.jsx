import { useCallback, useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import FloatingNavbar from '../components/common/FloatingNavbar'
import Footer from '../components/common/Footer'
import { useToast } from '../components/common/Toast'
import GlobalMetricsIsland from '../components/superadmin/GlobalMetricsIsland'
import AdminRegistryPanel from '../components/superadmin/AdminRegistryPanel'
import { useAuth } from '../context/AuthContext'
import { getMetrics, listAdmins } from '../api/superAdminApi'
import { errorMessage } from '../utils/format'

export default function SuperAdminDashboard() {
  const { user, logout } = useAuth()
  const toast = useToast()
  const [metrics, setMetrics] = useState(null)
  const [admins, setAdmins] = useState(null)

  const load = useCallback(async () => {
    try {
      const [m, a] = await Promise.all([getMetrics(), listAdmins()])
      setMetrics(m)
      setAdmins(a)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }, [toast])

  useEffect(() => { load() }, [load])

  return (
    <>
      <FloatingNavbar user={user} onLogout={logout} />
      <main className="nt-shell">
        <div className="nt-stack" style={{ gap: 20 }}>
          <div>
            <span className="nt-label">Panel del programador</span>
            <h1 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.6rem)' }}>Vista global de NatiCo</h1>
          </div>
          {!metrics || !admins ? (
            <div className="nt-loading"><Loader2 className="nt-spin" /></div>
          ) : (
            <>
              <GlobalMetricsIsland metrics={metrics} />
              <AdminRegistryPanel admins={admins} onChanged={load} />
            </>
          )}
        </div>
        <Footer />
      </main>
    </>
  )
}
