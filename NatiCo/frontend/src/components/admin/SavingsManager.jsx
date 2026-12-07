import { useEffect, useState } from 'react'
import { Banknote, Loader2, Minus, PiggyBank, Plus, Landmark } from 'lucide-react'
import IslandCard from '../common/IslandCard'
import DataTable from '../common/DataTable'
import MonoBadge from '../common/MonoBadge'
import { Field, Segmented } from '../common/Field'
import { useToast } from '../common/Toast'
import { deduct, deposit, getMovements } from '../../api/adminApi'
import { cop, errorMessage, fmtDateTime, toBogotaISO, toLocalInput } from '../../utils/format'

const emptyForm = () => ({ socio_id: '', amount: '', occurred_at: toLocalInput(), payment_method: 'efectivo', reason: '', notes: '' })

export default function SavingsManager({ members, ranking, version, onChanged }) {
  const toast = useToast()
  const [mode, setMode] = useState('abono')
  const [f, setF] = useState(emptyForm)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('')
  const [movements, setMovements] = useState([])

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))
  const netOf = (id) => ranking?.items?.find((i) => String(i.socio_id) === String(id))?.neto

  useEffect(() => {
    getMovements(filter || undefined).then(setMovements).catch((e) => toast.error(errorMessage(e)))
  }, [filter, version, toast])

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const base = { socio_id: Number(f.socio_id), amount: Number(f.amount), occurred_at: toBogotaISO(f.occurred_at), notes: f.notes || null }
      if (mode === 'abono') {
        await deposit({ ...base, payment_method: f.payment_method })
        toast.ok(`Abono de ${cop(f.amount)} registrado`)
      } else {
        await deduct({ ...base, reason: f.reason })
        toast.ok(`Descuento de ${cop(f.amount)} registrado`)
      }
      setF({ ...emptyForm(), socio_id: f.socio_id })
      onChanged()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const columns = [
    { key: 'when', header: 'Fecha', render: (m) => <span className="nt-muted">{fmtDateTime(m.occurred_at)}</span> },
    { key: 'socio', header: 'Socio', render: (m) => <b>{m.socio_name}</b> },
    {
      key: 'type', header: 'Movimiento',
      render: (m) => m.movement_type === 'abono' ? <MonoBadge icon={Plus}>Abono</MonoBadge>
        : m.movement_type === 'premio' ? <MonoBadge icon={Plus}>Premio</MonoBadge>
        : <MonoBadge tone="outline" icon={Minus}>Descuento</MonoBadge>,
    },
    {
      key: 'detail', header: 'Detalle',
      render: (m) => <span className="nt-muted">{m.movement_type === 'abono' ? (m.payment_method === 'efectivo' ? 'Efectivo' : 'Transferencia') : m.reason}{m.notes ? ` · ${m.notes}` : ''}</span>,
    },
    { key: 'amount', header: 'Monto', align: 'right', render: (m) => <b className="nt-num">{m.movement_type === 'descuento' ? '−' : '+'}{cop(m.amount)}</b> },
  ]

  const selectedNet = f.socio_id ? netOf(f.socio_id) : null

  return (
    <div className="nt-stack">
      <IslandCard
        title="Registrar movimiento"
        icon={PiggyBank}
        action={<Segmented value={mode} onChange={(m) => { setMode(m); setError('') }} options={[{ value: 'abono', label: 'Abono', icon: Plus }, { value: 'descuento', label: 'Descuento', icon: Minus }]} />}
      >
        <form onSubmit={submit} className="nt-stack" style={{ gap: 14 }}>
          <div className="nt-grid nt-grid--3">
            <Field label="Socio" hint={selectedNet != null ? `Ahorro neto actual: ${cop(selectedNet)}` : undefined}>
              <select className="form-select" value={f.socio_id} onChange={set('socio_id')} required>
                <option value="">Selecciona…</option>
                {members.map((m) => <option key={m.socio_id} value={m.socio_id}>{m.full_name}</option>)}
              </select>
            </Field>
            <Field label="Monto (COP)" hint={f.amount ? cop(f.amount) : undefined}>
              <input className="form-control nt-num" type="number" min="1" step="any" value={f.amount} onChange={set('amount')} placeholder="0" required />
            </Field>
            <Field label="Fecha y hora">
              <input className="form-control" type="datetime-local" value={f.occurred_at} onChange={set('occurred_at')} required />
            </Field>
          </div>

          {mode === 'abono' ? (
            <div>
              <span className="nt-label">Método de pago</span>
              <Segmented value={f.payment_method} onChange={(v) => setF((s) => ({ ...s, payment_method: v }))} options={[{ value: 'efectivo', label: 'Efectivo', icon: Banknote }, { value: 'transferencia', label: 'Transferencia', icon: Landmark }]} />
            </div>
          ) : (
            <Field label="Motivo del descuento (obligatorio)" hint={`${f.reason.trim().length}/500 · mínimo 5 caracteres`}>
              <textarea className="form-control" rows={2} maxLength={500} value={f.reason} onChange={set('reason')} placeholder="Ej.: retiro anticipado, multa por inasistencia…" required minLength={5} />
            </Field>
          )}

          <Field label="Notas (opcional)">
            <input className="form-control" maxLength={500} value={f.notes} onChange={set('notes')} />
          </Field>

          {error && <div className="nt-error">{error}</div>}
          <div>
            <button className="nt-btn nt-btn--primary" disabled={busy || !f.socio_id || !f.amount || (mode === 'descuento' && f.reason.trim().length < 5)}>
              {busy ? <Loader2 size={16} className="nt-spin" /> : mode === 'abono' ? <><Plus size={16} /> Registrar abono</> : <><Minus size={16} /> Registrar descuento</>}
            </button>
          </div>
        </form>
      </IslandCard>

      <IslandCard
        flush
        title="Historial de movimientos"
        action={
          <select className="form-select" style={{ width: 'auto', maxWidth: 220, padding: '6px 36px 6px 12px', fontSize: '0.82rem' }} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filtrar por socio">
            <option value="">Todos los socios</option>
            {members.map((m) => <option key={m.socio_id} value={m.socio_id}>{m.full_name}</option>)}
          </select>
        }
      >
        <DataTable columns={columns} rows={movements} empty="Aún no hay movimientos registrados." minWidth={680} />
      </IslandCard>
    </div>
  )
}
