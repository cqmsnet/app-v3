import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Ban,
  CreditCard,
  ExternalLink,
  FileText,
  Loader2,
  ReceiptText,
  Upload,
} from 'lucide-react'
import {
  formatSen,
  getInvoice,
  voidInvoice,
  type InvoiceDetail,
} from '../lib/invoices'
import { createBillplzBill, createManualPayment } from '../lib/payments'
import { fileUrl, uploadFile } from '../lib/files'

const statusBadge: Record<string, string> = {
  unpaid: 'badge-warning',
  partial: 'badge-info',
  paid: 'badge-success',
  void: 'badge-neutral',
  carried_forward: 'badge-neutral',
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
        `Bayaran direkodkan. Status invois: ${result.invoiceStatus}.`,
      )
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

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Finance</span>
          <h2>{invoice.studentName}</h2>
          <p>
            {invoice.periodMonth} · {invoice.packageCode} ·{' '}
            {formatSen(invoice.amountSen)}
          </p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/invoices">
            <ArrowLeft className="icon" aria-hidden="true" />
            Back to invoices
          </Link>
          <Link
            className="btn btn-secondary"
            to={`/students/${invoice.studentUuid}`}
          >
            View student
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}
      {paymentMessage ? (
        <p className="helper" style={{ marginBottom: '12px' }}>
          {paymentMessage}
        </p>
      ) : null}

      <section className="report-summary" aria-label="Invoice summary">
        <div className="report-summary-item">
          <span>Amount</span>
          <strong>{formatSen(invoice.amountSen)}</strong>
        </div>
        <div className="report-summary-item">
          <span>Paid</span>
          <strong>{formatSen(invoice.paidSen)}</strong>
        </div>
        <div className="report-summary-item">
          <span>Outstanding</span>
          <strong>{formatSen(invoice.outstandingSen)}</strong>
        </div>
        <div className="report-summary-item">
          <span>Carry forward</span>
          <strong>{invoice.carryforwardCredit}</strong>
        </div>
      </section>

      <section className="grid-12">
        <article className="card card-pad span-7">
          <div className="card-header">
            <div>
              <h3 className="card-title">Invoice details</h3>
              <p className="card-subtitle">Snapshot semasa invois</p>
            </div>
            <span
              className={`badge ${
                statusBadge[invoice.status] ?? 'badge-neutral'
              }`}
            >
              {invoice.status}
            </span>
          </div>
          <div className="info-grid">
            <div className="info-item">
              <span>Student</span>
              <strong>{invoice.studentName}</strong>
            </div>
            <div className="info-item">
              <span>Phone</span>
              <strong>{invoice.studentPhone}</strong>
            </div>
            <div className="info-item">
              <span>Period</span>
              <strong>{invoice.periodMonth}</strong>
            </div>
            <div className="info-item">
              <span>Package</span>
              <strong>{invoice.packageCode}</strong>
            </div>
            <div className="info-item">
              <span>Issued</span>
              <strong>
                {new Date(invoice.issuedAt).toLocaleString('ms-MY')}
              </strong>
            </div>
            <div className="info-item">
              <span>Due date</span>
              <strong>{invoice.dueDate ?? '—'}</strong>
            </div>
            {invoice.voidedAt ? (
              <>
                <div className="info-item">
                  <span>Voided at</span>
                  <strong>
                    {new Date(invoice.voidedAt).toLocaleString('ms-MY')}
                  </strong>
                </div>
                <div className="info-item info-item-wide">
                  <span>Void reason</span>
                  <strong>{invoice.voidReason ?? '—'}</strong>
                </div>
              </>
            ) : null}
          </div>
        </article>

        <article className="card card-pad span-5">
          <div className="card-header">
            <div>
              <h3 className="card-title">Void invoice</h3>
              <p className="card-subtitle">
                Invois tidak dipadam; sejarah kekal.
              </p>
            </div>
            <Ban className="icon" aria-hidden="true" />
          </div>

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
                className="btn btn-secondary"
                type="button"
                disabled={voiding || !voidReason.trim()}
                onClick={() => void voidCurrent()}
                style={{ marginTop: '12px' }}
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
        </article>
      </section>

      <section className="grid-12">
        <article className="card card-pad span-7">
          <div className="card-header">
            <div>
              <h3 className="card-title">Record payment</h3>
              <p className="card-subtitle">
                Bayaran manual, pindahan bank atau tunai.
              </p>
            </div>
            <CreditCard className="icon" aria-hidden="true" />
          </div>

          {invoice.status === 'void' ? (
            <p className="muted">Invois ini dibatalkan; bayaran tidak diterima.</p>
          ) : invoice.status === 'paid' ? (
            <p className="muted">Invois ini sudah dibayar sepenuhnya.</p>
          ) : (
            <>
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
                    onChange={(event) => setReference(event.target.value)}
                    placeholder="Bank reference or note"
                  />
                </div>
                <div className="field field-wide">
                  <label htmlFor="payment-proof">Proof file</label>
                  <input
                    className="input"
                    id="payment-proof"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(event) =>
                      setProofFile(event.target.files?.[0] ?? null)
                    }
                  />
                  <p className="helper">JPEG, PNG, WebP atau PDF · maksimum 5MB.</p>
                </div>
              </div>
              <button
                className="btn btn-primary"
                type="button"
                disabled={savingPayment}
                onClick={() => void recordPayment()}
                style={{ marginTop: '12px' }}
              >
                {savingPayment ? (
                  <Loader2 className="icon" aria-hidden="true" />
                ) : (
                  <Upload className="icon" aria-hidden="true" />
                )}
                {savingPayment ? 'Menyimpan…' : 'Record payment'}
              </button>
            </>
          )}
        </article>

        <article className="card card-pad span-5">
          <div className="card-header">
            <div>
              <h3 className="card-title">Billplz</h3>
              <p className="card-subtitle">
                Cipta bill online untuk baki invois.
              </p>
            </div>
            <ExternalLink className="icon" aria-hidden="true" />
          </div>

          {invoice.outstandingSen === 0 ? (
            <p className="muted">Tiada baki untuk dibayar.</p>
          ) : (
            <>
              <p className="helper">
                Bill dicipta untuk baki {formatSen(invoice.outstandingSen)}.
              </p>
              <button
                className="btn btn-secondary"
                type="button"
                disabled={billplzLoading}
                onClick={() => void billplz()}
                style={{ marginTop: '12px' }}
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
                    Open bill <ExternalLink className="icon" aria-hidden="true" />
                  </a>
                </p>
              ) : null}
            </>
          )}
        </article>
      </section>

      <section className="grid-12">
        <article className="card table-card span-7">
          <div className="card-header">
            <div>
              <h3 className="card-title">Invoice lines</h3>
              <p className="card-subtitle">
                Jumlah invois boleh dihasilkan semula daripada baris ini.
              </p>
            </div>
            <FileText className="icon" aria-hidden="true" />
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Qty</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {invoice.lines.map((line) => (
                  <tr key={line.id}>
                    <td>{line.type}</td>
                    <td>{line.description}</td>
                    <td className="num">{line.quantity}</td>
                    <td className="num">{formatSen(line.amountSen)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="card table-card span-5">
          <div className="card-header">
            <div>
              <h3 className="card-title">Payments</h3>
              <p className="card-subtitle">
                Rekod pembayaran untuk invois ini.
              </p>
            </div>
            <CreditCard className="icon" aria-hidden="true" />
          </div>
          {invoice.payments.length === 0 ? (
            <div className="table-empty">
              <p>Tiada pembayaran direkodkan.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Method</th>
                    <th>Status</th>
                    <th>Amount</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.payments.map((payment) => (
                    <tr key={payment.uuid}>
                      <td className="num">
                        {new Date(payment.createdAt).toLocaleDateString('ms-MY')}
                      </td>
                      <td>{payment.method}</td>
                      <td>{payment.status}</td>
                      <td className="num">{formatSen(payment.amountSen)}</td>
                      <td>
                        <div className="row-actions">
                          {payment.proofFileUuid ? (
                            <a
                              className="row-action"
                              href={fileUrl(payment.proofFileUuid)}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Proof
                            </a>
                          ) : null}
                          {payment.receiptUuid ? (
                            <Link
                              className="row-action"
                              to={`/receipts/${payment.receiptUuid}`}
                            >
                              <ReceiptText
                                className="icon"
                                aria-hidden="true"
                              />
                              Receipt
                            </Link>
                          ) : null}
                          {payment.vendorUrl ? (
                            <a
                              className="row-action"
                              href={payment.vendorUrl}
                              target="_blank"
                              rel="noreferrer"
                            >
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
        </article>
      </section>
    </>
  )
}
