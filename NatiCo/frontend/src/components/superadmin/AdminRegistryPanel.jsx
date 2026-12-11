import { useEffect, useState } from 'react'
import { wakeServer } from '../api/authApi'
import { Ban, CheckCircle2, Copy, Loader2, Plus, UserCog } from 'lucide-react'
import IslandCard from '../common/IslandCard'
import DataTable from '../common/DataTable'
import MonoBadge from '../common/MonoBadge'
import Modal from '../common/Modal'
import { Field, PasswordInput } from '../common/Field'
import { useToast } from '../common/Toast'
import { createAdmin, setAdminStatus } from '../../api/superAdminApi'
import { errorMessage, toBogotaISO, todayISO } from '../../utils/format'

const EMPTY = {
  full_name: '', cedula: '', fecha_nacimiento: '', fecha_expedicion_cedula: '', username: '', email: '', whatsapp: '',
  password: '', natillera_name: '', natillera_description: '', start_date: todayISO(), join_code: '', join_deadline: '',
}

export default function AdminRegistryPanel({ admins, onChanged }) {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [f, setF] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState(null)

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))
  const today = todayISO()

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const payload = {
        ...f,
        username: f.username.replace(/^@/, ''),
        natillera_description: f.natillera_description || null,
        join_code: f.join_code || null,
        join_deadline: toBogotaISO(f.join_deadline) || null,
      }
      const admin = await createAdmin(payload)
      setCreated(admin)
      setF({ ...EMPTY, start_date: todayISO() })
      setOpen(false)
      onChanged()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const toggle = async (admin) => {
    try {
      await setAdminStatus(admin.id, !admin.is_active)
      toast.ok(admin.is_active ? 'Administrador suspendido' : 'Administrador activado')
      onChanged()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const copy = (text) => navigator.clipboard?.writeText(text).then(() => toast.ok('Código copiado'))

  const columns = [
    {
      key: 'admin', header: 'Administrador',
      render: (a) => (<><b>{a.full_name}</b><div className="nt-faint nt-num" style={{ fontSize: '0.78rem' }}>{a.username} · {a.whatsapp}</div></>),
    },
    { key: 'nat', header: 'Natillera', render: (a) => a.natillera_name || '—' },
    {
      key: 'code', header: 'Código',
      render: (a) => a.join_code ? (
        <button type="button" className="nt-chip" onClick={() => copy(a.join_code)} title="Copiar código">{a.join_code}</button>
      ) : '—',
    },
    { key: 'members', header: 'Socios', align: 'right', render: (a) => <span className="nt-num">{a.members_count}</span> },
    { key: 'st', header: 'Estado', render: (a) => (a.is_active ? <MonoBadge>Activo</MonoBadge> : <MonoBadge tone="muted">Suspendido</MonoBadge>) },
    {
      key: 'act', header: '', align: 'right',
      render: (a) => (
        <button type="button" className="nt-btn nt-btn--ghost nt-btn--sm" onClick={() => toggle(a)}>
          {a.is_active ? <><Ban size={14} /> Suspender</> : <><CheckCircle2 size={14} /> Activar</>}
        </button>
      ),
    },
  ]

  return (
    <>
      <IslandCard
        flush
        title="Administradores y natilleras"
        icon={UserCog}
        action={<button type="button" className="nt-btn nt-btn--primary nt-btn--sm" onClick={() => { setError(''); setOpen(true) }}><Plus size={15} /> Nuevo administrador</button>}
      >
        {created && (
          <div style={{ margin: '0 22px 14px' }} className="nt-island">
            <div className="nt-row nt-row--between">
              <div>
                <span className="nt-label">Natillera creada · código permanente</span>
                <span className="nt-code">{created.join_code}</span>
                <div className="nt-hint">Comparte este código con los socios de «{created.natillera_name}» para que se registren.</div>
              </div>
              <button type="button" className="nt-btn nt-btn--ghost" onClick={() => copy(created.join_code)}><Copy size={15} /> Copiar</button>
            </div>
          </div>
        )}
        <DataTable columns={columns} rows={admins} empty="Aún no has registrado administradores." minWidth={760} />
      </IslandCard>

      <Modal open={open} onClose={() => setOpen(false)} title="Registrar administrador" wide>
        <form onSubmit={submit} className="nt-stack" style={{ gap: 16 }}>
          <span className="nt-label" style={{ marginBottom: -4 }}>Datos del administrador</span>
          <div className="nt-grid nt-grid--2">
            <Field label="Nombre completo"><input className="form-control" value={f.full_name} onChange={set('full_name')} required minLength={5} /></Field>
            <Field label="Cédula"><input className="form-control" inputMode="numeric" value={f.cedula} onChange={set('cedula')} required /></Field>
            <Field label="Fecha de nacimiento"><input className="form-control" type="date" max={today} value={f.fecha_nacimiento} onChange={set('fecha_nacimiento')} required /></Field>
            <Field label="Expedición de la cédula"><input className="form-control" type="date" max={today} value={f.fecha_expedicion_cedula} onChange={set('fecha_expedicion_cedula')} required /></Field>
            <Field label="Usuario">
              <div className="nt-prefix"><span>@</span><input className="form-control" value={f.username.replace(/^@/, '')} onChange={set('username')} autoCapitalize="none" required /></div>
            </Field>
            <Field label="Correo"><input className="form-control" type="email" value={f.email} onChange={set('email')} required /></Field>
            <Field label="WhatsApp"><input className="form-control" type="tel" value={f.whatsapp} onChange={set('whatsapp')} required /></Field>
            <Field label="Contraseña inicial" hint="Mínimo 8, con letras y números."><PasswordInput value={f.password} onChange={set('password')} autoComplete="new-password" minLength={8} /></Field>
          </div>

          <span className="nt-label" style={{ marginBottom: -4 }}>Natillera asignada</span>
          <div className="nt-grid nt-grid--2">
            <Field label="Nombre de la natillera"><input className="form-control" value={f.natillera_name} onChange={set('natillera_name')} required minLength={3} /></Field>
            <Field label="Fecha de inicio"><input className="form-control" type="date" value={f.start_date} onChange={set('start_date')} required /></Field>
            <Field label="Código permanente" hint="Opcional. Si lo dejas vacío se genera uno (NATI-NOMBRE-26)."><input className="form-control nt-num" value={f.join_code} onChange={(e) => setF((s) => ({ ...s, join_code: e.target.value.toUpperCase() }))} placeholder="Automático" /></Field>
            <Field label="Plazo para unirse" hint="Opcional. Sin fecha = abierto hasta que lo cierres."><input className="form-control" type="datetime-local" value={f.join_deadline} onChange={set('join_deadline')} /></Field>
          </div>
          <Field label="Descripción"><textarea className="form-control" rows={2} maxLength={500} value={f.natillera_description} onChange={set('natillera_description')} /></Field>

          {error && <div className="nt-error">{error}</div>}
          <div className="nt-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="nt-btn nt-btn--ghost" onClick={() => setOpen(false)}>Cancelar</button>
            <button className="nt-btn nt-btn--primary" disabled={busy}>{busy ? <Loader2 size={16} className="nt-spin" /> : 'Crear administrador'}</button>
          </div>
        </form>
      </Modal>
    </>
  )
}
