import { useEffect, useState } from 'react'
import { Check, Loader2, Sparkles, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { joinCodeCheck, usernameCheck, usernameSuggestions } from '../../api/authApi'
import { BANCOS_CO, errorMessage, fmtDateTime } from '../../utils/format'
import { Field, PasswordInput } from '../common/Field'

const EMPTY = {
  full_name: '', cedula: '', fecha_nacimiento: '', fecha_expedicion_cedula: '', username: '', email: '',
  whatsapp: '', banco: '', numero_cuenta_bancaria: '', join_code: '', password: '',
}

export default function SocioRegisterForm() {
  const { registerSocio } = useAuth()
  const [f, setF] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [suggesting, setSuggesting] = useState(false)
  const [userState, setUserState] = useState(null) // { valid, available }
  const [codeState, setCodeState] = useState(null) // { valid, natillera_name, open, join_deadline }

  const set = (key) => (e) => setF((s) => ({ ...s, [key]: e.target.value }))
  const today = new Date().toISOString().slice(0, 10)

  // Disponibilidad del @usuario (con pausa al escribir)
  useEffect(() => {
    const body = f.username.replace(/^@/, '').trim()
    if (body.length < 3) return setUserState(null)
    const t = setTimeout(() => usernameCheck(body).then(setUserState).catch(() => setUserState(null)), 350)
    return () => clearTimeout(t)
  }, [f.username])

  // Validación del código permanente de la natillera
  useEffect(() => {
    const code = f.join_code.trim()
    if (code.length < 4) return setCodeState(null)
    const t = setTimeout(() => joinCodeCheck(code).then(setCodeState).catch(() => setCodeState(null)), 400)
    return () => clearTimeout(t)
  }, [f.join_code])

  const suggest = async () => {
    if (f.full_name.trim().split(/\s+/).length < 2) return setError('Escribe tu nombre completo para generar sugerencias.')
    setError('')
    setSuggesting(true)
    try {
      setSuggestions(await usernameSuggestions(f.full_name))
    } finally {
      setSuggesting(false)
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (userState && !userState.available) return setError('Ese usuario no está disponible.')
    if (codeState && !codeState.valid) return setError('El código de la natillera no es válido.')
    if (codeState && !codeState.open) return setError('El plazo para unirse a esta natillera ya terminó.')
    setBusy(true)
    try {
      await registerSocio({ ...f, username: f.username.replace(/^@/, '') })
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="nt-stack" style={{ gap: 16 }}>
      <Field label="Nombre completo">
        <input className="form-control" value={f.full_name} onChange={set('full_name')} placeholder="Nombres y apellidos" autoComplete="name" required minLength={5} />
      </Field>

      <div className="nt-grid nt-grid--2">
        <Field label="Cédula">
          <input className="form-control" inputMode="numeric" value={f.cedula} onChange={set('cedula')} placeholder="Sin puntos" required />
        </Field>
        <Field label="Fecha de nacimiento">
          <input className="form-control" type="date" max={today} value={f.fecha_nacimiento} onChange={set('fecha_nacimiento')} required />
        </Field>
      </div>

      <Field label="Fecha de expedición de la cédula" hint="Con este dato podrás recuperar tu contraseña.">
        <input className="form-control" type="date" max={today} value={f.fecha_expedicion_cedula} onChange={set('fecha_expedicion_cedula')} required />
      </Field>

      <Field
        label="Usuario"
        error={userState && !userState.valid ? 'Usa 3 a 30 letras, números, punto o guion bajo.' : userState && !userState.available ? 'Este usuario ya está en uso.' : ''}
        hint={userState?.available ? undefined : 'Se guardará en minúsculas, con @ al inicio.'}
      >
        <div className="nt-row" style={{ flexWrap: 'nowrap' }}>
          <div className="nt-prefix" style={{ flex: 1 }}>
            <span>@</span>
            <input className="form-control" value={f.username.replace(/^@/, '')} onChange={set('username')} placeholder="tu.usuario" autoCapitalize="none" required />
          </div>
          <button type="button" className="nt-btn nt-btn--ghost" onClick={suggest} disabled={suggesting} title="Generar sugerencias automáticas">
            {suggesting ? <Loader2 size={15} className="nt-spin" /> : <Sparkles size={15} />}
            <span className="d-none d-sm-inline">Sugerir</span>
          </button>
        </div>
        {userState?.available && <span className="nt-hint" style={{ color: '#fff' }}><Check size={12} /> {userState.username} está disponible</span>}
      </Field>
      {suggestions.length > 0 && (
        <div className="nt-row" style={{ gap: 8, marginTop: -6 }}>
          {suggestions.map((s) => (
            <button key={s} type="button" className="nt-chip" onClick={() => setF((x) => ({ ...x, username: s }))}>
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="nt-grid nt-grid--2">
        <Field label="Correo electrónico">
          <input className="form-control" type="email" value={f.email} onChange={set('email')} placeholder="tu@correo.com" autoComplete="email" required />
        </Field>
        <Field label="WhatsApp">
          <input className="form-control" type="tel" value={f.whatsapp} onChange={set('whatsapp')} placeholder="300 123 4567" autoComplete="tel" required />
        </Field>
      </div>

      <div className="nt-grid nt-grid--2">
        <Field label="Banco">
          <select className="form-select" value={f.banco} onChange={set('banco')} required>
            <option value="">Selecciona…</option>
            {BANCOS_CO.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </Field>
        <Field label="Número de cuenta">
          <input className="form-control" inputMode="numeric" value={f.numero_cuenta_bancaria} onChange={set('numero_cuenta_bancaria')} placeholder="Solo números" required />
        </Field>
      </div>

      <Field
        label="Código permanente de la natillera"
        error={codeState && !codeState.valid ? 'No encontramos una natillera con ese código.' : codeState?.valid && !codeState.open ? 'El plazo para unirse ya terminó.' : ''}
      >
        <input className="form-control nt-num" value={f.join_code} onChange={(e) => setF((s) => ({ ...s, join_code: e.target.value.toUpperCase() }))} placeholder="NATI-NOMBRE-26" required />
        {codeState?.valid && codeState.open && (
          <span className="nt-hint" style={{ color: '#fff' }}>
            <Check size={12} /> {codeState.natillera_name}
            {codeState.join_deadline ? ` · puedes unirte hasta ${fmtDateTime(codeState.join_deadline)}` : ''}
          </span>
        )}
      </Field>

      <Field label="Contraseña" hint="Mínimo 8 caracteres, con letras y números.">
        <PasswordInput value={f.password} onChange={set('password')} autoComplete="new-password" minLength={8} />
      </Field>

      {error && <div className="nt-error"><X size={13} /> {error}</div>}

      <button className="nt-btn nt-btn--primary nt-btn--block" disabled={busy}>
        {busy ? <Loader2 size={17} className="nt-spin" /> : 'Crear mi cuenta de socio'}
      </button>
    </form>
  )
}
