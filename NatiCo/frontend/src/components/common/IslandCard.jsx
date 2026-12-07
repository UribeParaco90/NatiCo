export default function IslandCard({ title, icon: Icon, action, variant = 'glass', flush = false, className = '', style, children }) {
  const cls = ['nt-island', variant === 'white' && 'nt-island--white', flush && 'nt-island--flush', className].filter(Boolean).join(' ')
  return (
    <section className={cls} style={style}>
      {(title || action) && (
        <header className="nt-island__head" style={flush ? { padding: '20px 22px 0', marginBottom: 12 } : undefined}>
          {title && (
            <h3 className="nt-island__title">
              {Icon && (
                <span className="nt-island__icon">
                  <Icon size={17} strokeWidth={1.8} />
                </span>
              )}
              {title}
            </h3>
          )}
          <span className="nt-spacer" />
          {action}
        </header>
      )}
      {children}
    </section>
  )
}
