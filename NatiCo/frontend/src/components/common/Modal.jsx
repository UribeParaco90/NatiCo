import { useEffect } from 'react'
import { X } from 'lucide-react'

export default function Modal({ open, title, onClose, wide = false, children }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="nt-modal" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()} role="dialog" aria-modal="true" aria-label={title}>
      <div className={`nt-modal__panel ${wide ? 'nt-modal__panel--wide' : ''}`}>
        <div className="nt-row nt-row--between" style={{ marginBottom: 18, flexWrap: 'nowrap' }}>
          <h3 style={{ fontSize: '1.15rem' }}>{title}</h3>
          <button type="button" className="nt-btn nt-btn--ghost nt-btn--icon" onClick={onClose} aria-label="Cerrar">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
