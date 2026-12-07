import { useCallback, useEffect, useState } from 'react'
import { Landmark, LayoutDashboard, Loader2, PiggyBank, Ticket, TrendingUp, Users } from 'lucide-react'
import FloatingNavbar from '../components/common/FloatingNavbar'
import Footer from '../components/common/Footer'
import IslandCard from '../components/common/IslandCard'
import { useToast } from '../components/common/Toast'
import JoinCodeWindowCard from '../components/admin/JoinCodeWindowCard'
import SavingsRanking from '../components/admin/SavingsRanking'
import SavingsManager from '../components/admin/SavingsManager'
import LoansManager from '../components/admin/LoansManager'
import EventsRafflesManager from '../components/admin/EventsRafflesManager'
import { useAuth } from '../context/AuthContext'
import * as api from '../api/adminApi'
import { cop, errorMessage } from '../utils/format'

const SECTIONS = [
  { key: 'inicio', label: 'Inicio', icon: LayoutDashboard },
  { key: 'ahorros', label: 'Ahorros', icon: PiggyBank },
  { key: 'prestamos', label: 'Préstamos', icon: Landmark },
  { key: 'eventos', label: 'Rifas y eventos', icon: Ticket },
]

export default function AdminDashboard() {
  const { user, logout } = useAuth()
  const toast = useToast()
  const [section, setSection] = useState('inicio')
  const [natillera, setNatillera] = useState(null)
  const [members, setMembers] = useState([])
  const [ranking, setRanking] = useState(null)
  const [version, setVersion] = useState(0)

  const load = useCallback(async () => {
    try {
      const [n, m, r] = await Promise.all([api.getNatillera(), api.getMembers(), api.getRanking()])
      setNatillera(n)
      setMembers(m)
      setRanking(r)
      setVersion((v) => v + 1)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }, [toast])

  useEffect(() => { load() }, [load])

  return (
    <>
      <FloatingNavbar items={SECTIONS} active={section} onChange={setSection} user={user} onLogout={logout} />
      <main className="nt-shell">
        {!natillera ? (
          <div className="nt-loading"><Loader2 className="nt-spin" /></div>
        ) : (
          <div className="nt-stack" style={{ gap: 20 }}>
            <div>
              <span className="nt-label">Panel del administrador</span>
              <h1 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.6rem)' }}>{natillera.name}</h1>
            </div>

            {section === 'inicio' && (
              <>
                <div className="nt-grid nt-grid--main">
                  <IslandCard variant="white" title="Ahorro total de la natillera" icon={TrendingUp}>
                    <div className="nt-kpi nt-kpi--xl">{cop(natillera.total_savings)}</div>
                    <div className="nt-kpi-sub">Suma del ahorro neto de {natillera.members_count} {natillera.members_count === 1 ? 'socio' : 'socios'}</div>
                  </IslandCard>
                  <div className="nt-grid nt-grid--2">
                    <IslandCard><span className="nt-label"><Users size={12} style={{ verticalAlign: '-1px' }} /> Socios</span><div className="nt-kpi">{natillera.members_count}</div></IslandCard>
                    <IslandCard><span className="nt-label"><Landmark size={12} style={{ verticalAlign: '-1px' }} /> En préstamos</span><div className="nt-kpi" style={{ fontSize: '1.45rem' }}>{cop(natillera.active_loans_balance)}</div></IslandCard>
                  </div>
                </div>
                <div className="nt-grid nt-grid--main">
                  <SavingsRanking ranking={ranking} />
                  <JoinCodeWindowCard key={natillera.join_deadline || 'open'} natillera={natillera} onChanged={load} />
                </div>
              </>
            )}

            {section === 'ahorros' && <SavingsManager members={members} ranking={ranking} version={version} onChanged={load} />}
            {section === 'prestamos' && <LoansManager members={members} version={version} onChanged={load} />}
            {section === 'eventos' && <EventsRafflesManager members={members} version={version} onChanged={load} />}
          </div>
        )}
        <Footer />
      </main>
    </>
  )
}
