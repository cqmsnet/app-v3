import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeftRight, BarChart3, RefreshCw } from 'lucide-react'
import {
  formatSen,
  getPaymentReconciliation,
  type PaymentReconciliation,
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

export function PaymentReconciliationPage() {
  const [searchParams] = useSearchParams()
  const [periodMonth, setPeriodMonth] = useState(
    searchParams.get('periodMonth') ?? currentMonth(),
  )
  const [data, setData] = useState<PaymentReconciliation | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await getPaymentReconciliation(periodMonth))
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Rekonsiliasi bayaran tidak dapat dimuatkan.',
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
          <h2>Payment reconciliation</h2>
          <p>Bandingkan invois, bayaran dan pengecualian.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/payments">
            <ArrowLeftRight className="icon" aria-hidden="true" />
            Payments
          </Link>
          <Link className="btn btn-secondary" to="/reports/finance">
            <BarChart3 className="icon" aria-hidden="true" />
            Finance report
          </Link>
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
            <h3 className="card-title">Reconciliation period</h3>
            <p className="card-subtitle">Pilih bulan untuk semakan kewangan.</p>
          </div>
        </div>
        <div className="filter-bar">
          <div className="filter-field">
            <label htmlFor="payment-reconciliation-month">Month</label>
            <input
              className="input"
              id="payment-reconciliation-month"
              type="month"
              value={periodMonth}
              onChange={(event) => setPeriodMonth(event.target.value)}
            />
          </div>
        </div>
      </section>

      {loading && !data ? (
        <section className="card card-pad">
          <p className="muted">Memuatkan rekonsiliasi…</p>
        </section>
      ) : null}

      {data ? (
        <>
          <section className="report-summary">
            <div className="report-summary-item">
              <span>Invoiced</span>
              <strong>{formatSen(data.invoicedSen)}</strong>
            </div>
            <div className="report-summary-item">
              <span>Paid</span>
              <strong>{formatSen(data.paidSen)}</strong>
            </div>
            <div className="report-summary-item">
              <span>Outstanding</span>
              <strong>{formatSen(data.outstandingSen)}</strong>
            </div>
            <div className="report-summary-item">
              <span>Exceptions</span>
              <strong>{data.exceptions.length}</strong>
            </div>
          </section>

          <section className="grid-12">
            <article className="card card-pad span-4">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Invoice status</h3>
                  <p className="card-subtitle">Bilangan invois</p>
                </div>
              </div>
              <div className="summary-list">
                <div className="summary-row">
                  <span>Unpaid</span>
                  <strong>{data.invoiceCounts.unpaid}</strong>
                </div>
                <div className="summary-row">
                  <span>Partial</span>
                  <strong>{data.invoiceCounts.partial}</strong>
                </div>
                <div className="summary-row">
                  <span>Paid</span>
                  <strong>{data.invoiceCounts.paid}</strong>
                </div>
                <div className="summary-row">
                  <span>Void</span>
                  <strong>{data.invoiceCounts.void}</strong>
                </div>
              </div>
            </article>

            <article className="card card-pad span-4">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Payment exceptions</h3>
                  <p className="card-subtitle">Pending dan failed</p>
                </div>
              </div>
              <div className="summary-list">
                <div className="summary-row">
                  <span>Pending</span>
                  <strong>
                    {data.paymentCounts.pending} ·{' '}
                    {formatSen(data.paymentAmounts.pendingSen)}
                  </strong>
                </div>
                <div className="summary-row">
                  <span>Failed</span>
                  <strong>
                    {data.paymentCounts.failed} ·{' '}
                    {formatSen(data.paymentAmounts.failedSen)}
                  </strong>
                </div>
              </div>
            </article>

            <article className="card table-card span-4">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Collections by method</h3>
                  <p className="card-subtitle">Bayaran berjaya</p>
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
                    {data.collectionsByMethod.length === 0 ? (
                      <tr>
                        <td colSpan={3}>Tiada kutipan.</td>
                      </tr>
                    ) : (
                      data.collectionsByMethod.map((row) => (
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

          <section className="card table-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Exception queue</h3>
                <p className="card-subtitle">
                  Bayaran yang memerlukan tindakan
                </p>
              </div>
            </div>
            {data.exceptions.length === 0 ? (
              <div className="table-empty">
                <p>Tiada pengecualian untuk bulan ini.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Student</th>
                      <th>Method</th>
                      <th>Status</th>
                      <th>Amount</th>
                      <th>Reference</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.exceptions.map((row) => (
                      <tr key={row.uuid}>
                        <td className="num">
                          {new Date(row.createdAt).toLocaleDateString('ms-MY')}
                        </td>
                        <td>{row.studentName}</td>
                        <td>{row.method}</td>
                        <td>{row.status}</td>
                        <td className="num">{formatSen(row.amountSen)}</td>
                        <td>{row.vendorReference ?? '—'}</td>
                        <td>
                          {row.invoiceUuid ? (
                            <Link
                              className="row-action"
                              to={`/invoices/${row.invoiceUuid}`}
                            >
                              Invoice
                            </Link>
                          ) : null}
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
