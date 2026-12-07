import { useState } from 'react'
import { Loader2, ShieldCheck } from 'lucide-react'
import Modal from '../common/Modal'
import { Field, PasswordInput } from '../common/Field'
import { recoverReset, recoverVerify } from '../../api/authApi'
import { errorMessage } from '../../utils/format'
import { useToast } from '../common/Toast'

/** Recuperación en dos pasos: 1) cédula + fecha de expedición, 2) nueva contraseña. */
export default function RecoverPasswordModal({ open, onClose }) {
  const toast = useToast()
  const [step, setStep] = useState(1)
  const [cedula, setCedula] = useState('')
  const [fecha, setFecha] = useState('')
  const [token, setToken] = useState('')
  const [name, setName] = useState('')
  const [pass1, setPass1] = useState('')
  const [pass2, setPass2] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const close = () => {
    setStep(1); setCedula(''); setFecha(''); setToken(''); setPass1(''); setPass2(''); setError('')
    onClose()
  }

  const verify = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const data = await recoverVerify(cedula, fecha)
      setToken(data.reset_token)
      setName(data.full_name)
      setStep(2)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const reset = async (e) => {
    e.preventDefault()
    if (pass1 !== pass2) return setError('Las contraseñas no coinciden')
    setBusy(true); setError('')
    try {
      const data = await recoverReset(token, pass1)
      toast.ok(data.message)
      close()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={close} title="Recuperar contraseña">
      {step === 1 ? (
        <form onSubmit={verify} className="nt-stack" style={{ gap: 16 }}>
          <p className="nt-muted" style={{ margin: 0 }}>
            Confirma tu identidad con tu número de cédula y la fecha en que fue expedida.
          </p>
          <Field label="Número de cédula">
            <input className="form-control" inputMode="numeric" value={cedula} onChange={(e) => setCedula(e.target.value)} placeholder="1020304050" required />
          </Field>
          <Field label="Fecha de expedición de la cédula" error={error}>
            <input className="form-control" type="date" value={fecha} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setFecha(e.target.value)} required />
          </Field>
          <button className="nt-btn nt-btn--primary" disabled={busy || !cedula || !fecha}>
            {busy ? <Loader2 size={17} className="nt-spin" /> : <><ShieldCheck size={17} /> Verificar identidad</>}
          </button>
        </form>
      ) : (
        <form onSubmit={reset} className="nt-stack" style={{ gap: 16 }}>
          <p className="nt-muted" style={{ margin: 0 }}>
            Hola <b style={{ color: '#fff' }}>{name}</b>, crea tu nueva contraseña (mínimo 8 caracteres, con letras y números).
          </p>
          <Field label="Nueva contraseña">
            <PasswordInput value={pass1} onChange={(e) => setPass1(e.target.value)} autoComplete="new-password" minLength={8} />
          </Field>
          <Field label="Repite la contraseña" error={error}>
            <PasswordInput value={pass2} onChange={(e) => setPass2(e.target.value)} autoComplete="new-password" minLength={8} />
          </Field>
          <button className="nt-btn nt-btn--primary" disabled={busy || pass1.length < 8}>
            {busy ? <Loader2 size={17} className="nt-spin" /> : 'Guardar contraseña'}
          </button>
        </form>
      )}
    </Modal>
  )
}
