import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { Check, CircleAlert } from 'lucide-react'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])

  const push = useCallback((message, tone = 'ok') => {
    const id = Math.random().toString(36).slice(2)
    setItems((list) => [...list, { id, message, tone }])
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), tone === 'error' ? 6000 : 3500)
  }, [])

  const api = useMemo(() => ({ ok: (m) => push(m, 'ok'), error: (m) => push(m, 'error') }), [push])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="nt-toasts" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`nt-toast ${t.tone === 'error' ? 'nt-toast--error' : ''}`}>
            {t.tone === 'error' ? <CircleAlert size={16} /> : <Check size={16} strokeWidth={3} />}
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast debe usarse dentro de <ToastProvider>')
  return ctx
}
