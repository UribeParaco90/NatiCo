import { useState } from 'react'
import { Check, Landmark, Minus, PiggyBank, Plus, Ticket, Trophy } from 'lucide-react'
import IslandCard from '../common/IslandCard'
import DataTable from '../common/DataTable'
import MonoBadge from '../common/MonoBadge'
import { Segmented } from '../common/Field'
import { useToast } from '../common/Toast'
import { claimToSavings } from '../../api/socioApi'
import { cop, errorMessage, fmtDate, fmtDateTime } from '../../utils/format'

const TYPE_LABEL = { general: 'Evento', rifa: 'Rifa', polla: 'Polla' }

export default function SocioHistoryTabs({ movements, loans, events, onChanged }) {
  const toast = useToast()
  const [tab, setTab] = useState('ahorros')
  const [claiming, setClaiming] = useState(null)

  const claim = async (row) => {
    setClaiming(row.entry_id)
    try {
      const res = await claimToSavings(row.event_id)
      toast.ok(res.message)
      onChanged()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setClaiming(null)
    }
  }

  const savingsCols = [
    { key: 'w', header: 'Fecha', render: (m) => <span className="nt-muted">{fmtDateTime(m.occurred_at)}</span> },
    {
      key: 't', header: 'Movimiento',
      render: (m) => m.movement_type === 'descuento' ? <MonoBadge tone="outline" icon={Minus}>Descuento</MonoBadge> : <MonoBadge icon={Plus}>{m.movement_type === 'premio' ? 'Premio' : 'Abono'}</MonoBadge>,
    },
    { key: 'd', header: 'Detalle', render: (m) => <span className="nt-muted">{m.movement_type === 'abono' ? (m.payment_method === 'efectivo' ? 'Efectivo' : 'Transferencia') : m.reason}</span> },
    { key: 'a', header: 'Monto', align: 'right', render: (m) => <b className="nt-num">{m.movement_type === 'descuento' ? '−' : '+'}{cop(m.amount)}</b> },
  ]

  const eventCols = [
    { key: 'e', header: 'Evento', render: (r) => (<><b>{r.title}</b><div className="nt-faint" style={{ fontSize: '0.78rem' }}>{TYPE_LABEL[r.event_type]} · {fmtDate(r.event_date)}</div></>) },
    { key: 'n', header: 'Mi número', render: (r) => <b className="nt-num" style={{ fontSize: '1.05rem' }}>{r.assigned_number}</b> },
    { key: 'v', header: 'Valor', align: 'right', render: (r) => <span className="nt-num">{cop(r.amount_due)}</span> },
    { key: 'p', header: 'Pago', render: (r) => (r.is_paid ? <MonoBadge icon={Check}>Pagado</MonoBadge> : <MonoBadge tone="outline">Pendiente</MonoBadge>) },
    {
      key: 'g', header: 'Resultado', align: 'right',
      render: (r) => {
        if (!r.won) return <span className="nt-faint">—</span>
        if (r.prize_added_to_savings) return <MonoBadge tone="muted" icon={Check}>Premio en ahorros</MonoBadge>
        return (
          <div className="nt-row" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap', gap: 8 }}>
            <MonoBadge icon={Trophy}>Ganador · {cop(r.prize_amount)}</MonoBadge>
            {Number(r.prize_amount) > 0 && (
              <button type="button" className="nt-btn nt-btn--primary nt-btn--sm" disabled={claiming === r.entry_id} onClick={() => claim(r)}>
                <PiggyBank size={14} /> Sumar a mis ahorros
              </button>
            )}
          </div>
        )
      },
    },
  ]

  return (
    <IslandCard
      flush
      title="Mi historial"
      action={
        <Segmented value={tab} onChange={setTab} options={[
          { value: 'ahorros', label: 'Ahorros', icon: PiggyBank },
          { value: 'prestamos', label: 'Préstamos', icon: Landmark },
          { value: 'eventos', label: 'Rifas y pollas', icon: Ticket },
        ]} />
      }
    >
      {tab === 'ahorros' && <DataTable columns={savingsCols} rows={movements} empty="Aún no tienes movimientos de ahorro." minWidth={560} />}

      {tab === 'prestamos' && (
        loans.length === 0 ? <div className="nt-empty">No tienes préstamos.</div> : (
          <div className="nt-stack" style={{ padding: '0 16px 16px', gap: 14 }}>
            {loans.map((l) => (
              <div key={l.id} className="nt-island" style={{ background: 'rgba(255,255,255,.03)' }}>
                <div className="nt-row nt-row--between" style={{ marginBottom: 12 }}>
                  <div>
                    <b style={{ fontSize: '1.1rem' }} className="nt-num">{cop(l.principal_amount)}</b>
                    <span className="nt-muted"> · {Number(l.interest_rate_percent)}% · {l.term_months} {l.term_months === 1 ? 'mes' : 'meses'} · {fmtDate(l.disbursed_at)}</span>
                  </div>
                  {l.status === 'pagado' ? <MonoBadge tone="muted">Pagado</MonoBadge> : l.status === 'mora' ? <MonoBadge tone="outline">En mora</MonoBadge> : <MonoBadge>Activo</MonoBadge>}
                </div>
                <div className="nt-split" style={{ marginBottom: 12 }}>
                  <div><small>Saldo capital</small><b>{cop(l.remaining_principal)}</b></div>
                  <div><small>Próximo interés</small><b>{l.status === 'pagado' ? '—' : cop(l.interest_due)}</b></div>
                  <div><small>Intereses pagados</small><b>{cop(l.total_interest_paid)}</b></div>
                </div>
                <DataTable
                  rows={l.payments}
                  empty="Sin abonos todavía."
                  minWidth={480}
                  columns={[
                    { key: 'd', header: 'Fecha', render: (p) => fmtDate(p.payment_date) },
                    { key: 'a', header: 'Abono', align: 'right', render: (p) => <b className="nt-num">{cop(p.payment_amount)}</b> },
                    { key: 'i', header: 'Interés', align: 'right', render: (p) => <span className="nt-num nt-muted">{cop(p.interest_covered)}</span> },
                    { key: 'c', header: 'Capital', align: 'right', render: (p) => <span className="nt-num nt-muted">{cop(p.principal_covered)}</span> },
                    { key: 'b', header: 'Saldo', align: 'right', render: (p) => <span className="nt-num">{cop(p.balance_after)}</span> },
                  ]}
                />
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'eventos' && <DataTable columns={eventCols} rows={events} rowKey="entry_id" empty="Aún no participas en rifas ni pollas." minWidth={680} />}
    </IslandCard>
  )
}
