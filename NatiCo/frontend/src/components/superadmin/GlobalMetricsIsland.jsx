import { Building2, ShieldCheck, TrendingUp, Users } from 'lucide-react'
import IslandCard from '../common/IslandCard'
import { cop } from '../../utils/format'

export default function GlobalMetricsIsland({ metrics }) {
  if (!metrics) return null
  const kpis = [
    { icon: Building2, label: 'Natilleras activas', value: metrics.natilleras_activas, sub: `${metrics.natilleras_total} registradas` },
    { icon: ShieldCheck, label: 'Administradores', value: metrics.administradores, sub: `${metrics.administradores_activos} activos` },
    { icon: Users, label: 'Socios', value: metrics.socios, sub: 'en toda la plataforma' },
  ]
  return (
    <div className="nt-grid nt-grid--main">
      <IslandCard variant="white" title="Capital consolidado" icon={TrendingUp}>
        <div className="nt-kpi nt-kpi--xl">{cop(metrics.capital_consolidado)}</div>
        <div className="nt-kpi-sub">Ahorro neto de todas las natilleras (abonos + premios − descuentos)</div>
      </IslandCard>
      <div className="nt-grid" style={{ gridTemplateColumns: 'repeat(1, minmax(0, 1fr))' }}>
        {kpis.map(({ icon: Icon, label, value, sub }) => (
          <IslandCard key={label} style={{ padding: '16px 20px' }}>
            <div className="nt-row" style={{ flexWrap: 'nowrap' }}>
              <span className="nt-island__icon"><Icon size={17} /></span>
              <div style={{ flex: 1 }}>
                <span className="nt-label" style={{ marginBottom: 0 }}>{label}</span>
                <div className="nt-faint" style={{ fontSize: '0.78rem' }}>{sub}</div>
              </div>
              <div className="nt-kpi" style={{ fontSize: '1.9rem' }}>{value}</div>
            </div>
          </IslandCard>
        ))}
      </div>
    </div>
  )
}
