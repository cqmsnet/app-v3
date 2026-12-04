import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ReceiptText, Search } from 'lucide-react'
import { formatSen } from '../lib/payments'
import {
  listReceipts,
  type ReceiptListResponse,
} from '../lib/receipts'

export function ReceiptsPage() {
  const [data, setData] = useState<ReceiptListResponse | null>(null)
  const [periodMonth, setPeriodMonth] = useState('')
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
      const result = await listReceipts({
        periodMonth,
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
          : 'Resit tidak dapat dimuatkan.',
      )
    } finally {
      if (requestId === loadRef.current) setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodMonth, q, page])

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Finance</span>
          <h2>Receipts</h2>
          <p>Resit rasmi bagi setiap bayaran yang berjaya.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/payments">
            <ReceiptText className="icon" aria-hidden="true" />
            Payments
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Receipt records</h3>
            <p className="card-subtitle">
              {loading
                ? 'Memuatkan…'
                : `${data?.pagination.total ?? 0} resit ditemui`}
            </p>
          </div>
        </div>

        <div className="filter-bar">
          <div className="filter-field search-field">
            <label htmlFor="receipt-search">Search</label>
            <Search className="icon" aria-hidden="true" />
            <input
              className="input"
              id="receipt-search"
              type="search"
              placeholder="Student or receipt number…"
              value={q}
              onChange={(event) => {
                setQ(event.target.value)
                setPage(1)
              }}
            />
          </div>
          <div className="filter-field">
            <label htmlFor="receipt-month">Month</label>
            <input
              className="input"
              id="receipt-month"
              type="month"
              value={periodMonth}
              onChange={(event) => {
                setPeriodMonth(event.target.value)
                setPage(1)
              }}
            />
          </div>
          <button
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={() => {
              setPeriodMonth('')
              setQ('')
              setPage(1)
            }}
          >
            Reset
          </button>
        </div>

        {loading ? (
          <div className="table-empty">
            <p>Memuatkan resit…</p>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="table-empty">
            <p>Tiada resit untuk penapis ini.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Receipt</th>
                  <th>Student</th>
                  <th>Period</th>
                  <th>Amount</th>
                  <th>Issued</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.uuid}>
                    <td>{row.receiptNumber}</td>
                    <td>{row.studentName}</td>
                    <td>{row.periodMonth}</td>
                    <td className="num">{formatSen(row.amountSen)}</td>
                    <td className="num">
                      {new Date(row.issuedAt).toLocaleDateString('ms-MY')}
                    </td>
                    <td>
                      <div className="row-actions">
                        <Link
                          className="row-action"
                          to={`/receipts/${row.uuid}`}
                        >
                          View
                        </Link>
                        <Link
                          className="row-action"
                          to={`/invoices/${row.invoiceUuid}`}
                        >
                          Invoice
                        </Link>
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
