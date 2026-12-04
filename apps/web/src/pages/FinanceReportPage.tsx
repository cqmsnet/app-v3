import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeftRight, BarChart3, Download, RefreshCw } from 'lucide-react'
import {
  formatSen,
  getFinanceReport,
  type FinanceReport,
} from '../lib/payments'

function currentMonth() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .slice(0, 7)
}

export function FinanceReportPage() {
  const [searchParams] = useSearchParams()
  const [periodMonth, setPeriodMonth] = useState(
    searchParams.get('periodMonth') ?? currentMonth(),
  )
  const [data, setData] = useState<FinanceReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await getFinanceReport(periodMonth))
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Laporan kewangan tidak dapat dimuatkan.',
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
          <h2>Finance report</h2>
          <p>Ringkasan invois, kutipan dan resit bulanan.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/payments/reconciliation">
            <ArrowLeftRight className="icon" aria-hidden="true" />
            Reconciliation
          </Link>
          <a
            className="btn btn-secondary"
            href={`/api/v1/reports/finance/export?periodMonth=${periodMonth}`}
          >
            <Download className="icon" aria-hidden="true" />
            Export CSV
          </a>
          <button
            className="btn btn-secondary"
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
            <h3 className="card-title">Report period</h3>
            <p className="card-subtitle">Pilih bulan laporan kewangan.</p>
          </div>
          <span className="badge badge-info">
            <BarChart3 className="icon" aria-hidden="true" />
            Finance
          </span>
        </div>
        <div className="filter-bar">
          <div className="filter-field">
            <label htmlFor="finance-report-month">Month</label>
            <input
              className="input"
              id="finance-report-month"
              type="month"
              value={periodMonth}
              onChange={(event) => setPeriodMonth(event.target.value)}
            />
          </div>
        </div>
      </section>

      {loading && !data ? (
        <section className="card card-pad">
          <p className="muted">Memuatkan laporan kewangan…</p>
        </section>
      ) : null}

      {data ? (
        <>
          <section className="report-summary">
            <div className="report-summary-item">
              <span>Invoiced</span>
              <strong>{formatSen(data.invoices.amountSen)}</strong>
            </div>
            <div className="report-summary-item">
              <span>Collected</span>
              <strong>{formatSen(data.collectedSen)}</strong>
            </div>
            <div className="report-summary-item">
              <span>Outstanding</span>
              <strong>{formatSen(data.outstandingSen)}</strong>
            </div>
            <div className="report-summary-item">
              <span>Receipts</span>
              <strong>{data.receipts.count}</strong>
            </div>
          </section>

          <section className="grid-12">
            <article className="card card-pad span-6">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Invoices</h3>
                  <p className="card-subtitle">Status invois bulan ini</p>
                </div>
              </div>
              <div className="summary-list">
                <div className="summary-row">
                  <span>Issued</span>
                  <strong>{data.invoices.issued}</strong>
                </div>
                <div className="summary-row">
                  <span>Unpaid</span>
                  <strong>{data.invoices.unpaid}</strong>
                </div>
                <div className="summary-row">
                  <span>Partial</span>
                  <strong>{data.invoices.partial}</strong>
                </div>
                <div className="summary-row">
                  <span>Paid</span>
                  <strong>{data.invoices.paid}</strong>
                </div>
                <div className="summary-row">
                  <span>Void</span>
                  <strong>{data.invoices.void}</strong>
                </div>
              </div>
            </article>

            <article className="card table-card span-6">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Collections</h3>
                  <p className="card-subtitle">Mengikut kaedah bayaran</p>
                </div>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Method</th>
                      <th>Count</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.collections.length === 0 ? (
                      <tr>
                        <td colSpan={3}>Tiada kutipan.</td>
                      </tr>
                    ) : (
                      data.collections.map((row) => (
                        <tr key={row.method}>
                          <td>{row.method}</td>
                          <td className="num">{row.count}</td>
                          <td className="num">{formatSen(row.amountSen)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </article>
          </section>

          <section className="card card-pad">
            <div className="card-header">
              <div>
                <h3 className="card-title">Receipts</h3>
                <p className="card-subtitle">Resit yang dikeluarkan</p>
              </div>
            </div>
            <div className="report-summary">
              <div className="report-summary-item">
                <span>Receipt count</span>
                <strong>{data.receipts.count}</strong>
              </div>
              <div className="report-summary-item">
                <span>Receipt amount</span>
                <strong>{formatSen(data.receipts.amountSen)}</strong>
              </div>
              <div className="report-summary-item">
                <span>Collected</span>
                <strong>{formatSen(data.collectedSen)}</strong>
              </div>
              <div className="report-summary-item">
                <span>Outstanding</span>
                <strong>{formatSen(data.outstandingSen)}</strong>
              </div>
            </div>
          </section>

          <section className="grid-12">
            <article className="card card-pad span-6">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Payouts</h3>
                  <p className="card-subtitle">Manual payout status</p>
                </div>
              </div>
              <div className="summary-list">
                <div className="summary-row">
                  <span>Draft</span>
                  <strong>{data.payouts.draft}</strong>
                </div>
                <div className="summary-row">
                  <span>Submitted</span>
                  <strong>{data.payouts.submitted}</strong>
                </div>
                <div className="summary-row">
                  <span>Approved</span>
                  <strong>{data.payouts.approved}</strong>
                </div>
                <div className="summary-row">
                  <span>Paid</span>
                  <strong>
                    {data.payouts.paid} · {formatSen(data.payouts.paidSen)}
                  </strong>
                </div>
                <div className="summary-row">
                  <span>Pending amount</span>
                  <strong>{formatSen(data.payouts.pendingSen)}</strong>
                </div>
              </div>
            </article>

            <article className="card card-pad span-6">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Credits</h3>
                  <p className="card-subtitle">Monthly credit movement</p>
                </div>
              </div>
              <div className="summary-list">
                <div className="summary-row">
                  <span>Granted</span>
                  <strong>{data.credits.granted}</strong>
                </div>
                <div className="summary-row">
                  <span>Used</span>
                  <strong>{data.credits.used}</strong>
                </div>
                <div className="summary-row">
                  <span>Burned</span>
                  <strong>{data.credits.burned}</strong>
                </div>
                <div className="summary-row">
                  <span>Carry forward</span>
                  <strong>{data.credits.carryForward}</strong>
                </div>
                <div className="summary-row">
                  <span>Manual adjustment</span>
                  <strong>{data.credits.manualAdjustment}</strong>
                </div>
              </div>
            </article>
          </section>
        </>
      ) : null}
    </>
  )
}
