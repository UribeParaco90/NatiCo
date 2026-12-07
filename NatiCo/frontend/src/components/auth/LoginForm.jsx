import { useState } from 'react'
import { ArrowRight, Loader2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { errorMessage } from '../../utils/format'
import { Field, PasswordInput } from '../common/Field'

export default function LoginForm({ onRecover }) {
  const { login } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(username, password) // el @usuario se normaliza solo (minúsculas y @)
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="nt-stack" style={{ gap: 18 }}>
      <Field label="Usuario">
        <div className="nt-prefix">
          <span>@</span>
          <input
            className="form-control"
            value={username.replace(/^@/, '')}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="tu.usuario"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            required
          />
        </div>
      </Field>

      <Field label="Contraseña" error={error}>
        <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="••••••••" />
      </Field>

      <button className="nt-btn nt-btn--primary nt-btn--block" disabled={busy || !username || !password}>
        {busy ? <Loader2 size={17} className="nt-spin" /> : <>Ingresar <ArrowRight size={17} /></>}
      </button>

      <div style={{ textAlign: 'center' }}>
        <button type="button" className="nt-link" onClick={onRecover}>
          ¿Olvidaste tu contraseña?
        </button>
      </div>
    </form>
  )
}
