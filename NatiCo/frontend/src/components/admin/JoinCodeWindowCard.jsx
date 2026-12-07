import { useState } from 'react'
import { Copy, KeyRound, Lock, LockOpen } from 'lucide-react'
import IslandCard from '../common/IslandCard'
import MonoBadge from '../common/MonoBadge'
import { useToast } from '../common/Toast'
import { setJoinWindow } from '../../api/adminApi'
import { errorMessage, fmtDateTime, toBogotaISO, toLocalInput } from '../../utils/format'

/** Código permanente de la natillera y ventana de ingreso de nuevos socios. */
export default function JoinCodeWindowCard({ natillera, onChanged }) {
  const toast = useToast()
  const [deadline, setDeadline] = useState(natillera.join_deadline ? toLocalInput(natillera.join_deadline) : '')
  const [busy, setBusy] = useState(false)

  const save = async (value) => {
    setBusy(true)
    try {
      await setJoinWindow(value)
      toast.ok(value ? 'Plazo actualizado' : 'Ingreso abierto sin fecha límite')
      onChanged()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const closeNow = () => {
    const past = new Date(Date.now() - 60_000).toISOString()
    setDeadline(toLocalInput(past))
    save(past)
  }

  const copy = () => navigator.clipboard?.writeText(natillera.join_code).then(() => toast.ok('Código copiado'))

  return (
    <IslandCard
      title="Código de ingreso"
      icon={KeyRound}
      action={natillera.join_open ? <MonoBadge icon={LockOpen}>Abierto</MonoBadge> : <MonoBadge tone="muted" icon={Lock}>Cerrado</MonoBadge>}
    >
      <span className="nt-label">Código permanente</span>
      <div className="nt-row nt-row--between" style={{ flexWrap: 'nowrap', marginBottom: 6 }}>
        <span className="nt-code">{natillera.join_code}</span>
        <button type="button" className="nt-btn nt-btn--ghost nt-btn--icon" onClick={copy} title="Copiar código" aria-label="Copiar código"><Copy size={15} /></button>
      </div>
      <p className="nt-hint" style={{ marginTop: 0 }}>
        {natillera.join_deadline ? `Los socios pueden registrarse hasta el ${fmtDateTime(natillera.join_deadline)}` : 'Sin fecha límite: los socios pueden registrarse en cualquier momento'}
      </p>

      <hr style={{ borderColor: 'var(--glass-border)', opacity: 1, margin: '16px 0' }} />

      <label className="nt-field">
        <span className="nt-label">Plazo para unirse (hora de Colombia)</span>
        <input className="form-control" type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
      </label>
      <div className="nt-row" style={{ marginTop: 12 }}>
        <button type="button" className="nt-btn nt-btn--primary nt-btn--sm" disabled={busy || !deadline} onClick={() => save(toBogotaISO(deadline))}>Guardar plazo</button>
        <button type="button" className="nt-btn nt-btn--ghost nt-btn--sm" disabled={busy} onClick={() => { setDeadline(''); save(null) }}>Sin límite</button>
        <button type="button" className="nt-btn nt-btn--ghost nt-btn--sm" disabled={busy || !natillera.join_open} onClick={closeNow}>Cerrar ahora</button>
      </div>
    </IslandCard>
  )
}
