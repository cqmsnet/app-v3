import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Ban, ReceiptText } from 'lucide-react'
import { formatSen } from '../lib/payments'
import {
  getReceipt,
  voidReceipt,
  type ReceiptDetail,
} from '../lib/receipts'

export function ReceiptDetailPage() {
  const { uuid } = useParams<{ uuid: string }>()
  const [receipt, setReceipt] = useState<ReceiptDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [voiding, setVoiding] = useState(false)

  const load = async () => {
    if (!uuid) return
    setLoading(true)
    setError(null)
    try {
      setReceipt(await getReceipt(uuid))
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Resit tidak dapat dimuatkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uuid])

  const doVoid = async () => {
    if (!receipt) return
    setVoiding(true)
    setError(null)
    try {
      await voidReceipt(receipt.uuid)
      await load()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Resit tidak dapat dibatalkan.',
      )
    } finally {
      setVoiding(false)
    }
  }

  if (loading) {
    return (
      <section className="card card-pad">
        <p className="muted">Memuatkan resit…</p>
      </section>
    )
  }

  if (error || !receipt) {
    return (
      <section className="card card-pad">
        <p className="form-error">{error ?? 'Resit tidak ditemui.'}</p>
        <Link className="btn btn-secondary" to="/receipts">
          <ArrowLeft className="icon" aria-hidden="true" />
          Back to receipts
        </Link>
      </section>
    )
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Finance</span>
          <h2>{receipt.receiptNumber}</h2>
          <p>
            {receipt.studentName} · {receipt.periodMonth} ·{' '}
            {formatSen(receipt.amountSen)}
          </p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/receipts">
            <ArrowLeft className="icon" aria-hidden="true" />
            Back to receipts
          </Link>
          <Link
            className="btn btn-secondary"
            to={`/invoices/${receipt.invoiceUuid}`}
          >
            View invoice
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="grid-12">
        <article className="card card-pad span-7">
          <div className="card-header">
            <div>
              <h3 className="card-title">Receipt details</h3>
              <p className="card-subtitle">Pengesahan bayaran rasmi</p>
            </div>
            <span
              className={`badge ${
                receipt.voidedAt ? 'badge-neutral' : 'badge-success'
              }`}
            >
              {receipt.voidedAt ? 'Void' : 'Issued'}
            </span>
          </div>
          <div className="info-grid">
            <div className="info-item">
              <span>Receipt</span>
              <strong>{receipt.receiptNumber}</strong>
            </div>
            <div className="info-item">
              <span>Student</span>
              <strong>{receipt.studentName}</strong>
            </div>
            <div className="info-item">
              <span>Period</span>
              <strong>{receipt.periodMonth}</strong>
            </div>
            <div className="info-item">
              <span>Amount</span>
              <strong>{formatSen(receipt.amountSen)}</strong>
            </div>
            <div className="info-item">
              <span>Issued</span>
              <strong>
                {new Date(receipt.issuedAt).toLocaleString('ms-MY')}
              </strong>
            </div>
            <div className="info-item">
              <span>Payment status</span>
              <strong>{receipt.paymentStatus}</strong>
            </div>
            <div className="info-item">
              <span>Method</span>
              <strong>{receipt.paymentMethod}</strong>
            </div>
            <div className="info-item">
              <span>Invoice status</span>
              <strong>{receipt.invoiceStatus}</strong>
            </div>
            {receipt.voidedAt ? (
              <div className="info-item info-item-wide">
                <span>Voided at</span>
                <strong>
                  {new Date(receipt.voidedAt).toLocaleString('ms-MY')}
                </strong>
              </div>
            ) : null}
          </div>
        </article>

        <article className="card card-pad span-5">
          <div className="card-header">
            <div>
              <h3 className="card-title">Receipt actions</h3>
              <p className="card-subtitle">Sejarah resit kekal.</p>
            </div>
            <ReceiptText className="icon" aria-hidden="true" />
          </div>
          {receipt.voidedAt ? (
            <p className="muted">Resit ini sudah dibatalkan.</p>
          ) : (
            <button
              className="btn btn-secondary"
              type="button"
              disabled={voiding}
              onClick={() => void doVoid()}
            >
              <Ban className="icon" aria-hidden="true" />
              {voiding ? 'Membatalkan…' : 'Void receipt'}
            </button>
          )}
          <div className="summary-list" style={{ marginTop: '16px' }}>
            <div className="summary-row">
              <span>Payment</span>
              <strong>{receipt.paymentUuid.slice(0, 8)}</strong>
            </div>
            <div className="summary-row">
              <span>Invoice</span>
              <strong>
                <Link to={`/invoices/${receipt.invoiceUuid}`}>
                  View invoice
                </Link>
              </strong>
            </div>
          </div>
        </article>
      </section>
    </>
  )
}
