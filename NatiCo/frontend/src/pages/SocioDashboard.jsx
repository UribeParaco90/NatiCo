import { useCallback, useEffect, useState } from 'react'
import { History, LayoutDashboard, Loader2 } from 'lucide-react'
import FloatingNavbar from '../components/common/FloatingNavbar'
import Footer from '../components/common/Footer'
import { useToast } from '../components/common/Toast'
import SocioSummaryIslands from '../components/socio/SocioSummaryIslands'
import SocioHistoryTabs from '../components/socio/SocioHistoryTabs'
import { useAuth } from '../context/AuthContext'
import * as api from '../api/socioApi'
import { errorMessage } from '../utils/format'

const SECTIONS = [
  { key: 'resumen', label: 'Resumen', icon: LayoutDashboard },
  { key: 'historial', label: 'Historial', icon: History },
]

export default function SocioDashboard() {
  const { user, logout } = useAuth()
  const toast = useToast()
  const [section, setSection] = useState('resumen')
  const [data, setData] = useState(null)

  const load = useCallback(async () => {
    try {
      const [summary, movements, loans, events] = await Promise.all([api.getSummary(), api.getMovements(), api.getLoans(), api.getEvents()])
      setData({ summary, movements, loans, events })
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }, [toast])

  useEffect(() => { load() }, [load])

  return (
    <>
      <FloatingNavbar items={SECTIONS} active={section} onChange={setSection} user={user} onLogout={logout} />
      <main className="nt-shell">
        {!data ? (
          <div className="nt-loading"><Loader2 className="nt-spin" /></div>
        ) : (
          <div className="nt-stack" style={{ gap: 20 }}>
            <div>
              <span className="nt-label">Hola, {data.summary.full_name.split(' ')[0]}</span>
              <h1 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.6rem)' }}>{section === 'resumen' ? 'Tu natillera' : 'Tu historial'}</h1>
            </div>
            {section === 'resumen' && <SocioSummaryIslands summary={data.summary} />}
            {section === 'historial' && <SocioHistoryTabs movements={data.movements} loans={data.loans} events={data.events} onChanged={load} />}
          </div>
        )}
        <Footer />
      </main>
    </>
  )
}
