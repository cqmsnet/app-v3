import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Ban,
  Download,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Loader2,
  MessageCircle,
  Package,
  Plus,
  ReceiptText,
  Upload,
  User,
  X,
} from 'lucide-react'
import { FileUploadButton } from '../components/FileUploadButton'
import {
  ReceiptDocument,
  invoiceNumberFor,
  normalizeWaPhone,
  receiptDescriptionFor,
  receiptReferenceFor,
} from '../components/ReceiptDocument'
import {
  changeInvoicePackage,
  formatSen,
  getInvoice,
  invoiceStatusLabel,
  voidInvoice,
  type InvoiceDetail,
} from '../lib/invoices'
import { createManualPayment, getPaymentLink } from '../lib/payments'
import { getReceiptShareLink } from '../lib/receipts'
import { listPackages, type PackageRow } from '../lib/packages'
import { fileUrl, uploadFile } from '../lib/files'
import { downloadElementAsPdf } from '../lib/pdf'

const statusBadge: Record<string, string> = {
  unpaid: 'badge-warning',
  partial: 'badge-info',
  paid: 'badge-success',
  void: 'badge-neutral',
  carried_forward: 'badge-neutral',
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function fileNameFromKey(key: string | null) {
  if (!key) return null
  return key.split('/').pop() ?? key
}

export function InvoiceDetailPage() {
  const { uuid } = useParams<{ uuid: string }>()
  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [voidReason, setVoidReason] = useState('')
  const [voiding, setVoiding] = useState(false)
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<'cash' | 'bank_transfer' | 'manual'>(
    'bank_transfer',
  )
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10))
  const [reference, setReference] = useState('')
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [savingPayment, setSavingPayment] = useState(false)
  const [paymentMessage, setPaymentMessage] = useState<string | null>(null)
  const [linkLoading, setLinkLoading] = useState(false)
  const [paymentLink, setPaymentLink] = useState<string | null>(null)
  const [linkCopied, setLinkCopied] = useState(false)
  const [receiptShareLoading, setReceiptShareLoading] = useState(false)
  const [receiptShareUrl, setReceiptShareUrl] = useState<string | null>(null)
  const [receiptShareCopied, setReceiptShareCopied] = useState(false)
  const [packageModalOpen, setPackageModalOpen] = useState(false)
  const [packageOptions, setPackageOptions] = useState<PackageRow[]>([])
  const [packageLoading, setPackageLoading] = useState(false)
  const [selectedPackageCode, setSelectedPackageCode] = useState('')
  const [packageSaving, setPackageSaving] = useState(false)
  const [packageError, setPackageError] = useState<string | null>(null)
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const [downloadingReceiptPdf, setDownloadingReceiptPdf] = useState(false)
  const [paymentFormOpen, setPaymentFormOpen] = useState(false)
  const [receiptPayment, setReceiptPayment] = useState<
    InvoiceDetail['payments'][number] | null
  >(null)
  const invoiceDocRef = useRef<HTMLElement>(null)
  const receiptRef = useRef<HTMLDivElement>(null)

  const load = async () => {
    if (!uuid) return
    setLoading(true)
    setError(null)
    try {
      const data = await getInvoice(uuid)
      setInvoice(data)
      setAmount(String(data.outstandingSen / 100))
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Invois tidak dapat dimuatkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uuid])

  const voidCurrent = async () => {
    if (!invoice || !voidReason.trim()) {
      setError('Sebab pembatalan diperlukan.')
      return
    }

    setVoiding(true)
    setError(null)
    try {
      await voidInvoice(invoice.uuid, voidReason)
      setVoidReason('')
      await load()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Invois tidak dapat dibatalkan.',
      )
    } finally {
      setVoiding(false)
    }
  }

  const recordPayment = async () => {
    if (!invoice) return
    const amountSen = Math.round(Number(amount) * 100)
    if (!Number.isFinite(amountSen) || amountSen <= 0) {
      setError('Jumlah bayaran tidak sah.')
      return
    }

    setSavingPayment(true)
    setError(null)
    setPaymentMessage(null)
    try {
      let proofFileUuid: string | null = null
      if (proofFile) {
        const uploaded = await uploadFile(proofFile, 'payment_proof')
        proofFileUuid = uploaded.fileUuid
      }

      const result = await createManualPayment({
        invoiceUuid: invoice.uuid,
        amountSen,
        method,
        paidAt,
        vendorReference: reference || null,
        proofFileUuid,
      })
      setReference('')
      setProofFile(null)
      setPaymentMessage(
        `Bayaran direkodkan. Status invois: ${invoiceStatusLabel(
          result.invoiceStatus,
        )}.`,
      )
      setPaymentFormOpen(false)
      await load()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Bayaran tidak dapat direkodkan.',
      )
    } finally {
      setSavingPayment(false)
    }
  }

  const openPaymentLink = async () => {
    if (!invoice) return
    setLinkLoading(true)
    setError(null)
    setPaymentMessage(null)
    try {
      const result = await getPaymentLink(invoice.uuid)
      setPaymentLink(result.url)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Pautan pembayaran tidak dapat dijana.',
      )
    } finally {
      setLinkLoading(false)
    }
  }

  const copyPaymentLink = async () => {
    if (!paymentLink) return
    try {
      await navigator.clipboard.writeText(paymentLink)
      setLinkCopied(true)
      window.setTimeout(() => setLinkCopied(false), 2000)
    } catch {
      setError('Pautan tidak dapat disalin. Salin secara manual.')
    }
  }

  const openReceipt = (payment: InvoiceDetail['payments'][number]) => {
    setReceiptPayment(payment)
    setReceiptShareUrl(null)
    setReceiptShareCopied(false)
  }

  const createReceiptShare = async () => {
    if (!receiptPayment?.receiptUuid) return
    setReceiptShareLoading(true)
    setError(null)
    try {
      const result = await getReceiptShareLink(receiptPayment.receiptUuid)
      setReceiptShareUrl(result.url)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Pautan resit tidak dapat dijana.',
      )
    } finally {
      setReceiptShareLoading(false)
    }
  }

  const copyReceiptShare = async () => {
    if (!receiptShareUrl) return
    try {
      await navigator.clipboard.writeText(receiptShareUrl)
      setReceiptShareCopied(true)
      window.setTimeout(() => setReceiptShareCopied(false), 2000)
    } catch {
      setError('Pautan tidak dapat disalin. Salin secara manual.')
    }
  }

  const openPackageModal = async () => {
    if (!invoice) return
    setPackageModalOpen(true)
    setPackageError(null)
    setSelectedPackageCode(invoice.packageCode)
    if (packageOptions.length > 0) return

    setPackageLoading(true)
    try {
      const result = await listPackages({ status: 'active', perPage: 100 })
      setPackageOptions(result.items)
    } catch (requestError) {
      setPackageError(
        requestError instanceof Error
          ? requestError.message
          : 'Pakej tidak dapat dimuatkan.',
      )
    } finally {
      setPackageLoading(false)
    }
  }

  const savePackage = async () => {
    if (!invoice || !selectedPackageCode) return
    setPackageSaving(true)
    setPackageError(null)
    try {
      const result = await changeInvoicePackage(
        invoice.uuid,
        selectedPackageCode,
      )
      setPaymentMessage(
        `Pakej ditukar kepada ${result.packageName} (${formatSen(
          result.amountSen,
        )}).`,
      )
      setPackageModalOpen(false)
      await load()
    } catch (requestError) {
      setPackageError(
        requestError instanceof Error
          ? requestError.message
          : 'Pakej invois tidak dapat diubah.',
      )
    } finally {
      setPackageSaving(false)
    }
  }

  const downloadPdf = async () => {
    if (!invoice || !invoiceDocRef.current) return
    setDownloadingPdf(true)
    setError(null)
    try {
      const invoiceNumber = `INV-${invoice.uuid
        .replaceAll('-', '')
        .slice(-8)
        .toUpperCase()}`
      await downloadElementAsPdf(
        invoiceDocRef.current,
        `CQMS-${invoiceNumber}.pdf`,
      )
    } catch {
      setError('PDF invois tidak dapat dijana.')
    } finally {
      setDownloadingPdf(false)
    }
  }

  const downloadReceiptPdf = async () => {
    if (!receiptPayment || !receiptRef.current) return
    setDownloadingReceiptPdf(true)
    setError(null)
    try {
      const receiptName =
        receiptPayment.receiptNumber ??
        `PAY-${receiptPayment.uuid
          .replaceAll('-', '')
          .slice(-8)
          .toUpperCase()}`
      await downloadElementAsPdf(
        receiptRef.current,
        `CQMS-${receiptName}.pdf`,
        { singlePage: true },
      )
    } catch {
      setError('PDF resit tidak dapat dijana.')
    } finally {
      setDownloadingReceiptPdf(false)
    }
  }

  if (loading) {
    return (
      <section className="card card-pad">
        <p className="muted">Memuatkan invois…</p>
      </section>
    )
  }

  if (error || !invoice) {
    return (
      <section className="card card-pad">
        <p className="form-error">{error ?? 'Invois tidak ditemui.'}</p>
        <Link className="btn btn-secondary" to="/invoices">
          <ArrowLeft className="icon" aria-hidden="true" />
          Back to invoices
        </Link>
      </section>
    )
  }

  const invoiceNumber = invoiceNumberFor(invoice.uuid)
  const packageLabel = invoice.packageName ?? invoice.packageCode
  const itemRows =
    invoice.lines.length > 0
      ? invoice.lines
      : [
          {
            id: 0,
            description: `${packageLabel} · ${invoice.periodMonth}`,
            quantity: 1,
            amountSen: invoice.amountSen,
          },
        ]

  const receiptReference = receiptReferenceFor(packageLabel)
  const receiptDescription = receiptPayment
    ? receiptDescriptionFor(
        packageLabel,
        invoice.periodMonth,
        invoice.studentName,
        receiptPayment.amountSen,
      )
    : ''
  const receiptShareMessage = receiptPayment
    ? `${invoice.studentName}, resit CQMS ${receiptPayment.receiptNumber ?? ''} bagi ${invoice.periodMonth} sebanyak ${formatSen(receiptPayment.amountSen)}: ${receiptShareUrl ?? ''}`
    : ''

  return (
    <>
      {error ? <p className="form-error">{error}</p> : null}
      {paymentMessage ? (
        <p className="helper" style={{ marginBottom: '12px' }}>
          {paymentMessage}
        </p>
      ) : null}

      <section className="grid-12 invoice-detail-layout">
        <div className="span-8 invoice-main">
          <article className="card card-pad invoice-document" ref={invoiceDocRef}>
            <div className="invoice-doc-top">
              <div className="invoice-doc-brand">
                <img src="/cqms-icon.png" alt="CQMS" />
                <div>
                  <strong>CQMS</strong>
                  <span>Celik Al-Quran</span>
                  <span>app.celikquran.com</span>
                </div>
              </div>
              <div className="invoice-doc-meta">
                <div>
                  <span>Date</span>
                  <strong>{formatDate(invoice.issuedAt)}</strong>
                </div>
                <div>
                  <span>Invoice No</span>
                  <strong>{invoiceNumber}</strong>
                </div>
              </div>
            </div>

            <div className="invoice-doc-parties">
              <div>
                <span className="invoice-doc-label">Bill to</span>
                <strong>{invoice.studentName}</strong>
                <p>{invoice.studentPhone}</p>
                <p>
                  {invoice.periodMonth} · {packageLabel}
                </p>
              </div>
              <div className="invoice-doc-status">
                <span className="invoice-doc-label">Status</span>
                <span
                  className={`badge ${
                    statusBadge[invoice.status] ?? 'badge-neutral'
                  }`}
                >
                  {invoiceStatusLabel(invoice.status)}
                </span>
              </div>
            </div>

            <div className="invoice-doc-table-wrap">
              <table className="invoice-doc-table">
                <thead>
                  <tr>
                    <th>Qty</th>
                    <th>Items</th>
                    <th className="num">Unit Price</th>
                    <th className="num">Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {itemRows.map((line) => {
                    const unitPriceSen =
                      line.quantity > 0
                        ? Math.round(line.amountSen / line.quantity)
                        : line.amountSen
                    return (
                      <tr key={line.id}>
                        <td>{line.quantity}</td>
                        <td>{line.description}</td>
                        <td className="num">
                          {unitPriceSen === 0
                            ? 'Included'
                            : formatSen(unitPriceSen)}
                        </td>
                        <td className="num">{formatSen(line.amountSen)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="invoice-doc-total">
              <span>Total</span>
              <strong>{formatSen(invoice.amountSen)}</strong>
            </div>

            <div className="invoice-payment-record">
              <div className="invoice-payment-record-header">
                <div>
                  <h4>Payment records</h4>
                  <p>
                    {invoice.payments.length === 0
                      ? 'Tiada bayaran direkodkan.'
                      : `${invoice.payments.length} bayaran direkodkan.`}
                  </p>
                </div>
                <div className="invoice-payment-record-meta">
                  <span
                    className={`badge ${
                      statusBadge[invoice.status] ?? 'badge-neutral'
                    }`}
                  >
                    {invoiceStatusLabel(invoice.status)}
                  </span>
                  <span className="badge badge-neutral">
                    Outstanding {formatSen(invoice.outstandingSen)}
                  </span>
                </div>
              </div>

              {invoice.payments.length > 0 ? (
                <div className="table-wrap invoice-payment-table-wrap">
                  <table className="data-table invoice-payment-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Amount</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoice.payments.map((payment) => (
                        <tr key={payment.uuid}>
                          <td>
                            {formatDate(
                              payment.paidAt ?? payment.createdAt,
                            )}
                          </td>
                          <td className="num">
                            {formatSen(payment.amountSen)}
                          </td>
                          <td>
                            <button
                              className="btn btn-secondary btn-sm"
                              type="button"
                              onClick={() => openReceipt(payment)}
                            >
                              <ReceiptText
                                className="icon"
                                aria-hidden="true"
                              />
                              Receipt
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {invoice.status === 'void' ? (
                <p className="muted">
                  Invois ini dibatalkan; bayaran tidak diterima.
                </p>
              ) : invoice.status === 'paid' ? (
                <p className="muted">Invois ini sudah dibayar sepenuhnya.</p>
              ) : (
                <>
                  <button
                    className="btn btn-primary invoice-action-button"
                    type="button"
                    onClick={() => setPaymentFormOpen((open) => !open)}
                  >
                    <Plus className="icon" aria-hidden="true" />
                    {paymentFormOpen ? 'Hide payment form' : 'Record Payment'}
                  </button>
                  {paymentFormOpen ? (
                    <div className="invoice-payment-form">
                      <div className="form-grid">
                        <div className="field">
                          <label htmlFor="payment-amount">Amount (RM)</label>
                          <input
                            className="input"
                            id="payment-amount"
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={amount}
                            onChange={(event) => setAmount(event.target.value)}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor="payment-method">Method</label>
                          <select
                            className="select"
                            id="payment-method"
                            value={method}
                            onChange={(event) =>
                              setMethod(
                                event.target.value as
                                  | 'cash'
                                  | 'bank_transfer'
                                  | 'manual',
                              )
                            }
                          >
                            <option value="bank_transfer">Bank transfer</option>
                            <option value="cash">Cash</option>
                            <option value="manual">Manual</option>
                          </select>
                        </div>
                        <div className="field">
                          <label htmlFor="payment-date">Paid at</label>
                          <input
                            className="input"
                            id="payment-date"
                            type="date"
                            value={paidAt}
                            onChange={(event) => setPaidAt(event.target.value)}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor="payment-reference">Reference</label>
                          <input
                            className="input"
                            id="payment-reference"
                            value={reference}
                            onChange={(event) =>
                              setReference(event.target.value)
                            }
                            placeholder="Bank reference or note"
                          />
                        </div>
                        <div className="field field-wide">
                          <label htmlFor="payment-proof">Proof file</label>
                          <FileUploadButton
                            id="payment-proof"
                            accept="image/jpeg,image/png,image/webp,application/pdf"
                            fileName={proofFile?.name}
                            helper="JPEG, PNG, WebP atau PDF · maksimum 5MB."
                            onChange={setProofFile}
                          />
                        </div>
                      </div>
                      <button
                        className="btn btn-primary invoice-action-button"
                        type="button"
                        disabled={savingPayment}
                        onClick={() => void recordPayment()}
                      >
                        {savingPayment ? (
                          <Loader2 className="icon" aria-hidden="true" />
                        ) : (
                          <Upload className="icon" aria-hidden="true" />
                        )}
                        {savingPayment ? 'Menyimpan…' : 'Save payment'}
                      </button>
                    </div>
                  ) : null}
                </>
              )}
            </div>

            {invoice.voidedAt ? (
              <div className="invoice-doc-note">
                <strong>Voided</strong>
                <span>
                  {formatDate(invoice.voidedAt)} ·{' '}
                  {invoice.voidReason ?? 'Tiada sebab direkodkan.'}
                </span>
              </div>
            ) : null}

            <div className="invoice-doc-footer">
              <span>Prepared by CQMS · app.celikquran.com</span>
              <span>
                Payment status: {invoiceStatusLabel(invoice.status)}
              </span>
            </div>
          </article>

        </div>

        <aside className="span-4 invoice-side">
          <article className="card card-pad invoice-actions-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Actions</h3>
                <p className="card-subtitle">Invois dan bayaran</p>
              </div>
              <FileText className="icon" aria-hidden="true" />
            </div>

            <div className="invoice-action-links">
              <Link className="btn btn-secondary" to="/invoices">
                <ArrowLeft className="icon" aria-hidden="true" />
                Back to invoices
              </Link>
              <Link
                className="btn btn-secondary"
                to={`/student/${invoice.studentUuid}`}
              >
                <User className="icon" aria-hidden="true" />
                View student
              </Link>
              <button
                className="btn btn-secondary"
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
              <button
                className="btn btn-secondary"
                type="button"
                disabled={
                  invoice.status === 'void' || invoice.status === 'paid'
                }
                onClick={() => void openPackageModal()}
              >
                <Package className="icon" aria-hidden="true" />
                Change Package
              </button>
            </div>

            <div className="invoice-action-section">
              <h4>Student payment link</h4>
              {invoice.status === 'void' ? (
                <p className="muted">
                  Invois ini dibatalkan. Pautan pembayaran tidak tersedia.
                </p>
              ) : invoice.outstandingSen === 0 ? (
                <p className="muted">Tiada baki untuk dibayar.</p>
              ) : (
                <>
                  <p className="helper">
                    Pautan FPX untuk pelajar membayar baki{' '}
                    {formatSen(invoice.outstandingSen)} melalui BayarCash.
                  </p>
                  <button
                    className="btn btn-secondary invoice-action-button"
                    type="button"
                    disabled={linkLoading}
                    onClick={() => void openPaymentLink()}
                  >
                    {linkLoading ? (
                      <Loader2 className="icon" aria-hidden="true" />
                    ) : (
                      <ExternalLink className="icon" aria-hidden="true" />
                    )}
                    {linkLoading
                      ? 'Menjana…'
                      : paymentLink
                        ? 'Regenerate link'
                        : 'Generate payment link'}
                  </button>
                  {paymentLink ? (
                    <div className="payment-link-box">
                      <input
                        className="input"
                        readOnly
                        value={paymentLink}
                        aria-label="Student payment link"
                        onFocus={(event) => event.currentTarget.select()}
                      />
                      <div className="payment-link-actions">
                        <button
                          className="btn btn-secondary btn-sm"
                          type="button"
                          onClick={() => void copyPaymentLink()}
                        >
                          {linkCopied ? (
                            <Check className="icon" aria-hidden="true" />
                          ) : (
                            <Copy className="icon" aria-hidden="true" />
                          )}
                          {linkCopied ? 'Copied' : 'Copy link'}
                        </button>
                        <a
                          className="btn btn-secondary btn-sm"
                          href={paymentLink}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <ExternalLink className="icon" aria-hidden="true" />
                          Open
                        </a>
                        <a
                          className="btn btn-secondary btn-sm"
                          href={`https://wa.me/?text=${encodeURIComponent(
                            `${invoice.studentName}, sila bayar invois CQMS (${invoice.periodMonth}) sebanyak ${formatSen(
                              invoice.outstandingSen,
                            )} melalui pautan ini: ${paymentLink}`,
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <MessageCircle className="icon" aria-hidden="true" />
                          WhatsApp
                        </a>
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </div>

            <div className="invoice-action-section">
              <h4>Void invoice</h4>
              {invoice.status === 'void' ? (
                <p className="muted">Invois ini sudah dibatalkan.</p>
              ) : invoice.status === 'paid' ? (
                <p className="muted">
                  Invois yang sudah dibayar tidak boleh dibatalkan di sini.
                </p>
              ) : (
                <>
                  <div className="field">
                    <label htmlFor="invoice-void-reason">Reason</label>
                    <textarea
                      className="textarea"
                      id="invoice-void-reason"
                      value={voidReason}
                      onChange={(event) => setVoidReason(event.target.value)}
                      placeholder="Sebab pembatalan invois…"
                    />
                  </div>
                  <button
                    className="btn btn-secondary invoice-action-button"
                    type="button"
                    disabled={voiding || !voidReason.trim()}
                    onClick={() => void voidCurrent()}
                  >
                    {voiding ? (
                      <Loader2 className="icon" aria-hidden="true" />
                    ) : (
                      <Ban className="icon" aria-hidden="true" />
                    )}
                    {voiding ? 'Membatalkan…' : 'Void invoice'}
                  </button>
                </>
              )}
            </div>
          </article>
        </aside>
      </section>

      {packageModalOpen ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={() => setPackageModalOpen(false)}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="change-package-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3 className="modal-title" id="change-package-title">
                  Change Package
                </h3>
                <p className="card-subtitle">
                  Current package: {packageLabel} ·{' '}
                  {formatSen(invoice.amountSen)}
                </p>
              </div>
              <button
                className="modal-close"
                type="button"
                aria-label="Close"
                onClick={() => setPackageModalOpen(false)}
              >
                <X className="icon" aria-hidden="true" />
              </button>
            </div>
            <div className="modal-body">
              {packageLoading ? (
                <p className="muted">Memuatkan pakej…</p>
              ) : (
                <div className="field">
                  <label htmlFor="invoice-package-code">Package</label>
                  <select
                    className="select"
                    id="invoice-package-code"
                    value={selectedPackageCode}
                    onChange={(event) =>
                      setSelectedPackageCode(event.target.value)
                    }
                  >
                    <option value="">Select package</option>
                    {packageOptions.map((pkg) => (
                      <option key={pkg.code} value={pkg.code}>
                        {pkg.name} · {formatSen(pkg.priceSen)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {packageError ? (
                <p className="form-error" style={{ marginTop: '12px' }}>
                  {packageError}
                </p>
              ) : null}
            </div>
            <div className="modal-actions">
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() => setPackageModalOpen(false)}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                type="button"
                disabled={
                  packageSaving || packageLoading || !selectedPackageCode
                }
                onClick={() => void savePackage()}
              >
                {packageSaving ? (
                  <Loader2 className="icon" aria-hidden="true" />
                ) : (
                  <Package className="icon" aria-hidden="true" />
                )}
                {packageSaving ? 'Menyimpan…' : 'Change package'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {receiptPayment ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={() => setReceiptPayment(null)}
        >
          <div
            className="modal payment-receipt-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-receipt-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3 className="modal-title" id="payment-receipt-title">
                  Receipt
                </h3>
                <p className="card-subtitle">Payment record details</p>
              </div>
              <button
                className="modal-close"
                type="button"
                aria-label="Close"
                onClick={() => setReceiptPayment(null)}
              >
                <X className="icon" aria-hidden="true" />
              </button>
            </div>
            <div className="modal-body">
              <div className="payment-receipt">
                <ReceiptDocument
                  innerRef={receiptRef}
                  data={{
                    receiptNumber: receiptPayment.receiptNumber,
                    date: receiptPayment.paidAt ?? receiptPayment.createdAt,
                    status: receiptPayment.status,
                    studentName: invoice.studentName,
                    studentPhone: invoice.studentPhone,
                    reference: receiptReference,
                    method: receiptPayment.method,
                    periodMonth: invoice.periodMonth,
                    invoiceNumber,
                    description: receiptDescription,
                    amountSen: receiptPayment.amountSen,
                    outstandingSen: invoice.outstandingSen,
                  }}
                />

                {receiptPayment.proofFileUuid ? (
                  <div className="payment-receipt-proof">
                    <span>Proof file</span>
                    <a
                      href={fileUrl(receiptPayment.proofFileUuid)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {fileNameFromKey(receiptPayment.proofObjectKey) ??
                        'View file'}
                    </a>
                  </div>
                ) : null}

                {receiptPayment.receiptUuid ? (
                  <div className="receipt-share-box">
                    <div className="receipt-share-head">
                      <div>
                        <strong>Share receipt</strong>
                        <p>
                          Hantar pautan resit kepada pelajar, atau muat turun
                          PDF untuk dilampirkan.
                        </p>
                      </div>
                      <button
                        className="btn btn-secondary btn-sm"
                        type="button"
                        disabled={receiptShareLoading}
                        onClick={() => void createReceiptShare()}
                      >
                        {receiptShareLoading ? (
                          <Loader2 className="icon" aria-hidden="true" />
                        ) : (
                          <ExternalLink className="icon" aria-hidden="true" />
                        )}
                        {receiptShareLoading
                          ? 'Creating…'
                          : receiptShareUrl
                            ? 'Regenerate link'
                            : 'Create share link'}
                      </button>
                    </div>
                    {receiptShareUrl ? (
                      <div className="payment-link-box">
                        <input
                          className="input"
                          readOnly
                          value={receiptShareUrl}
                          aria-label="Receipt share link"
                          onFocus={(event) => event.currentTarget.select()}
                        />
                        <div className="payment-link-actions">
                          <button
                            className="btn btn-secondary btn-sm"
                            type="button"
                            onClick={() => void copyReceiptShare()}
                          >
                            {receiptShareCopied ? (
                              <Check className="icon" aria-hidden="true" />
                            ) : (
                              <Copy className="icon" aria-hidden="true" />
                            )}
                            {receiptShareCopied ? 'Copied' : 'Copy link'}
                          </button>
                          <a
                            className="btn btn-secondary btn-sm"
                            href={receiptShareUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <ExternalLink
                              className="icon"
                              aria-hidden="true"
                            />
                            Open
                          </a>
                          <a
                            className="btn btn-secondary btn-sm"
                            href={`https://wa.me/${normalizeWaPhone(
                              invoice.studentPhone,
                            )}?text=${encodeURIComponent(receiptShareMessage)}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <MessageCircle
                              className="icon"
                              aria-hidden="true"
                            />
                            WhatsApp
                          </a>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
            <div className="modal-actions">
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() => setReceiptPayment(null)}
              >
                Close
              </button>
              <button
                className="btn btn-primary"
                type="button"
                disabled={downloadingReceiptPdf}
                onClick={() => void downloadReceiptPdf()}
              >
                {downloadingReceiptPdf ? (
                  <Loader2 className="icon" aria-hidden="true" />
                ) : (
                  <Download className="icon" aria-hidden="true" />
                )}
                {downloadingReceiptPdf ? 'Generating PDF…' : 'Download PDF'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
