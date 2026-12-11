import { useEffect, useState } from 'react'
import { ArrowRight, Loader2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { errorMessage } from '../../utils/format'
import { Field, PasswordInput } from '../common/Field'

export default function LoginForm({ onRecover }) {
  const { login } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [slow, setSlow] = useState(false)
  const [error, setError] = useState('')

  // Si tarda más de 4 s es porque el servidor gratuito está despertando
  useEffect(() => {
    if (!busy) return setSlow(false)
    const t = setTimeout(() => setSlow(true), 4000)
    return () => clearTimeout(t)
  }, [busy])

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(username.trim(), password) // acepta @usuario o correo electrónico
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="nt-stack" style={{ gap: 18 }}>
      <Field label="Usuario o correo">
        <input
          className="form-control"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="@tu.usuario o tu@correo.com"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          required
        />
      </Field>

      <Field label="Contraseña" error={error}>
        <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="••••••••" />
      </Field>

      <button className="nt-btn nt-btn--primary nt-btn--block" disabled={busy || !username || !password}>
        {busy ? <Loader2 size={17} className="nt-spin" /> : <>Ingresar <ArrowRight size={17} /></>}
      </button>

      {slow && (
        <p className="nt-hint" style={{ margin: 0, textAlign: 'center' }}>
          Conectando con el servidor… la primera vez del día puede tardar hasta un minuto.
        </p>
      )}

      <div style={{ textAlign: 'center' }}>
        <button type="button" className="nt-link" onClick={onRecover}>
          ¿Olvidaste tu contraseña?
        </button>
      </div>
    </form>
  )
}