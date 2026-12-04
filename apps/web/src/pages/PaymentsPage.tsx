import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeftRight,
  BarChart3,
  ExternalLink,
  ReceiptText,
  Search,
} from 'lucide-react'
import { fileUrl } from '../lib/files'
import {
  formatSen,
  listPayments,
  type PaymentListResponse,
} from '../lib/payments'

const statusBadge: Record<string, string> = {
  pending: 'badge-warning',
  succeeded: 'badge-success',
  failed: 'badge-danger',
  refunded: 'badge-neutral',
}

export function PaymentsPage() {
  const [data, setData] = useState<PaymentListResponse | null>(null)
  const [periodMonth, setPeriodMonth] = useState('')
  const [status, setStatus] = useState('')
  const [method, setMethod] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const loadRef = useRef(0)

  const load = async () => {
    const requestId = ++loadRef.current
    setLoading(true)
    setError(null)
    try {
      const result = await listPayments({
        periodMonth,
        status,
        method,
        q,
        page,
        perPage: 30,
      })
      if (requestId !== loadRef.current) return
      setData(result)
    } catch (requestError) {
      if (requestId !== loadRef.current) return
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Bayaran tidak dapat dimuatkan.',
      )
    } finally {
      if (requestId === loadRef.current) setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodMonth, status, method, q, page])

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Finance</span>
          <h2>Payments</h2>
          <p>Semak bayaran manual, Billplz dan bukti pembayaran.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/payments/reconciliation">
            <ArrowLeftRight className="icon" aria-hidden="true" />
            Reconciliation
          </Link>
          <Link className="btn btn-secondary" to="/reports/finance">
            <BarChart3 className="icon" aria-hidden="true" />
            Finance report
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Payment records</h3>
            <p className="card-subtitle">
              {loading
                ? 'Memuatkan…'
                : `${data?.pagination.total ?? 0} bayaran ditemui`}
            </p>
          </div>
        </div>

        <div className="filter-bar">
          <div className="filter-field search-field">
            <label htmlFor="payment-search">Search</label>
            <Search className="icon" aria-hidden="true" />
            <input
              className="input"
              id="payment-search"
              type="search"
              placeholder="Student or reference…"
              value={q}
              onChange={(event) => {
                setQ(event.target.value)
                setPage(1)
              }}
            />
          </div>
          <div className="filter-field">
            <label htmlFor="payment-month">Month</label>
            <input
              className="input"
              id="payment-month"
              type="month"
              value={periodMonth}
              onChange={(event) => {
                setPeriodMonth(event.target.value)
                setPage(1)
              }}
            />
          </div>
          <div className="filter-field">
            <label htmlFor="payment-status">Status</label>
            <select
              className="select"
              id="payment-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="succeeded">Succeeded</option>
              <option value="failed">Failed</option>
              <option value="refunded">Refunded</option>
            </select>
          </div>
          <div className="filter-field">
            <label htmlFor="payment-method">Method</label>
            <select
              className="select"
              id="payment-method"
              value={method}
              onChange={(event) => {
                setMethod(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All methods</option>
              <option value="billplz">Billplz</option>
              <option value="bank_transfer">Bank transfer</option>
              <option value="cash">Cash</option>
              <option value="manual">Manual</option>
            </select>
          </div>
          <button
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={() => {
              setPeriodMonth('')
              setStatus('')
              setMethod('')
              setQ('')
              setPage(1)
            }}
          >
            Reset
          </button>
        </div>

        {loading ? (
          <div className="table-empty">
            <p>Memuatkan bayaran…</p>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="table-empty">
            <p>Tiada bayaran untuk penapis ini.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Student</th>
                  <th>Invoice</th>
                  <th>Method</th>
                  <th>Status</th>
                  <th>Amount</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.uuid}>
                    <td className="num">
                      {new Date(row.createdAt).toLocaleDateString('ms-MY')}
                    </td>
                    <td>{row.studentName}</td>
                    <td>{row.invoicePeriodMonth ?? '—'}</td>
                    <td>{row.method}</td>
                    <td>
                      <span
                        className={`badge ${
                          statusBadge[row.status] ?? 'badge-neutral'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="num">{formatSen(row.amountSen)}</td>
                    <td>
                      <div className="row-actions">
                        {row.invoiceUuid ? (
                          <Link
                            className="row-action"
                            to={`/invoices/${row.invoiceUuid}`}
                          >
                            Invoice
                          </Link>
                        ) : null}
                        {row.proofFileUuid ? (
                          <a
                            className="row-action"
                            href={fileUrl(row.proofFileUuid)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Proof
                          </a>
                        ) : null}
                        {row.receiptUuid ? (
                          <Link
                            className="row-action"
                            to={`/receipts/${row.receiptUuid}`}
                          >
                            <ReceiptText className="icon" aria-hidden="true" />
                            Receipt
                          </Link>
                        ) : null}
                        {row.vendorUrl ? (
                          <a
                            className="row-action"
                            href={row.vendorUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <ExternalLink
                              className="icon"
                              aria-hidden="true"
                            />
                            Bill
                          </a>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.items.length > 0 ? (
          <div className="pagination">
            <p>
              Halaman {page} daripada {data.pagination.totalPages}
            </p>
            <div className="page-buttons">
              <button
                className="page-btn"
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                ←
              </button>
              <button
                className="page-btn"
                type="button"
                disabled={page >= data.pagination.totalPages}
                onClick={() =>
                  setPage((current) =>
                    Math.min(data.pagination.totalPages, current + 1),
                  )
                }
              >
                →
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </>
  )
}
