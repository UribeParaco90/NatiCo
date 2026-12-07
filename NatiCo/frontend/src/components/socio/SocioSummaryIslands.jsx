import { Copy, CreditCard, Landmark, PiggyBank, Percent, Trophy } from 'lucide-react'
import IslandCard from '../common/IslandCard'
import { useToast } from '../common/Toast'
import { cop } from '../../utils/format'

export default function SocioSummaryIslands({ summary: s }) {
  const toast = useToast()
  if (!s) return null
  const copy = (text, msg) => navigator.clipboard?.writeText(text).then(() => toast.ok(msg))

  return (
    <div className="nt-stack">
      <div className="nt-grid nt-grid--main">
        <IslandCard variant="white" title="Mi ahorro neto" icon={PiggyBank}>
          <div className="nt-kpi nt-kpi--xl">{cop(s.ahorro_neto)}</div>
          <div className="nt-kpi-sub">
            {s.natillera_name}
            {s.posicion ? ` · puesto ${s.posicion} de ${s.total_socios}` : ''}
          </div>
          <div className="nt-grid nt-grid--3" style={{ gap: 10, marginTop: 20 }}>
            {[['Abonos', s.abonos, '+'], ['Premios', s.premios, '+'], ['Descuentos', s.descuentos, '−']].map(([label, value, sign]) => (
              <div key={label} style={{ border: '1px solid rgba(7,7,8,.14)', borderRadius: 16, padding: '10px 14px' }}>
                <span className="nt-label" style={{ marginBottom: 2 }}>{label}</span>
                <b className="nt-num">{sign}{cop(value)}</b>
              </div>
            ))}
          </div>
        </IslandCard>

        <div className="nt-stack">
          <IslandCard style={{ padding: '18px 22px' }}>
            <span className="nt-label"><Landmark size={12} style={{ verticalAlign: '-1px' }} /> Saldo de préstamos</span>
            <div className="nt-kpi" style={{ fontSize: '1.8rem' }}>{cop(s.saldo_prestamos)}</div>
            <div className="nt-kpi-sub">{s.prestamos_activos ? `${s.prestamos_activos} préstamo(s) vigente(s)` : 'Sin préstamos vigentes'}</div>
          </IslandCard>
          <IslandCard style={{ padding: '18px 22px' }}>
            <span className="nt-label"><Percent size={12} style={{ verticalAlign: '-1px' }} /> Intereses pagados</span>
            <div className="nt-kpi" style={{ fontSize: '1.8rem' }}>{cop(s.intereses_pagados)}</div>
            <div className="nt-kpi-sub">Acumulado en todos tus préstamos</div>
          </IslandCard>
        </div>
      </div>

      <div className="nt-grid nt-grid--2">
        <IslandCard title="Mis datos bancarios" icon={CreditCard}>
          <span className="nt-label">{s.banco || 'Banco'}</span>
          <div className="nt-row nt-row--between" style={{ flexWrap: 'nowrap' }}>
            <span className="nt-code" style={{ fontSize: '1.3rem' }}>{s.numero_cuenta_bancaria || '—'}</span>
            {s.numero_cuenta_bancaria && (
              <button type="button" className="nt-btn nt-btn--ghost nt-btn--sm" onClick={() => copy(s.numero_cuenta_bancaria, 'Cuenta copiada')}><Copy size={14} /> Copiar</button>
            )}
          </div>
          <div className="nt-hint">Titular: {s.full_name}</div>
        </IslandCard>
        <IslandCard title="Mi perfil" icon={Trophy}>
          <div className="nt-stack" style={{ gap: 6 }}>
            <div><span className="nt-label" style={{ marginBottom: 0 }}>Usuario</span><b className="nt-num">{s.username}</b></div>
            <div className="nt-muted">{s.email}</div>
            <div className="nt-muted">WhatsApp {s.whatsapp}</div>
            <div className="nt-faint nt-num" style={{ fontSize: '0.8rem' }}>Código de natillera: {s.join_code}</div>
          </div>
        </IslandCard>
      </div>
    </div>
  )
}
