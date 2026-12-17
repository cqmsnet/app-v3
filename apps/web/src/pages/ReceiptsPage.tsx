import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Printer, ReceiptText, Search, X } from 'lucide-react'
import { formatSen } from '../lib/payments'
import {
  getReceipt,
  listReceipts,
  type ReceiptListResponse,
  type ReceiptRow,
} from '../lib/receipts'
import {
  ReceiptDocument,
  invoiceNumberFor,
  packageLabelFrom,
  receiptDescriptionFor,
  receiptReferenceFor,
  type ReceiptDocumentData,
  type ReceiptDocumentLine,
} from '../components/ReceiptDocument'
import { downloadElementAsPdf } from '../lib/pdf'

export function ReceiptsPage() {
  const [data, setData] = useState<ReceiptListResponse | null>(null)
  const [periodMonth, setPeriodMonth] = useState('')
  const [periodYear, setPeriodYear] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Record<string, ReceiptRow>>({})
  const [printing, setPrinting] = useState(false)
  const [downloadingCombined, setDownloadingCombined] = useState(false)
  const [printError, setPrintError] = useState<string | null>(null)
  const [combined, setCombined] = useState<{
    data: ReceiptDocumentData
    lines: ReceiptDocumentLine[]
    filename: string
  } | null>(null)
  const combinedRef = useRef<HTMLDivElement>(null)
  const loadRef = useRef(0)
  const selectedRows = Object.values(selected)
  const selectedStudentUuid = selectedRows[0]?.studentUuid ?? null
  const currentYear = new Date().getFullYear()
  const yearOptions = Array.from(
    { length: Math.max(currentYear - 2014, 1) },
    (_, index) => currentYear - index,
  )

  const load = async () => {
    const requestId = ++loadRef.current
    setLoading(true)
    setError(null)
    try {
      const result = await listReceipts({
        periodMonth,
        periodYear,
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
  }, [periodMonth, periodYear, q, page])

  const downloadCombinedReceipt = async () => {
    if (!combined || !combinedRef.current) return
    setDownloadingCombined(true)
    setPrintError(null)
    try {
      await downloadElementAsPdf(combinedRef.current, combined.filename, {
        singlePage: true,
      })
    } catch (downloadError) {
      console.error('Combined receipt PDF failed', downloadError)
      setPrintError('PDF resit gabungan tidak dapat dijana.')
    } finally {
      setDownloadingCombined(false)
    }
  }

  const toggleSelection = (row: ReceiptRow) => {
    setPrintError(null)
    setSelected((current) => {
      if (current[row.uuid]) {
        const next = { ...current }
        delete next[row.uuid]
        return next
      }
      const selectedStudent = Object.values(current)[0]?.studentUuid
      if (selectedStudent && selectedStudent !== row.studentUuid) return current
      return { ...current, [row.uuid]: row }
    })
  }

  const printSelected = async () => {
    const rows = Object.values(selected)
    if (rows.length === 0) return
    setPrinting(true)
    setPrintError(null)
    try {
      const details = await Promise.all(
        rows.map((row) => getReceipt(row.uuid)),
      )
      details.sort(
        (left, right) =>
          left.periodMonth.localeCompare(right.periodMonth) ||
          left.issuedAt.localeCompare(right.issuedAt),
      )
      const first = details[0]!
      const packageLabels = details.map((detail) =>
        packageLabelFrom(detail.packageName, detail.packageCode),
      )
      const modes = new Set(
        packageLabels.map(
          (label) => (label.split(' ')[0] ?? '').toUpperCase(),
        ),
      )
      const reference =
        modes.size === 1
          ? receiptReferenceFor(packageLabels[0]!)
          : 'YURAN PELBAGAI'
      const periods = Array.from(
        new Set(details.map((detail) => detail.periodMonth)),
      ).sort()
      const periodLabel =
        periods.length > 1
          ? `${periods[0]!} – ${periods[periods.length - 1]!}`
          : periods[0]!
      const methods = Array.from(
        new Set(details.map((detail) => detail.paymentMethod)),
      )
      const method = methods.length === 1 ? methods[0]! : 'pelbagai'
      const dates = details
        .map((detail) => detail.paidAt ?? detail.issuedAt)
        .filter(Boolean)
        .sort()
      const latestDate = dates[dates.length - 1] ?? new Date().toISOString()
      const receiptNumbers = details.map((detail) => detail.receiptNumber)
      const lines: ReceiptDocumentLine[] = details.map((detail) => {
        const label = packageLabelFrom(detail.packageName, detail.packageCode)
        return {
          date: `${detail.periodMonth}-01`,
          invoiceNumber: invoiceNumberFor(detail.invoiceUuid),
          description: receiptDescriptionFor(
            label,
            detail.periodMonth,
            detail.studentName,
            detail.amountSen,
          ),
          amountSen: detail.amountSen,
        }
      })
      const totalSen = details.reduce(
        (sum, detail) => sum + detail.amountSen,
        0,
      )
      const filename =
        receiptNumbers.length > 1
          ? `CQMS-${receiptNumbers[0]!}-gabungan.pdf`
          : `CQMS-${receiptNumbers[0]!}.pdf`
      setCombined({
        filename,
        lines,
        data: {
          receiptNumber: receiptNumbers.join(', '),
          date: latestDate,
          status: details.every(
            (detail) => detail.paymentStatus === 'succeeded',
          )
            ? 'succeeded'
            : first.paymentStatus,
          studentName: first.studentName,
          studentPhone: first.studentPhone,
          reference,
          method,
          periodMonth: periodLabel,
          invoiceNumber: '',
          description: '',
          amountSen: totalSen,
          outstandingSen: 0,
        },
      })
      setPrinting(false)
    } catch (requestError) {
      setPrintError(
        requestError instanceof Error
          ? requestError.message
          : 'Resit gabungan tidak dapat disediakan.',
      )
      setPrinting(false)
    }
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <h2>Receipts</h2>
          <p>Resit rasmi bagi setiap bayaran yang berjaya.</p>
        </div>
        <div className="hero-actions">
          {selectedRows.length > 0 ? (
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => {
                setSelected({})
                setPrintError(null)
              }}
            >
              <X className="icon" aria-hidden="true" />
              Clear selection
            </button>
          ) : null}
          <button
            className="btn btn-primary"
            type="button"
            disabled={selectedRows.length === 0 || printing}
            onClick={() => void printSelected()}
          >
            {printing ? (
              <Loader2 className="icon spin" aria-hidden="true" />
            ) : (
              <Printer className="icon" aria-hidden="true" />
            )}
            {printing
              ? 'Menjana PDF…'
              : `Print selected${
                  selectedRows.length > 0 ? ` (${selectedRows.length})` : ''
                }`}
          </button>
          <Link className="btn btn-secondary" to="/payments">
            <ReceiptText className="icon" aria-hidden="true" />
            Payments
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}
      {printError ? <p className="form-error">{printError}</p> : null}
      {selectedRows.length > 0 ? (
        <p className="helper" style={{ marginBottom: '12px' }}>
          {selectedRows.length} resit dipilih untuk{' '}
          <strong>{selectedRows[0]!.studentName}</strong>. Hanya resit pelajar
          yang sama boleh digabungkan dalam satu resit.
        </p>
      ) : null}

      <section className="card table-card">
        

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
                if (event.target.value) setPeriodYear('')
                setPage(1)
              }}
            />
          </div>
          <div className="filter-field">
            <label htmlFor="receipt-year">Year</label>
            <select
              className="select"
              id="receipt-year"
              value={periodYear}
              onChange={(event) => {
                setPeriodYear(event.target.value)
                if (event.target.value) setPeriodMonth('')
                setPage(1)
              }}
            >
              <option value="">All years</option>
              {yearOptions.map((year) => (
                <option key={year} value={String(year)}>
                  {year}
                </option>
              ))}
            </select>
          </div>
          <button
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={() => {
              setPeriodMonth('')
              setPeriodYear('')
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
                  <th className="select-col" aria-label="Select" />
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
                    <td className="select-col">
                      <input
                        type="checkbox"
                        className="receipt-select"
                        aria-label={`Select receipt ${row.receiptNumber}`}
                        checked={Boolean(selected[row.uuid])}
                        disabled={
                          row.voidedAt !== null ||
                          (selectedStudentUuid !== null &&
                            selectedStudentUuid !== row.studentUuid)
                        }
                        onChange={() => toggleSelection(row)}
                      />
                    </td>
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
                          to={`/receipt/${row.uuid}`}
                        >
                          View
                        </Link>
                        <Link
                          className="row-action"
                          to={`/invoice/${row.invoiceUuid}`}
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

      {combined ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={() => setCombined(null)}
        >
          <div
            className="modal payment-receipt-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="combined-receipt-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3 className="modal-title" id="combined-receipt-title">
                  Combined receipt
                </h3>
                <p className="card-subtitle">
                  {combined.lines.length} resit digabungkan dalam satu halaman A4.
                </p>
              </div>
              <button
                className="modal-close"
                type="button"
                aria-label="Close"
                onClick={() => setCombined(null)}
              >
                <X className="icon" aria-hidden="true" />
              </button>
            </div>
            <div className="modal-body">
              {printError ? <p className="form-error">{printError}</p> : null}
              <div className="payment-receipt">
                <ReceiptDocument
                  innerRef={combinedRef}
                  data={combined.data}
                  lines={combined.lines}
                />
              </div>
            </div>
            <div className="modal-actions">
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() => setCombined(null)}
              >
                Close
              </button>
              <button
                className="btn btn-primary"
                type="button"
                disabled={downloadingCombined}
                onClick={() => void downloadCombinedReceipt()}
              >
                {downloadingCombined ? (
                  <Loader2 className="icon spin" aria-hidden="true" />
                ) : (
                  <Printer className="icon" aria-hidden="true" />
                )}
                {downloadingCombined
                  ? 'Generating PDF…'
                  : 'Download PDF'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
