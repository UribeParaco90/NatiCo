import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

/** Campo de formulario con etiqueta, pista y error. */
export function Field({ label, hint, error, children, className = '' }) {
  return (
    <label className={`nt-field ${className}`}>
      {label && <span className="nt-label">{label}</span>}
      {children}
      {error ? <span className="nt-error">{error}</span> : hint ? <span className="nt-hint">{hint}</span> : null}
    </label>
  )
}

export function PasswordInput({ value, onChange, placeholder, autoComplete, required = true, ...rest }) {
  const [show, setShow] = useState(false)
  return (
    <div className="nt-pass">
      <input
        className="form-control"
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
        maxLength={64}
        {...rest}
      />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'} tabIndex={-1}>
        {show ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  )
}

/** Control segmentado: options = [{ value, label, icon }] */
export function Segmented({ value, onChange, options }) {
  return (
    <div className="nt-seg" role="tablist">
      {options.map(({ value: v, label, icon: Icon }) => (
        <button key={v} type="button" role="tab" aria-selected={value === v} className={value === v ? 'is-active' : ''} onClick={() => onChange(v)}>
          {Icon && <Icon size={14} />}
          {label}
        </button>
      ))}
    </div>
  )
}

export function Switch({ checked, onChange, children }) {
  return (
    <label className="nt-switch">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <i />
      {children}
    </label>
  )
}
