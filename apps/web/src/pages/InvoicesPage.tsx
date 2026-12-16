import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  CalendarDays,
  Coins,
  FilePlus2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import {
  formatSen,
  generateInvoices,
  invoiceStatusLabel,
  listInvoices,
  type InvoiceListResponse,
} from '../lib/invoices'

const statusBadge: Record<string, string> = {
  unpaid: 'badge-warning',
  partial: 'badge-info',
  paid: 'badge-success',
  void: 'badge-neutral',
  carried_forward: 'badge-neutral',
}

function currentMonth() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .slice(0, 7)
}

const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const currentYear = Number(currentMonth().slice(0, 4))
const yearOptions = Array.from({ length: 8 }, (_, index) =>
  String(currentYear - 6 + index),
)

function formatPeriodMonth(periodMonth: string) {
  const [year, month] = periodMonth.split('-')
  const name = monthNames[Number(month) - 1]
  return name ? `${name} ${year}` : periodMonth
}

export function InvoicesPage() {
  const [searchParams] = useSearchParams()
  const studentUuid = searchParams.get('studentUuid') ?? ''
  const [month, setMonth] = useState('')
  const [generateOpen, setGenerateOpen] = useState(false)
  const [generateMonth, setGenerateMonth] = useState(currentMonth())
  const [monthFilterOpen, setMonthFilterOpen] = useState(false)
  const [draftMonth, setDraftMonth] = useState(currentMonth().slice(5, 7))
  const [draftYear, setDraftYear] = useState(currentMonth().slice(0, 4))
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<InvoiceListResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const loadRef = useRef(0)

  const load = async () => {
    const requestId = ++loadRef.current
    setLoading(true)
    setError(null)
    try {
      const result = await listInvoices({
        periodMonth: month,
        status,
        studentUuid: studentUuid || undefined,
        q,
        page,
        perPage: studentUuid ? 100 : 30,
      })
      if (requestId !== loadRef.current) return
      setData(result)
    } catch (requestError) {
      if (requestId !== loadRef.current) return
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Invois tidak dapat dimuatkan.',
      )
    } finally {
      if (requestId === loadRef.current) setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, status, q, page, studentUuid])

  useEffect(() => {
    setPage(1)
  }, [studentUuid])

  useEffect(() => {
    if (!generateOpen && !monthFilterOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setGenerateOpen(false)
        setMonthFilterOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [generateOpen, monthFilterOpen])

  const openMonthFilter = () => {
    const base = month || currentMonth()
    setDraftMonth(base.slice(5, 7))
    setDraftYear(base.slice(0, 4))
    setMonthFilterOpen(true)
  }

  const applyMonthFilter = () => {
    if (!draftMonth || !draftYear) return
    setMonth(`${draftYear}-${draftMonth}`)
    setPage(1)
    setMonthFilterOpen(false)
  }

  const clearMonthFilter = () => {
    setMonth('')
    setPage(1)
    setMonthFilterOpen(false)
  }

  const generate = async () => {
    setGenerating(true)
    setError(null)
    setMessage(null)
    try {
      const result = await generateInvoices({ periodMonth: generateMonth })
      setMessage(
        `Invois ${generateMonth}: ${result.generated} dijana, ${result.skippedExisting} sudah wujud, ${result.skippedNoPackage} tiada pakej. Jumlah ${formatSen(
          result.totalAmountSen,
        )}.`,
      )
      setGenerateOpen(false)
      await load()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Invois tidak dapat dijana.',
      )
    } finally {
      setGenerating(false)
    }
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <h2>Invoices</h2>
          <p>Jana invois bulanan daripada pakej pelajar aktif.</p>
        </div>
        <div className="hero-actions">
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => setGenerateOpen(true)}
          >
            <FilePlus2 className="icon" aria-hidden="true" />
            Generate Invoice
          </button>
          <button
            className="btn btn-secondary"
            type="button"
            aria-haspopup="dialog"
            onClick={openMonthFilter}
          >
            <CalendarDays className="icon" aria-hidden="true" />
            Filter Monthly Invoice
          </button>
          <Link className="btn btn-secondary" to="/packages">
            <Coins className="icon" aria-hidden="true" />
            Packages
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
      {message ? (
        <p className="helper" style={{ marginBottom: '12px' }}>
          {message}
        </p>
      ) : null}

      {studentUuid ? (
        <p className="helper" style={{ marginBottom: '12px' }}>
          Menunjukkan invois untuk{' '}
          <strong>
            {data?.studentName ?? data?.items[0]?.studentName ?? 'pelajar ini'}
          </strong>
          .{' '}
          <Link className="text-link" to="/invoices">
            Tunjuk semua invois
          </Link>
        </p>
      ) : null}

      {month ? (
        <p className="helper" style={{ marginBottom: '12px' }}>
          Menunjukkan invois bulan{' '}
          <strong>{formatPeriodMonth(month)}</strong>.{' '}
          <button
            className="link-button"
            type="button"
            onClick={() => {
              setMonth('')
              setPage(1)
            }}
          >
            Tunjuk semua bulan
          </button>
        </p>
      ) : null}

      <section className="card table-card">
        <div className="filter-bar">
          <div className="filter-field search-field">
            <label htmlFor="invoice-search">Search</label>
            <Search className="icon" aria-hidden="true" />
            <input
              className="input"
              id="invoice-search"
              type="search"
              placeholder="Student name, email or phone…"
              value={q}
              onChange={(event) => {
                setQ(event.target.value)
                setPage(1)
              }}
            />
          </div>
          <div className="filter-field">
            <label htmlFor="invoice-status">Status</label>
            <select
              className="select"
              id="invoice-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All statuses</option>
              <option value="unpaid">Unpaid</option>
              <option value="partial">Partially paid</option>
              <option value="paid">Paid</option>
              <option value="void">Void</option>
              <option value="carried_forward">Carried forward</option>
            </select>
          </div>
          <button
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={() => {
              setMonth('')
              setQ('')
              setStatus('')
              setPage(1)
            }}
          >
            Reset
          </button>
        </div>

        {loading ? (
          <div className="table-empty">
            <p>Memuatkan invois…</p>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="table-empty">
            <p>Tiada invois untuk penapis ini.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Period</th>
                  <th>Package</th>
                  <th>Amount</th>
                  <th>Paid</th>
                  <th>Outstanding</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.uuid}>
                    <td>{row.studentName}</td>
                    <td>{row.periodMonth}</td>
                    <td>{row.packageCode}</td>
                    <td className="num">{formatSen(row.amountSen)}</td>
                    <td className="num">{formatSen(row.paidSen)}</td>
                    <td className="num">
                      {formatSen(row.outstandingSen)}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          statusBadge[row.status] ?? 'badge-neutral'
                        }`}
                      >
                        {invoiceStatusLabel(row.status)}
                      </span>
                    </td>
                    <td>
                      <Link
                        className="row-action"
                        to={`/invoice/${row.uuid}`}
                      >
                        View <span aria-hidden="true">→</span>
                      </Link>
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

      {generateOpen ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={() => setGenerateOpen(false)}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="generate-invoice-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3 className="modal-title" id="generate-invoice-title">
                  Monthly invoice generation
                </h3>
                <p className="card-subtitle">
                  Jana invois untuk semua pelajar aktif. Pelajar yang sudah
                  mempunyai invois bulan ini akan dilangkau.
                </p>
              </div>
              <button
                className="modal-close"
                type="button"
                aria-label="Close"
                onClick={() => setGenerateOpen(false)}
              >
                <X className="icon" aria-hidden="true" />
              </button>
            </div>
            <div className="modal-body">
              <div className="field">
                <label htmlFor="invoice-generate-month">Month</label>
                <input
                  className="input"
                  id="invoice-generate-month"
                  type="month"
                  value={generateMonth}
                  onChange={(event) => setGenerateMonth(event.target.value)}
                />
              </div>
              {error ? <p className="form-error">{error}</p> : null}
            </div>
            <div className="modal-actions">
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() => setGenerateOpen(false)}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                type="button"
                disabled={generating || !generateMonth}
                onClick={() => void generate()}
              >
                <FilePlus2 className="icon" aria-hidden="true" />
                {generating ? 'Menjana…' : 'Generate invoices'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {monthFilterOpen ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={() => setMonthFilterOpen(false)}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="filter-invoice-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3 className="modal-title" id="filter-invoice-title">
                  Filter monthly invoices
                </h3>
                <p className="card-subtitle">
                  Pilih bulan dan tahun untuk menapis senarai invois.
                </p>
              </div>
              <button
                className="modal-close"
                type="button"
                aria-label="Close"
                onClick={() => setMonthFilterOpen(false)}
              >
                <X className="icon" aria-hidden="true" />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="invoice-filter-month">Month</label>
                  <select
                    className="select"
                    id="invoice-filter-month"
                    value={draftMonth}
                    onChange={(event) => setDraftMonth(event.target.value)}
                  >
                    {monthNames.map((name, index) => (
                      <option
                        key={name}
                        value={String(index + 1).padStart(2, '0')}
                      >
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="invoice-filter-year">Year</label>
                  <select
                    className="select"
                    id="invoice-filter-year"
                    value={draftYear}
                    onChange={(event) => setDraftYear(event.target.value)}
                  >
                    {yearOptions.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <div className="modal-actions">
              <button
                className="btn btn-ghost"
                type="button"
                style={{ marginRight: 'auto' }}
                disabled={!month}
                onClick={clearMonthFilter}
              >
                Clear filter
              </button>
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() => setMonthFilterOpen(false)}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                type="button"
                onClick={applyMonthFilter}
              >
                Apply filter
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
