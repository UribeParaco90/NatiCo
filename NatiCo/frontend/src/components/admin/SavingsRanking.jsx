import { Trophy } from 'lucide-react'
import IslandCard from '../common/IslandCard'
import DataTable from '../common/DataTable'
import { cop, pct } from '../../utils/format'

/** Ranking de socios por ahorro neto y su participación en el total. */
export default function SavingsRanking({ ranking }) {
  const columns = [
    { key: 'pos', header: '#', render: (r) => <span className={`nt-rank ${r.posicion === 1 ? 'is-first' : ''}`}>{r.posicion}</span> },
    { key: 'name', header: 'Socio', render: (r) => (<><b>{r.full_name}</b><div className="nt-faint nt-num" style={{ fontSize: '0.78rem' }}>{r.username}</div></>) },
    { key: 'neto', header: 'Ahorro neto', align: 'right', render: (r) => <b className="nt-num">{cop(r.neto)}</b> },
    {
      key: 'part', header: 'Participación',
      render: (r) => (
        <div className="nt-row" style={{ flexWrap: 'nowrap', gap: 10 }}>
          <div className="nt-bar" style={{ flex: 1 }}><i style={{ width: `${Math.min(r.participacion, 100)}%` }} /></div>
          <span className="nt-num nt-muted" style={{ fontSize: '0.8rem', minWidth: 52, textAlign: 'right' }}>{pct(r.participacion)}</span>
        </div>
      ),
    },
  ]
  return (
    <IslandCard flush title="Ranking de ahorradores" icon={Trophy}>
      <DataTable columns={columns} rows={ranking?.items || []} rowKey="socio_id" empty="Aún no hay socios en tu natillera." minWidth={520} />
    </IslandCard>
  )
}
