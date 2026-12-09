import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Ban,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Package,
  Plus,
  ReceiptText,
  Upload,
  User,
  X,
} from 'lucide-react'
import { FileUploadButton } from '../components/FileUploadButton'
import {
  changeInvoicePackage,
  formatSen,
  getInvoice,
  invoiceStatusLabel,
  voidInvoice,
  type InvoiceDetail,
} from '../lib/invoices'
import { createBillplzBill, createManualPayment } from '../lib/payments'
import { listPackages, type PackageRow } from '../lib/packages'
import { fileUrl, uploadFile } from '../lib/files'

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
  const [billplzLoading, setBillplzLoading] = useState(false)
  const [billplzUrl, setBillplzUrl] = useState<string | null>(null)
  const [packageModalOpen, setPackageModalOpen] = useState(false)
  const [packageOptions, setPackageOptions] = useState<PackageRow[]>([])
  const [packageLoading, setPackageLoading] = useState(false)
  const [selectedPackageCode, setSelectedPackageCode] = useState('')
  const [packageSaving, setPackageSaving] = useState(false)
  const [packageError, setPackageError] = useState<string | null>(null)
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const [paymentFormOpen, setPaymentFormOpen] = useState(false)
  const [receiptPayment, setReceiptPayment] = useState<
    InvoiceDetail['payments'][number] | null
  >(null)
  const invoiceDocRef = useRef<HTMLElement>(null)

  const load = async () => {
    if (!uuid) return
    setLoading(true)
    setError(null)
    try {
      const data = await getInvoice(uuid)
      setInvoice(data)
      setAmount(String(data.outstandingSen / 100))
      setBillplzUrl(
        data.payments.find((payment) => payment.vendorUrl)?.vendorUrl ?? null,
      )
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

  const billplz = async () => {
    if (!invoice) return
    setBillplzLoading(true)
    setError(null)
    try {
      const result = await createBillplzBill(invoice.uuid)
      setBillplzUrl(result.url)
      setPaymentMessage(
        result.existing
          ? 'Bill Billplz sedia ada digunakan semula.'
          : 'Bill Billplz dicipta.',
      )
      await load()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Bill Billplz tidak dapat dicipta.',
      )
    } finally {
      setBillplzLoading(false)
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
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ])
      const canvas = await html2canvas(invoiceDocRef.current, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
      })
      const imageData = canvas.toDataURL('image/png')
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      })
      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()
      const imageHeight = (canvas.height * pageWidth) / canvas.width
      let heightLeft = imageHeight
      let position = 0

      pdf.addImage(imageData, 'PNG', 0, position, pageWidth, imageHeight)
      heightLeft -= pageHeight

      while (heightLeft > 0) {
        position = heightLeft - imageHeight
        pdf.addPage()
        pdf.addImage(imageData, 'PNG', 0, position, pageWidth, imageHeight)
        heightLeft -= pageHeight
      }

      const invoiceNumber = `INV-${invoice.uuid
        .replaceAll('-', '')
        .slice(-8)
        .toUpperCase()}`
      pdf.setProperties({ title: invoiceNumber })
      pdf.save(`${invoiceNumber}.pdf`)
    } catch {
      setError('PDF invois tidak dapat dijana.')
    } finally {
      setDownloadingPdf(false)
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

  const invoiceNumber = `INV-${invoice.uuid
    .replaceAll('-', '')
    .slice(-8)
    .toUpperCase()}`
  const itemRows =
    invoice.lines.length > 0
      ? invoice.lines
      : [
          {
            id: 0,
            description: `${invoice.packageCode} · ${invoice.periodMonth}`,
            quantity: 1,
            amountSen: invoice.amountSen,
          },
        ]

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
                  {invoice.periodMonth} · {invoice.packageCode}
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
                        <th>Method</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Reference</th>
                        <th></th>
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
                          <td>{payment.method.replaceAll('_', ' ')}</td>
                          <td className="num">
                            {formatSen(payment.amountSen)}
                          </td>
                          <td>{payment.status}</td>
                          <td>{payment.vendorReference ?? '—'}</td>
                          <td>
                            <button
                              className="btn btn-secondary btn-sm"
                              type="button"
                              onClick={() => setReceiptPayment(payment)}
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
              <h4>Billplz</h4>
              {invoice.outstandingSen === 0 ? (
                <p className="muted">Tiada baki untuk dibayar.</p>
              ) : (
                <>
                  <p className="helper">
                    Bill dicipta untuk baki {formatSen(invoice.outstandingSen)}.
                  </p>
                  <button
                    className="btn btn-secondary invoice-action-button"
                    type="button"
                    disabled={billplzLoading}
                    onClick={() => void billplz()}
                  >
                    {billplzLoading ? (
                      <Loader2 className="icon" aria-hidden="true" />
                    ) : (
                      <ExternalLink className="icon" aria-hidden="true" />
                    )}
                    {billplzLoading ? 'Mencipta…' : 'Create Billplz bill'}
                  </button>
                  {billplzUrl ? (
                    <p style={{ marginTop: '12px' }}>
                      <a
                        className="row-action"
                        href={billplzUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open bill{' '}
                        <ExternalLink className="icon" aria-hidden="true" />
                      </a>
                    </p>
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
                  Current package: {invoice.packageCode} ·{' '}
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
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-receipt-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3 className="modal-title" id="payment-receipt-title">
                  Payment receipt
                </h3>
                <p className="card-subtitle">
                  {formatSen(receiptPayment.amountSen)} ·{' '}
                  {formatDate(
                    receiptPayment.paidAt ?? receiptPayment.createdAt,
                  )}
                </p>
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
              <div className="receipt-detail-grid">
                <div>
                  <span>Date</span>
                  <strong>
                    {formatDate(
                      receiptPayment.paidAt ?? receiptPayment.createdAt,
                    )}
                  </strong>
                </div>
                <div>
                  <span>Method</span>
                  <strong>
                    {receiptPayment.method.replaceAll('_', ' ')}
                  </strong>
                </div>
                <div>
                  <span>Amount</span>
                  <strong>{formatSen(receiptPayment.amountSen)}</strong>
                </div>
                <div>
                  <span>Status</span>
                  <strong>{receiptPayment.status}</strong>
                </div>
                <div>
                  <span>Reference</span>
                  <strong>{receiptPayment.vendorReference ?? '—'}</strong>
                </div>
                {receiptPayment.proofFileUuid ? (
                  <div>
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
              {receiptPayment.receiptUuid ? (
                <Link
                  className="btn btn-primary"
                  to={`/receipt/${receiptPayment.receiptUuid}`}
                >
                  <ReceiptText className="icon" aria-hidden="true" />
                  Open receipt
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
