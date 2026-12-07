import { LogOut } from 'lucide-react'
import LogoSlot from './LogoSlot'
import { ROLE_LABEL } from '../../context/AuthContext'

/** Barra flotante tipo "dock". items: [{ key, label, icon }] */
export default function FloatingNavbar({ items = [], active, onChange, user, onLogout }) {
  return (
    <header className="nt-dock" role="navigation">
      <div className="nt-dock__brand">
        <LogoSlot size={38} />
        <span>NatiCo</span>
      </div>

      <nav className="nt-dock__tabs">
        {items.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            className={`nt-tab ${active === key ? 'is-active' : ''}`}
            onClick={() => onChange?.(key)}
            aria-label={label}
            aria-current={active === key ? 'page' : undefined}
          >
            {Icon && <Icon size={17} strokeWidth={1.9} />}
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="nt-dock__user">
        {user && (
          <div className="nt-dock__who">
            <b>{user.full_name}</b>
            <small>{ROLE_LABEL[user.role]}</small>
          </div>
        )}
        <button type="button" className="nt-btn nt-btn--ghost nt-btn--icon" onClick={onLogout} title="Cerrar sesión" aria-label="Cerrar sesión">
          <LogOut size={16} />
        </button>
      </div>
    </header>
  )
}
