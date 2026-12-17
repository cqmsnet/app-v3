import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Ban,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  MessageCircle,
  ReceiptText,
} from 'lucide-react'
import { formatSen, updatePaymentDate } from '../lib/payments'
import {
  getReceipt,
  getReceiptShareLink,
  voidReceipt,
  type ReceiptDetail,
} from '../lib/receipts'
import {
  ReceiptDocument,
  invoiceNumberFor,
  normalizeWaPhone,
  receiptDescriptionFor,
  receiptReferenceFor,
} from '../components/ReceiptDocument'
import { downloadElementAsPdf } from '../lib/pdf'

export function ReceiptDetailPage() {
  const { uuid } = useParams<{ uuid: string }>()
  const [receipt, setReceipt] = useState<ReceiptDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [voiding, setVoiding] = useState(false)
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const [shareLoading, setShareLoading] = useState(false)
  const [shareUrl, setShareUrl] = useState<string | null>(null)
  const [shareCopied, setShareCopied] = useState(false)
  const [paidDate, setPaidDate] = useState('')
  const [savingDate, setSavingDate] = useState(false)
  const [dateMessage, setDateMessage] = useState<string | null>(null)
  const receiptRef = useRef<HTMLDivElement>(null)

  const load = async () => {
    if (!uuid) return
    setLoading(true)
    setError(null)
    try {
      const data = await getReceipt(uuid)
      setReceipt(data)
      setPaidDate((data.paidAt ?? data.issuedAt).slice(0, 10))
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

  const downloadPdf = async () => {
    if (!receipt || !receiptRef.current) return
    setDownloadingPdf(true)
    setError(null)
    try {
      await downloadElementAsPdf(
        receiptRef.current,
        `CQMS-${receipt.receiptNumber}.pdf`,
        { singlePage: true },
      )
    } catch {
      setError('PDF resit tidak dapat dijana.')
    } finally {
      setDownloadingPdf(false)
    }
  }

  const createShareLink = async () => {
    if (!receipt) return
    setShareLoading(true)
    setError(null)
    try {
      const result = await getReceiptShareLink(receipt.uuid)
      setShareUrl(result.url)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Pautan resit tidak dapat dijana.',
      )
    } finally {
      setShareLoading(false)
    }
  }

  const savePaidDate = async () => {
    if (!receipt || !paidDate) return
    setSavingDate(true)
    setError(null)
    setDateMessage(null)
    try {
      await updatePaymentDate(receipt.paymentUuid, paidDate)
      await load()
      setDateMessage('Tarikh bayaran dikemas kini.')
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Tarikh bayaran tidak dapat dikemas kini.',
      )
    } finally {
      setSavingDate(false)
    }
  }

  const copyShareLink = async () => {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      setShareCopied(true)
      window.setTimeout(() => setShareCopied(false), 2000)
    } catch {
      setError('Pautan tidak dapat disalin. Salin secara manual.')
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

  const packageLabel = receipt.packageName ?? receipt.packageCode
  const invoiceNumber = invoiceNumberFor(receipt.invoiceUuid)
  const shareMessage = `${receipt.studentName}, resit CQMS ${receipt.receiptNumber} bagi ${receipt.periodMonth} sebanyak ${formatSen(receipt.amountSen)}: ${shareUrl ?? ''}`

  return (
    <>
      <section className="hero-row">
        <div>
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
            to={`/invoice/${receipt.invoiceUuid}`}
          >
            View invoice
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="card card-pad receipt-document-card">
        <div className="public-receipt-actions">
          <div>
            <strong>Receipt document</strong>
            <p>Satu halaman A4 · sedia untuk dihantar kepada pelajar.</p>
          </div>
          <div className="payment-link-actions">
            <button
              className="btn btn-primary btn-sm"
              type="button"
              disabled={downloadingPdf}
              onClick={() => void downloadPdf()}
            >
              {downloadingPdf ? (
                <Loader2 className="icon" aria-hidden="true" />
              ) : (
                <Download className="icon" aria-hidden="true" />
              )}
              {downloadingPdf ? 'Generating PDF…' : 'Download PDF'}
            </button>
            {!receipt.voidedAt ? (
              <button
                className="btn btn-secondary btn-sm"
                type="button"
                disabled={shareLoading}
                onClick={() => void createShareLink()}
              >
                {shareLoading ? (
                  <Loader2 className="icon" aria-hidden="true" />
                ) : (
                  <ExternalLink className="icon" aria-hidden="true" />
                )}
                {shareLoading
                  ? 'Creating…'
                  : shareUrl
                    ? 'Regenerate link'
                    : 'Create share link'}
              </button>
            ) : null}
          </div>
        </div>

        {shareUrl ? (
          <div className="receipt-share-box receipt-share-inline">
            <div className="payment-link-box">
              <input
                className="input"
                readOnly
                value={shareUrl}
                aria-label="Receipt share link"
                onFocus={(event) => event.currentTarget.select()}
              />
              <div className="payment-link-actions">
                <button
                  className="btn btn-secondary btn-sm"
                  type="button"
                  onClick={() => void copyShareLink()}
                >
                  {shareCopied ? (
                    <Check className="icon" aria-hidden="true" />
                  ) : (
                    <Copy className="icon" aria-hidden="true" />
                  )}
                  {shareCopied ? 'Copied' : 'Copy link'}
                </button>
                <a
                  className="btn btn-secondary btn-sm"
                  href={shareUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink className="icon" aria-hidden="true" />
                  Open
                </a>
                <a
                  className="btn btn-secondary btn-sm"
                  href={`https://wa.me/${normalizeWaPhone(
                    receipt.studentPhone,
                  )}?text=${encodeURIComponent(shareMessage)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle className="icon" aria-hidden="true" />
                  WhatsApp
                </a>
              </div>
            </div>
          </div>
        ) : null}

        <div className="payment-receipt receipt-document-wrap">
          <ReceiptDocument
            innerRef={receiptRef}
            data={{
              receiptNumber: receipt.receiptNumber,
              date: receipt.paidAt ?? receipt.issuedAt,
              status: receipt.paymentStatus,
              studentName: receipt.studentName,
              studentPhone: receipt.studentPhone,
              reference: receiptReferenceFor(packageLabel),
              method: receipt.paymentMethod,
              periodMonth: receipt.periodMonth,
              invoiceNumber,
              description: receiptDescriptionFor(
                packageLabel,
                receipt.periodMonth,
                receipt.studentName,
                receipt.amountSen,
              ),
              amountSen: receipt.amountSen,
              outstandingSen: receipt.outstandingSen,
            }}
          />
        </div>
      </section>

      <section className="grid-12" style={{ marginTop: '18px' }}>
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
              <span>Payment date</span>
              <strong>{(receipt.paidAt ?? receipt.issuedAt).slice(0, 10)}</strong>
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
            <>
              <div className="receipt-date-edit">
                <div className="field">
                  <label htmlFor="receipt-paid-date">Payment date</label>
                  <input
                    className="input"
                    id="receipt-paid-date"
                    type="date"
                    value={paidDate}
                    onChange={(event) => {
                      setPaidDate(event.target.value)
                      setDateMessage(null)
                    }}
                  />
                </div>
                <button
                  className="btn btn-primary"
                  type="button"
                  disabled={savingDate || !paidDate}
                  onClick={() => void savePaidDate()}
                >
                  {savingDate ? 'Menyimpan…' : 'Save payment date'}
                </button>
                {dateMessage ? (
                  <p className="helper">{dateMessage}</p>
                ) : null}
              </div>
              <button
                className="btn btn-secondary"
                type="button"
                disabled={voiding}
                onClick={() => void doVoid()}
              >
                <Ban className="icon" aria-hidden="true" />
                {voiding ? 'Membatalkan…' : 'Void receipt'}
              </button>
            </>
          )}
          <div className="summary-list" style={{ marginTop: '16px' }}>
            <div className="summary-row">
              <span>Payment</span>
              <strong>{receipt.paymentUuid.slice(0, 8)}</strong>
            </div>
            <div className="summary-row">
              <span>Invoice</span>
              <strong>
                <Link to={`/invoice/${receipt.invoiceUuid}`}>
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
