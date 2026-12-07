import { useEffect, useState } from 'react'
import { AlertTriangle, History, Landmark, Loader2, Plus, Wallet } from 'lucide-react'
import IslandCard from '../common/IslandCard'
import DataTable from '../common/DataTable'
import MonoBadge from '../common/MonoBadge'
import Modal from '../common/Modal'
import { Field } from '../common/Field'
import { useToast } from '../common/Toast'
import { createLoan, getLoanPayments, getLoans, payLoan, toggleMora } from '../../api/adminApi'
import { cop, errorMessage, fmtDate, todayISO } from '../../utils/format'

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100

const statusBadge = (s) => (s === 'activo' ? <MonoBadge>Activo</MonoBadge> : s === 'mora' ? <MonoBadge tone="outline" icon={AlertTriangle}>En mora</MonoBadge> : <MonoBadge tone="muted">Pagado</MonoBadge>)

export default function LoansManager({ members, version, onChanged }) {
  const toast = useToast()
  const [loans, setLoans] = useState([])
  const [f, setF] = useState({ socio_id: '', principal_amount: '', interest_rate_percent: '2', term_months: '6', disbursed_at: todayISO() })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [payLoanRow, setPayLoanRow] = useState(null)
  const [payForm, setPayForm] = useState({ payment_amount: '', payment_date: todayISO() })
  const [payError, setPayError] = useState('')
  const [history, setHistory] = useState(null) // { loan, payments }

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))

  const load = () => getLoans().then(setLoans).catch((e) => toast.error(errorMessage(e)))
  useEffect(() => { load() }, [version]) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await createLoan({
        socio_id: Number(f.socio_id), principal_amount: Number(f.principal_amount),
        interest_rate_percent: Number(f.interest_rate_percent), term_months: Number(f.term_months), disbursed_at: f.disbursed_at,
      })
      toast.ok('Préstamo registrado')
      setF((s) => ({ ...s, principal_amount: '' }))
      onChanged()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  // Vista previa del desglose de un abono (misma regla que el servidor)
  const preview = (() => {
    if (!payLoanRow || !payForm.payment_amount) return null
    const remaining = Number(payLoanRow.remaining_principal)
    const due = round2((remaining * Number(payLoanRow.interest_rate_percent)) / 100)
    const pay = Number(payForm.payment_amount)
    const interest = Math.min(pay, due)
    const principal = round2(pay - interest)
    return { due, interest, principal, balance: round2(remaining - principal), tooMuch: pay > remaining + due }
  })()

  const openPay = (loan) => {
    setPayLoanRow(loan)
    setPayForm({ payment_amount: '', payment_date: todayISO() })
    setPayError('')
  }

  const submitPay = async (e) => {
    e.preventDefault()
    setBusy(true)
    setPayError('')
    try {
      await payLoan(payLoanRow.id, { payment_amount: Number(payForm.payment_amount), payment_date: payForm.payment_date })
      toast.ok('Abono registrado')
      setPayLoanRow(null)
      onChanged()
    } catch (err) {
      setPayError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const openHistory = async (loan) => {
    try {
      setHistory({ loan, payments: await getLoanPayments(loan.id) })
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const mora = async (loan) => {
    try {
      await toggleMora(loan.id)
      toast.ok(loan.status === 'mora' ? 'Préstamo al día' : 'Préstamo marcado en mora')
      onChanged()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const columns = [
    { key: 'socio', header: 'Socio', render: (l) => (<><b>{l.socio_name}</b><div className="nt-faint" style={{ fontSize: '0.78rem' }}>{fmtDate(l.disbursed_at)} · {l.term_months} {l.term_months === 1 ? 'mes' : 'meses'}</div></>) },
    { key: 'cap', header: 'Capital', align: 'right', render: (l) => <span className="nt-num">{cop(l.principal_amount)}</span> },
    { key: 'rate', header: 'Tasa', align: 'right', render: (l) => <span className="nt-num">{Number(l.interest_rate_percent)}%</span> },
    { key: 'bal', header: 'Saldo', align: 'right', render: (l) => <b className="nt-num">{cop(l.remaining_principal)}</b> },
    { key: 'due', header: 'Interés del periodo', align: 'right', render: (l) => <span className="nt-num nt-muted">{l.status === 'pagado' ? '—' : cop(l.interest_due)}</span> },
    { key: 'paid', header: 'Intereses pagados', align: 'right', render: (l) => <span className="nt-num nt-muted">{cop(l.total_interest_paid)}</span> },
    { key: 'st', header: 'Estado', render: (l) => statusBadge(l.status) },
    {
      key: 'act', header: '', align: 'right',
      render: (l) => (
        <div className="nt-row" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap', gap: 6 }}>
          {l.status !== 'pagado' && <button type="button" className="nt-btn nt-btn--primary nt-btn--sm" onClick={() => openPay(l)}><Wallet size={14} /> Abonar</button>}
          {l.status !== 'pagado' && <button type="button" className="nt-btn nt-btn--ghost nt-btn--sm" onClick={() => mora(l)} title="Alternar mora"><AlertTriangle size={14} /></button>}
          <button type="button" className="nt-btn nt-btn--ghost nt-btn--sm" onClick={() => openHistory(l)} title="Historial de abonos"><History size={14} /></button>
        </div>
      ),
    },
  ]

  return (
    <div className="nt-stack">
      <IslandCard title="Nuevo préstamo" icon={Landmark}>
        <form onSubmit={submit} className="nt-stack" style={{ gap: 14 }}>
          <div className="nt-grid nt-grid--3">
            <Field label="Socio">
              <select className="form-select" value={f.socio_id} onChange={set('socio_id')} required>
                <option value="">Selecciona…</option>
                {members.map((m) => <option key={m.socio_id} value={m.socio_id}>{m.full_name}</option>)}
              </select>
            </Field>
            <Field label="Capital (COP)" hint={f.principal_amount ? cop(f.principal_amount) : undefined}>
              <input className="form-control nt-num" type="number" min="1" step="any" value={f.principal_amount} onChange={set('principal_amount')} required />
            </Field>
            <Field label="Tasa de interés (% por periodo)">
              <input className="form-control nt-num" type="number" min="0" max="100" step="0.01" value={f.interest_rate_percent} onChange={set('interest_rate_percent')} required />
            </Field>
            <Field label="Plazo (meses)">
              <input className="form-control nt-num" type="number" min="1" max="120" value={f.term_months} onChange={set('term_months')} required />
            </Field>
            <Field label="Fecha de desembolso">
              <input className="form-control" type="date" value={f.disbursed_at} onChange={set('disbursed_at')} required />
            </Field>
          </div>
          {error && <div className="nt-error">{error}</div>}
          <div>
            <button className="nt-btn nt-btn--primary" disabled={busy || !f.socio_id || !f.principal_amount}>
              {busy ? <Loader2 size={16} className="nt-spin" /> : <><Plus size={16} /> Registrar préstamo</>}
            </button>
          </div>
        </form>
      </IslandCard>

      <IslandCard flush title="Préstamos de la natillera" icon={Wallet}>
        <DataTable columns={columns} rows={loans} empty="Aún no hay préstamos registrados." minWidth={980} />
      </IslandCard>

      {/* Abono */}
      <Modal open={Boolean(payLoanRow)} onClose={() => setPayLoanRow(null)} title={`Abono · ${payLoanRow?.socio_name || ''}`}>
        {payLoanRow && (
          <form onSubmit={submitPay} className="nt-stack" style={{ gap: 14 }}>
            <div className="nt-split">
              <div><small>Saldo capital</small><b>{cop(payLoanRow.remaining_principal)}</b></div>
              <div><small>Interés del periodo</small><b>{cop(payLoanRow.interest_due)}</b></div>
              <div><small>Total para saldar</small><b>{cop(Number(payLoanRow.remaining_principal) + Number(payLoanRow.interest_due))}</b></div>
            </div>
            <div className="nt-row">
              <button type="button" className="nt-chip" onClick={() => setPayForm((s) => ({ ...s, payment_amount: String(payLoanRow.interest_due) }))}>Solo interés</button>
              <button type="button" className="nt-chip" onClick={() => setPayForm((s) => ({ ...s, payment_amount: String(round2(Number(payLoanRow.remaining_principal) + Number(payLoanRow.interest_due))) }))}>Saldar todo</button>
            </div>
            <div className="nt-grid nt-grid--2">
              <Field label="Valor del abono (COP)">
                <input className="form-control nt-num" type="number" min="1" step="any" value={payForm.payment_amount} onChange={(e) => setPayForm((s) => ({ ...s, payment_amount: e.target.value }))} required autoFocus />
              </Field>
              <Field label="Fecha del abono">
                <input className="form-control" type="date" value={payForm.payment_date} onChange={(e) => setPayForm((s) => ({ ...s, payment_date: e.target.value }))} required />
              </Field>
            </div>
            {preview && (
              <div className="nt-split">
                <div><small>A interés</small><b>{cop(preview.interest)}</b></div>
                <div><small>A capital</small><b>{cop(preview.principal)}</b></div>
                <div><small>Saldo después</small><b>{cop(preview.balance)}</b></div>
              </div>
            )}
            {preview?.tooMuch && <div className="nt-error">El abono supera lo adeudado.</div>}
            {payError && <div className="nt-error">{payError}</div>}
            <button className="nt-btn nt-btn--primary" disabled={busy || !payForm.payment_amount || preview?.tooMuch}>
              {busy ? <Loader2 size={16} className="nt-spin" /> : 'Registrar abono'}
            </button>
          </form>
        )}
      </Modal>

      {/* Historial */}
      <Modal open={Boolean(history)} onClose={() => setHistory(null)} title={`Historial · ${history?.loan.socio_name || ''}`} wide>
        {history && (
          <DataTable
            rows={history.payments}
            empty="Este préstamo aún no tiene abonos."
            minWidth={560}
            columns={[
              { key: 'd', header: 'Fecha', render: (p) => fmtDate(p.payment_date) },
              { key: 'a', header: 'Abono', align: 'right', render: (p) => <b className="nt-num">{cop(p.payment_amount)}</b> },
              { key: 'i', header: 'Interés', align: 'right', render: (p) => <span className="nt-num nt-muted">{cop(p.interest_covered)}</span> },
              { key: 'c', header: 'Capital', align: 'right', render: (p) => <span className="nt-num nt-muted">{cop(p.principal_covered)}</span> },
              { key: 'b', header: 'Saldo', align: 'right', render: (p) => <span className="nt-num">{cop(p.balance_after)}</span> },
            ]}
          />
        )}
      </Modal>
    </div>
  )
}
