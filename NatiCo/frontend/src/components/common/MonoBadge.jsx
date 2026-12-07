/**
 * Insignia monocromática. Jerarquía sin color:
 *  - solid   : relleno blanco sólido  (Activo, Pagado, Ganador, +Abono)
 *  - outline : contorno blanco        (Pendiente, -Descuento)
 *  - muted   : gris translúcido       (Cerrado o sin inversión)
 */
export default function MonoBadge({ tone = 'solid', icon: Icon, children }) {
  return (
    <span className={`nt-badge nt-badge--${tone}`}>
      {Icon && <Icon size={12} strokeWidth={2.4} />}
      {children}
    </span>
  )
}
