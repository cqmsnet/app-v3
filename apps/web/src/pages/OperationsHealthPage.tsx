import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Activity, RefreshCw } from 'lucide-react'
import { formatSen } from '../lib/payments'
import {
  getOperationsHealth,
  type OperationsHealthReport,
} from '../lib/reports'

function currentMonth() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .slice(0, 7)
}

export function OperationsHealthPage() {
  const [searchParams] = useSearchParams()
  const [periodMonth, setPeriodMonth] = useState(
    searchParams.get('periodMonth') ?? currentMonth(),
  )
  const [data, setData] = useState<OperationsHealthReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await getOperationsHealth(periodMonth))
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Kesihatan operasi tidak dapat dimuatkan.',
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
          <span className="eyebrow">Reports</span>
          <h2>Operations health</h2>
          <p>Pantau queue, invois, bayaran dan integriti data.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/reports/operations">
            Operational report
          </Link>
          <button
            className="btn btn-primary"
            type="button"
            disabled={loading}
            onClick={() => void load()}
          >
            <RefreshCw className="icon" aria-hidden="true" />
            Refresh
          </button>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Health period</h3>
            <p className="card-subtitle">Pilih bulan semakan.</p>
          </div>
          <span className="badge badge-info">
            <Activity className="icon" aria-hidden="true" />
            Live
          </span>
        </div>
        <div className="filter-bar">
          <div className="filter-field">
            <label htmlFor="health-month">Month</label>
            <input
              className="input"
              id="health-month"
              type="month"
              value={periodMonth}
              onChange={(event) => setPeriodMonth(event.target.value)}
            />
          </div>
        </div>
      </section>

      {loading && !data ? (
        <section className="card card-pad">
          <p className="muted">Memuatkan kesihatan operasi…</p>
        </section>
      ) : null}

      {data ? (
        <>
          <section className="report-summary">
            <div className="report-summary-item">
              <span>Pending notifications</span>
              <strong>{data.notifications.pending}</strong>
            </div>
            <div className="report-summary-item">
              <span>Failed notifications</span>
              <strong>{data.notifications.failed}</strong>
            </div>
            <div className="report-summary-item">
              <span>Unpaid invoices</span>
              <strong>{data.invoices.unpaid + data.invoices.partial}</strong>
            </div>
            <div className="report-summary-item">
              <span>Pending payouts</span>
              <strong>{data.payouts.pendingApprovals}</strong>
            </div>
          </section>

          <section className="grid-12">
            <article className="card card-pad span-6">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Data health</h3>
                  <p className="card-subtitle">Integriti pelajar dan kelas</p>
                </div>
              </div>
              <div className="summary-list">
                <div className="summary-row">
                  <span>Active students without teacher</span>
                  <strong>{data.dataHealth.activeStudentsWithoutTeacher}</strong>
                </div>
                <div className="summary-row">
                  <span>Active students without class</span>
                  <strong>{data.dataHealth.activeStudentsWithoutClass}</strong>
                </div>
                <div className="summary-row">
                  <span>Students with multiple active classes</span>
                  <strong>{data.dataHealth.studentsWithMultipleActiveClasses}</strong>
                </div>
                <div className="summary-row">
                  <span>Active classes without schedule</span>
                  <strong>{data.dataHealth.activeClassesWithoutSchedule}</strong>
                </div>
              </div>
            </article>

            <article className="card card-pad span-6">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Finance exceptions</h3>
                  <p className="card-subtitle">Invois dan bayaran</p>
                </div>
              </div>
              <div className="summary-list">
                <div className="summary-row">
                  <span>Unpaid invoices</span>
                  <strong>
                    {data.invoices.unpaid} ·{' '}
                    {formatSen(data.invoices.unpaidAmountSen)}
                  </strong>
                </div>
                <div className="summary-row">
                  <span>Partial invoices</span>
                  <strong>
                    {data.invoices.partial} ·{' '}
                    {formatSen(data.invoices.partialAmountSen)}
                  </strong>
                </div>
                <div className="summary-row">
                  <span>Pending payments</span>
                  <strong>{data.payments.pending}</strong>
                </div>
                <div className="summary-row">
                  <span>Failed payments</span>
                  <strong>{data.payments.failed}</strong>
                </div>
              </div>
            </article>
          </section>

          <section className="card table-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Recent failed notifications</h3>
                <p className="card-subtitle">
                  Perlu retry atau semakan provider.
                </p>
              </div>
              <Link className="row-action" to="/notifications">
                Open notifications
              </Link>
            </div>
            {data.notifications.recentFailed.length === 0 ? (
              <div className="table-empty">
                <p>Tiada notifikasi gagal.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Created</th>
                      <th>Recipient</th>
                      <th>Template</th>
                      <th>Attempts</th>
                      <th>Error</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.notifications.recentFailed.map((row) => (
                      <tr key={row.uuid}>
                        <td className="num">
                          {new Date(row.createdAt).toLocaleString('ms-MY')}
                        </td>
                        <td>{row.recipient}</td>
                        <td>{row.templateKey}</td>
                        <td className="num">{row.attempts}</td>
                        <td>{row.error ?? '—'}</td>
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
