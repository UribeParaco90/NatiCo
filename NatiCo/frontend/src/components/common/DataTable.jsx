/**
 * columns: [{ key, header, render?(row), align?: 'right'|'center', className? }]
 */
export default function DataTable({ columns, rows, rowKey = 'id', empty = 'Sin registros todavía.', minWidth }) {
  return (
    <div className="nt-table-wrap">
      <table className="nt-table" style={minWidth ? { minWidth } : undefined}>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={c.align ? `is-${c.align}` : ''}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length}>
                <div className="nt-empty">{empty}</div>
              </td>
            </tr>
          ) : (
            rows.map((row, i) => (
              <tr key={row[rowKey] ?? i}>
                {columns.map((c) => (
                  <td key={c.key} className={`${c.align ? `is-${c.align}` : ''} ${c.className || ''}`}>
                    {c.render ? c.render(row) : row[c.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}
