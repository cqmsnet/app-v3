import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Wallet } from 'lucide-react'
import { formatSen } from '../lib/payments'
import {
  getPayoutReport,
  type PayoutReport,
} from '../lib/payouts'

function currentMonth() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .slice(0, 7)
}

export function PayoutReportPage() {
  const [searchParams] = useSearchParams()
  const [periodMonth, setPeriodMonth] = useState(
    searchParams.get('periodMonth') ?? currentMonth(),
  )
  const [data, setData] = useState<PayoutReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await getPayoutReport(periodMonth))
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Laporan payout tidak dapat dimuatkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodMonth])

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Finance</span>
          <h2>Payout reports</h2>
          <p>Ringkasan payout, kelulusan dan bukti bayaran.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/payouts">
            <ArrowLeft className="icon" aria-hidden="true" />
            Back to payouts
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Report period</h3>
            <p className="card-subtitle">Pilih bulan laporan payout.</p>
          </div>
          <span className="badge badge-info">
            <Wallet className="icon" aria-hidden="true" />
            Manual payouts
          </span>
        </div>
        <div className="filter-bar">
          <div className="filter-field">
            <label htmlFor="payout-report-month">Month</label>
            <input
              className="input"
              id="payout-report-month"
              type="month"
              value={periodMonth}
              onChange={(event) => setPeriodMonth(event.target.value)}
            />
          </div>
        </div>
      </section>

      {loading && !data ? (
        <section className="card card-pad">
          <p className="muted">Memuatkan laporan payout…</p>
        </section>
      ) : null}

      {data ? (
        <>
          <section className="report-summary">
            <div className="report-summary-item">
              <span>Draft</span>
              <strong>
                {data.statusCounts.draft} ·{' '}
                {formatSen(data.statusAmounts.draft)}
              </strong>
            </div>
            <div className="report-summary-item">
              <span>Submitted</span>
              <strong>
                {data.statusCounts.submitted} ·{' '}
                {formatSen(data.statusAmounts.submitted)}
              </strong>
            </div>
            <div className="report-summary-item">
              <span>Approved</span>
              <strong>
                {data.statusCounts.approved} ·{' '}
                {formatSen(data.statusAmounts.approved)}
              </strong>
            </div>
            <div className="report-summary-item">
              <span>Paid</span>
              <strong>
                {data.statusCounts.paid} · {formatSen(data.statusAmounts.paid)}
              </strong>
            </div>
          </section>

          <section className="card table-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">By teacher</h3>
                <p className="card-subtitle">
                  Lesson totals are for reference only; payout is manual.
                </p>
              </div>
            </div>
            {data.byTeacher.length === 0 ? (
              <div className="table-empty">
                <p>Tiada payout untuk bulan ini.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Teacher</th>
                      <th>Payouts</th>
                      <th>Amount</th>
                      <th>Proofs</th>
                      <th>Lessons</th>
                      <th>Lesson credit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.byTeacher.map((row) => (
                      <tr key={row.teacherUuid}>
                        <td>
                          {row.teacherCode}
                          <span className="cell-person-meta">
                            {' '}
                            · {row.teacherName}
                          </span>
                        </td>
                        <td className="num">{row.payoutCount}</td>
                        <td className="num">{formatSen(row.amountSen)}</td>
                        <td className="num">{row.proofCount}</td>
                        <td className="num">{row.lessonCount}</td>
                        <td className="num">{row.lessonCredit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card table-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Pending approvals</h3>
                <p className="card-subtitle">
                  Payout submitted dan menunggu kelulusan.
                </p>
              </div>
              <span className="badge badge-warning">
                {data.pending.length} menunggu
              </span>
            </div>
            {data.pending.length === 0 ? (
              <div className="table-empty">
                <p>Tiada payout menunggu kelulusan.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Teacher</th>
                      <th>Amount</th>
                      <th>Submitted</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.pending.map((row) => (
                      <tr key={row.uuid}>
                        <td>{row.periodMonth}</td>
                        <td>
                          {row.teacherCode} · {row.teacherName}
                        </td>
                        <td className="num">{formatSen(row.amountSen)}</td>
                        <td className="num">
                          {new Date(row.createdAt).toLocaleDateString('ms-MY')}
                        </td>
                        <td>
                          <Link
                            className="row-action"
                            to={`/payouts/${row.uuid}`}
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </>
  )
}
