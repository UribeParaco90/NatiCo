import { useEffect, useState } from 'react'
import { CalendarDays, Check, Loader2, MapPin, Plus, Ticket, Trophy } from 'lucide-react'
import IslandCard from '../common/IslandCard'
import DataTable from '../common/DataTable'
import MonoBadge from '../common/MonoBadge'
import Modal from '../common/Modal'
import { Field, Segmented, Switch } from '../common/Field'
import { useToast } from '../common/Toast'
import { addEntry, createEvent, declareWinner, getEvent, getEvents, setEntryPaid } from '../../api/adminApi'
import { cop, errorMessage, fmtDate, todayISO } from '../../utils/format'

const TYPE_LABEL = { general: 'Evento', rifa: 'Rifa', polla: 'Polla' }
const emptyEvent = () => ({
  event_type: 'rifa', title: '', description: '', event_date: todayISO(), location: '', ticket_price: '', prize_amount: '',
  uses_natillera_fund: false, natillera_investment: '',
})

export default function EventsRafflesManager({ members, version, onChanged }) {
  const toast = useToast()
  const [events, setEvents] = useState([])
  const [createOpen, setCreateOpen] = useState(false)
  const [f, setF] = useState(emptyEvent)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState(null)
  const [entry, setEntry] = useState({ socio_id: '', assigned_number: '', amount_due: '' })
  const [entryError, setEntryError] = useState('')

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))
  const load = () => getEvents().then(setEvents).catch((e) => toast.error(errorMessage(e)))
  useEffect(() => { load() }, [version]) // eslint-disable-line react-hooks/exhaustive-deps

  const submitEvent = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const raffle = f.event_type !== 'general'
      await createEvent({
        event_type: f.event_type, title: f.title, description: f.description || null, event_date: f.event_date,
        location: f.location || null,
        ticket_price: raffle ? Number(f.ticket_price) : 0,
        prize_amount: raffle ? Number(f.prize_amount || 0) : 0,
        uses_natillera_fund: f.uses_natillera_fund,
        natillera_investment: f.uses_natillera_fund ? Number(f.natillera_investment || 0) : null,
      })
      toast.ok(`${TYPE_LABEL[f.event_type]} creada`)
      setCreateOpen(false)
      setF(emptyEvent())
      load()
      onChanged()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const open = async (ev) => {
    try {
      setDetail(await getEvent(ev.id))
      setEntry({ socio_id: '', assigned_number: '', amount_due: '' })
      setEntryError('')
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const apply = async (promise, okMsg) => {
    try {
      const data = await promise
      setDetail(data)
      if (okMsg) toast.ok(okMsg)
      load()
      onChanged()
      return true
    } catch (err) {
      const msg = errorMessage(err)
      setEntryError(msg)
      toast.error(msg)
      return false
    }
  }

  const submitEntry = async (e) => {
    e.preventDefault()
    setEntryError('')
    const ok = await apply(
      addEntry(detail.id, {
        socio_id: Number(entry.socio_id), assigned_number: entry.assigned_number,
        amount_due: entry.amount_due === '' ? null : Number(entry.amount_due),
      }),
      'Número asignado',
    )
    if (ok) setEntry((s) => ({ ...s, assigned_number: '' }))
  }

  const entryColumns = detail && [
    { key: 'n', header: 'Número', render: (en) => <b className="nt-num" style={{ fontSize: '1.05rem' }}>{en.assigned_number}</b> },
    { key: 's', header: 'Socio', render: (en) => en.socio_name },
    { key: 'a', header: 'Valor', align: 'right', render: (en) => <span className="nt-num">{cop(en.amount_due)}</span> },
    {
      key: 'p', header: 'Pago',
      render: (en) => (en.is_paid ? <MonoBadge icon={Check}>Pagado</MonoBadge> : <MonoBadge tone="outline">Pendiente</MonoBadge>),
    },
    {
      key: 'act', header: '', align: 'right',
      render: (en) => {
        const isWinner = detail.winning_number === en.assigned_number
        return (
          <div className="nt-row" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap', gap: 6 }}>
            {isWinner && <MonoBadge icon={Trophy}>Ganador</MonoBadge>}
            {!isWinner && (
              <button type="button" className="nt-btn nt-btn--ghost nt-btn--sm" onClick={() => apply(setEntryPaid(detail.id, en.id, !en.is_paid), en.is_paid ? 'Pago retirado' : 'Pago registrado')}>
                {en.is_paid ? 'Quitar pago' : 'Marcar pagado'}
              </button>
            )}
            {!detail.winner_socio_id && en.is_paid && (
              <button type="button" className="nt-btn nt-btn--primary nt-btn--sm" onClick={() => window.confirm(`¿Declarar ganador al número ${en.assigned_number} (${en.socio_name})?`) && apply(declareWinner(detail.id, en.id), '¡Ganador declarado!')}>
                <Trophy size={14} /> Ganador
              </button>
            )}
          </div>
        )
      },
    },
  ]

  const isRaffle = f.event_type !== 'general'

  return (
    <div className="nt-stack">
      <div className="nt-row nt-row--between">
        <div>
          <h2 style={{ fontSize: '1.3rem' }}>Eventos, rifas y pollas</h2>
          <span className="nt-muted">Asigna números, controla pagos y declara al ganador.</span>
        </div>
        <button type="button" className="nt-btn nt-btn--primary" onClick={() => { setError(''); setCreateOpen(true) }}><Plus size={16} /> Nuevo</button>
      </div>

      {events.length === 0 ? (
        <IslandCard><div className="nt-empty">Todavía no has creado eventos.</div></IslandCard>
      ) : (
        <div className="nt-grid nt-grid--3">
          {events.map((ev) => (
            <IslandCard key={ev.id} className="nt-event">
              <div className="nt-row nt-row--between" style={{ marginBottom: 10 }}>
                <MonoBadge tone="muted" icon={ev.event_type === 'general' ? CalendarDays : Ticket}>{TYPE_LABEL[ev.event_type]}</MonoBadge>
                {ev.winner_socio_id && <MonoBadge icon={Trophy}>Ganador</MonoBadge>}
              </div>
              <h3 style={{ fontSize: '1.08rem', marginBottom: 4 }}>{ev.title}</h3>
              <div className="nt-muted" style={{ fontSize: '0.84rem' }}>
                {fmtDate(ev.event_date)}{ev.location && <> · <MapPin size={12} style={{ verticalAlign: '-1px' }} /> {ev.location}</>}
              </div>
              {ev.event_type !== 'general' && (
                <div className="nt-grid nt-grid--2" style={{ gap: 10, margin: '14px 0' }}>
                  <div><span className="nt-label" style={{ marginBottom: 0 }}>Boleta</span><b className="nt-num">{cop(ev.ticket_price)}</b></div>
                  <div><span className="nt-label" style={{ marginBottom: 0 }}>Premio</span><b className="nt-num">{cop(ev.prize_amount)}</b></div>
                  <div><span className="nt-label" style={{ marginBottom: 0 }}>Números</span><b className="nt-num">{ev.paid_count}/{ev.entries_count} pagados</b></div>
                  <div><span className="nt-label" style={{ marginBottom: 0 }}>Recaudado</span><b className="nt-num">{cop(ev.collected)}</b></div>
                </div>
              )}
              <div className="nt-row nt-row--between" style={{ marginTop: 10 }}>
                {ev.uses_natillera_fund ? <MonoBadge tone="outline">Inversión {cop(ev.natillera_investment)}</MonoBadge> : <MonoBadge tone="muted">Sin inversión</MonoBadge>}
                <button type="button" className="nt-btn nt-btn--ghost nt-btn--sm" onClick={() => open(ev)}>Gestionar</button>
              </div>
            </IslandCard>
          ))}
        </div>
      )}

      {/* Crear */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Nuevo evento" wide>
        <form onSubmit={submitEvent} className="nt-stack" style={{ gap: 14 }}>
          <Segmented value={f.event_type} onChange={(v) => setF((s) => ({ ...s, event_type: v }))} options={[{ value: 'rifa', label: 'Rifa', icon: Ticket }, { value: 'polla', label: 'Polla', icon: Trophy }, { value: 'general', label: 'Evento general', icon: CalendarDays }]} />
          <div className="nt-grid nt-grid--2">
            <Field label="Título"><input className="form-control" value={f.title} onChange={set('title')} required minLength={3} maxLength={150} /></Field>
            <Field label="Fecha"><input className="form-control" type="date" value={f.event_date} onChange={set('event_date')} required /></Field>
            <Field label="Lugar (opcional)"><input className="form-control" value={f.location} onChange={set('location')} maxLength={150} /></Field>
            {isRaffle && <Field label="Valor de la boleta (COP)" hint={f.ticket_price ? cop(f.ticket_price) : undefined}><input className="form-control nt-num" type="number" min="1" step="any" value={f.ticket_price} onChange={set('ticket_price')} required /></Field>}
            {isRaffle && <Field label="Premio en dinero (COP)" hint="El ganador podrá sumarlo a sus ahorros." ><input className="form-control nt-num" type="number" min="0" step="any" value={f.prize_amount} onChange={set('prize_amount')} /></Field>}
          </div>
          <Field label="Descripción (opcional)"><textarea className="form-control" rows={2} maxLength={1000} value={f.description} onChange={set('description')} /></Field>
          <Switch checked={f.uses_natillera_fund} onChange={(v) => setF((s) => ({ ...s, uses_natillera_fund: v }))}>La natillera invierte en este evento</Switch>
          {f.uses_natillera_fund && (
            <Field label="Monto de la inversión (COP)"><input className="form-control nt-num" type="number" min="0" step="any" value={f.natillera_investment} onChange={set('natillera_investment')} required /></Field>
          )}
          {error && <div className="nt-error">{error}</div>}
          <div className="nt-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="nt-btn nt-btn--ghost" onClick={() => setCreateOpen(false)}>Cancelar</button>
            <button className="nt-btn nt-btn--primary" disabled={busy}>{busy ? <Loader2 size={16} className="nt-spin" /> : 'Crear'}</button>
          </div>
        </form>
      </Modal>

      {/* Gestionar */}
      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title={detail ? `${TYPE_LABEL[detail.event_type]} · ${detail.title}` : ''} wide>
        {detail && (
          <div className="nt-stack" style={{ gap: 16 }}>
            {detail.winner_socio_id && (
              <div className="nt-island nt-island--white" style={{ padding: '16px 20px' }}>
                <div className="nt-row"><Trophy size={22} /><div><span className="nt-label" style={{ marginBottom: 0 }}>Ganador</span><b style={{ fontSize: '1.1rem' }}>{detail.winner_name} · número <span className="nt-num">{detail.winning_number}</span></b></div></div>
              </div>
            )}
            {detail.event_type === 'general' ? (
              <p className="nt-muted">Los eventos generales no usan números ni ganador.</p>
            ) : (
              <>
                {!detail.winner_socio_id && (
                  <form onSubmit={submitEntry} className="nt-grid" style={{ gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,.7fr) minmax(0,.9fr) auto', alignItems: 'end' }}>
                    <Field label="Socio">
                      <select className="form-select" value={entry.socio_id} onChange={(e) => setEntry((s) => ({ ...s, socio_id: e.target.value }))} required>
                        <option value="">Selecciona…</option>
                        {members.map((m) => <option key={m.socio_id} value={m.socio_id}>{m.full_name}</option>)}
                      </select>
                    </Field>
                    <Field label="Número"><input className="form-control nt-num" maxLength={20} value={entry.assigned_number} onChange={(e) => setEntry((s) => ({ ...s, assigned_number: e.target.value }))} required /></Field>
                    <Field label="Valor"><input className="form-control nt-num" type="number" min="0" step="any" value={entry.amount_due} onChange={(e) => setEntry((s) => ({ ...s, amount_due: e.target.value }))} placeholder={String(detail.ticket_price ?? 0)} /></Field>
                    <button className="nt-btn nt-btn--primary" disabled={!entry.socio_id || !entry.assigned_number}><Plus size={16} /> Asignar</button>
                  </form>
                )}
                {entryError && <div className="nt-error">{entryError}</div>}
                <div className="nt-island nt-island--flush">
                  <DataTable columns={entryColumns} rows={detail.entries} empty="Aún no hay números asignados." minWidth={640} />
                </div>
                <div className="nt-row nt-row--between nt-muted" style={{ fontSize: '0.85rem' }}>
                  <span>{detail.paid_count}/{detail.entries_count} números pagados</span>
                  <span>Recaudado: <b className="nt-num" style={{ color: '#fff' }}>{cop(detail.collected)}</b></span>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
