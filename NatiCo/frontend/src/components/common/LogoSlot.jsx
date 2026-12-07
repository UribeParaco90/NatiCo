import { useState } from 'react'
import { ImagePlus } from 'lucide-react'

/**
 * ESPACIO RESERVADO PARA EL LOGO DE NATICO
 * ----------------------------------------
 * Copia tu logo en  frontend/public/logo.png  (o cambia LOGO_SRC, p. ej. '/logo.svg').
 * Mientras el archivo no exista se muestra un recuadro punteado con un ícono.
 */
export const LOGO_SRC = '/logo.png'

export default function LogoSlot({ size = 44, className = '' }) {
  const [failed, setFailed] = useState(false)
  return (
    <div
      className={`nt-logo ${failed ? 'is-empty' : ''} ${className}`}
      style={{ width: size, height: size, borderRadius: Math.max(10, size * 0.28) }}
      title={failed ? 'Espacio para el logo de NatiCo' : 'NatiCo'}
    >
      {failed ? (
        <ImagePlus size={Math.round(size * 0.4)} strokeWidth={1.6} aria-label="Espacio para el logo" />
      ) : (
        <img src={LOGO_SRC} alt="NatiCo" onError={() => setFailed(true)} />
      )}
    </div>
  )
}
