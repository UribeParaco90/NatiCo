const TZ = 'America/Bogota'

export const cop = (n) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(n) || 0)

export const pct = (n) => `${(Number(n) || 0).toFixed(1).replace('.', ',')}%`

/** 'YYYY-MM-DD' -> '5 dic 2026' (sin desfase de zona horaria) */
export const fmtDate = (value) => {
  if (!value) return '—'
  const [y, m, d] = String(value).slice(0, 10).split('-').map(Number)
  return new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(y, m - 1, d))
}

export const fmtDateTime = (iso) =>
  iso
    ? new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: TZ }).format(new Date(iso))
    : '—'

/** Valor para <input type="datetime-local"> en hora de Colombia */
export const toLocalInput = (iso) =>
  (iso ? new Date(iso) : new Date()).toLocaleString('sv-SE', { timeZone: TZ }).slice(0, 16).replace(' ', 'T')

/** Valor del input datetime-local -> ISO con zona de Colombia (UTC-5, sin horario de verano) */
export const toBogotaISO = (local) => (local ? `${local}:00-05:00` : null)

export const todayISO = () => new Date().toLocaleDateString('sv-SE', { timeZone: TZ })

/** Convierte el error de axios en un texto legible en español */
export const errorMessage = (err) => {
  const detail = err?.response?.data?.detail
  if (err?.code === 'ECONNABORTED') return 'El servidor tardó demasiado en responder. Intenta de nuevo en unos segundos.'
  if (!err?.response) return 'No se pudo conectar con el servidor. Revisa tu conexión o inténtalo de nuevo en un momento.'
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail.length) {
    return detail
      .map((d) => (d.msg || '').replace(/^Value error, /, ''))
      .filter(Boolean)
      .join(' · ')
  }
  return 'Ocurrió un error inesperado.'
}

export const BANCOS_CO = [
  'Bancolombia', 'Davivienda', 'Banco de Bogotá', 'BBVA Colombia', 'Banco de Occidente', 'Banco Popular',
  'AV Villas', 'Banco Caja Social', 'Scotiabank Colpatria', 'Itaú', 'Banco Agrario', 'Bancoomeva',
  'Banco Falabella', 'Banco Pichincha', 'GNB Sudameris', 'Bancamía', 'Nequi', 'Daviplata', 'Nu Colombia',
  'Lulo Bank', 'Otro',
]
