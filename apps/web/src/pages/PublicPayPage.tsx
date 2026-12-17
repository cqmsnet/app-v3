import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { formatSen } from '../lib/payments'
import {
  ReceiptDocument,
  receiptDescriptionFor,
  receiptReferenceFor,
} from '../components/ReceiptDocument'
import { downloadElementAsPdf } from '../lib/pdf'
import {
  getPublicInvoice,
  getPublicReceipt,
  startBayarcashPayment,
  type PublicInvoice,
  type PublicReceipt,
} from '../lib/publicPayments'

const POLL_INTERVAL_MS = 5000
const MAX_POLLS = 24

function formatDate(value: string | null) {
  if (!value) return null
  return new Date(value).toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function PublicPayPage() {
  const { token = '' } = useParams<{ token: string }>()
  const [params] = useSearchParams()
  const returnedFromGateway =
    params.get('return') === '1' || params.has('status')

  const [invoice, setInvoice] = useState<PublicInvoice | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const [receipt, setReceipt] = useState<PublicReceipt | null>(null)
  const [receiptLoading, setReceiptLoading] = useState(false)
  const [downloadingReceipt, setDownloadingReceipt] = useState(false)
  const pollsLeft = useRef(MAX_POLLS)
  const receiptRef = useRef<HTMLDivElement>(null)

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      try {
        const data = await getPublicInvoice(token)
        setInvoice(data)
        setError(null)
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'Invois tidak dapat dimuatkan.',
        )
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [token],
  )

  useEffect(() => {
    void load()
  }, [load])

  const paid = Boolean(
    invoice && (invoice.outstandingSen === 0 || invoice.status === 'paid'),
  )
  const waitingForConfirmation = Boolean(
    invoice &&
    !paid &&
    invoice.payment?.status === 'pending' &&
    returnedFromGateway,
  )

  useEffect(() => {
    if (!waitingForConfirmation) return

    pollsLeft.current = MAX_POLLS
    const timer = window.setInterval(() => {
      if (pollsLeft.current <= 0) {
        window.clearInterval(timer)
        return
      }
      pollsLeft.current -= 1
      void load(true)
    }, POLL_INTERVAL_MS)

    return () => window.clearInterval(timer)
  }, [waitingForConfirmation, load])

  const receiptToken = invoice?.receiptToken ?? null
  useEffect(() => {
    if (!paid || !receiptToken) {
      setReceipt(null)
      return
    }
    let cancelled = false
    setReceiptLoading(true)
    getPublicReceipt(receiptToken)
      .then((data) => {
        if (!cancelled) setReceipt(data)
      })
      .catch(() => {
        if (!cancelled) setReceipt(null)
      })
      .finally(() => {
        if (!cancelled) setReceiptLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [paid, receiptToken])

  const downloadReceipt = async () => {
    if (!receipt || !receiptRef.current) return
    setDownloadingReceipt(true)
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
      setDownloadingReceipt(false)
    }
  }

  const pay = async (forceNew = false) => {
    setStarting(true)
    setError(null)
    try {
      const result = await startBayarcashPayment(token, { forceNew })
      window.location.assign(result.url)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Pembayaran FPX tidak dapat dimulakan.',
      )
      setStarting(false)
    }
  }

  const receiptPackageLabel = receipt
    ? (receipt.packageName ?? receipt.packageCode)
    : ''

  return (
    <div className="pay-page">
      <main
        className={`pay-shell${
          paid && receiptToken ? ' pay-shell-wide' : ''
        }`}
      >
        <header className="pay-brand">
          <img src="/cqms-icon.png" alt="CQMS" />
          <div>
            <strong>Celik Quran Sdn Bhd</strong>
            <span>Pembayaran invois · FPX</span>
          </div>
        </header>

        {loading ? (
          <section className="pay-card pay-state">
            <Loader2 className="icon spin" aria-hidden="true" />
            <p>Memuatkan invois…</p>
          </section>
        ) : error && !invoice ? (
          <section className="pay-card pay-state">
            <AlertTriangle className="icon" aria-hidden="true" />
            <h1>Pautan tidak sah</h1>
            <p>{error}</p>
            <p className="pay-help">
              Sila minta pautan pembayaran baharu daripada pihak pentadbir
              CQMS.
            </p>
          </section>
        ) : invoice ? (
          <>
            <section className="pay-card">
              <div className="pay-card-head">
                <div>
                  <span className="pay-label">Invois</span>
                  <h1>{invoice.invoiceNumber}</h1>
                  <p className="pay-sub">
                    {invoice.studentName} · {invoice.periodMonth}
                  </p>
                </div>
                <span
                  className={`badge ${
                    paid
                      ? 'badge-success'
                      : invoice.status === 'void'
                        ? 'badge-neutral'
                        : 'badge-warning'
                  }`}
                >
                  {paid
                    ? 'Telah dibayar'
                    : invoice.status === 'void'
                      ? 'Dibatalkan'
                      : invoice.paidSen > 0
                        ? 'Bayaran sebahagian'
                        : 'Belum dibayar'}
                </span>
              </div>

              <dl className="pay-details">
                <div>
                  <dt>Pelajar</dt>
                  <dd>{invoice.studentName}</dd>
                </div>
                <div>
                  <dt>Bulan invois</dt>
                  <dd>{invoice.periodMonth}</dd>
                </div>
                {invoice.packageName ? (
                  <div>
                    <dt>Pakej</dt>
                    <dd>{invoice.packageName}</dd>
                  </div>
                ) : null}
                <div>
                  <dt>Jumlah invois</dt>
                  <dd>{formatSen(invoice.amountSen)}</dd>
                </div>
                {invoice.paidSen > 0 && !paid ? (
                  <div>
                    <dt>Telah dibayar</dt>
                    <dd>{formatSen(invoice.paidSen)}</dd>
                  </div>
                ) : null}
                {formatDate(invoice.dueDate) ? (
                  <div>
                    <dt>Tarikh akhir</dt>
                    <dd>{formatDate(invoice.dueDate)}</dd>
                  </div>
                ) : null}
              </dl>

              <div className="pay-amount">
                <span>{paid ? 'Jumlah dibayar' : 'Baki perlu dibayar'}</span>
                <strong>
                  {formatSen(paid ? invoice.paidSen : invoice.outstandingSen)}
                </strong>
              </div>

              {paid ? (
                <div className="pay-success">
                  <CheckCircle2 className="icon" aria-hidden="true" />
                  <div>
                    <strong>Terima kasih. Pembayaran telah diterima.</strong>
                    <p>
                      {invoice.receiptNumber
                        ? `Resit ${invoice.receiptNumber} telah dijana.`
                        : 'Resit akan dijana oleh pihak CQMS.'}
                    </p>
                  </div>
                </div>
              ) : invoice.status === 'void' ? (
                <p className="pay-help">
                  Invois ini telah dibatalkan. Tiada pembayaran diperlukan.
                </p>
              ) : waitingForConfirmation ? (
                <>
                  <div className="pay-waiting">
                    <Loader2 className="icon spin" aria-hidden="true" />
                    <div>
                      <strong>Pembayaran sedang disahkan</strong>
                      <p>
                        Kami sedang menunggu pengesahan daripada bank. Halaman
                        ini akan dikemas kini secara automatik.
                      </p>
                    </div>
                  </div>
                  <div className="payment-link-actions pay-waiting-actions">
                    <button
                      className="btn btn-secondary btn-sm"
                      type="button"
                      disabled={starting || !invoice.canPay}
                      onClick={() => void pay(true)}
                    >
                      {starting ? (
                        <Loader2 className="icon spin" aria-hidden="true" />
                      ) : (
                        <RefreshCw className="icon" aria-hidden="true" />
                      )}
                      {starting
                        ? 'Menyediakan…'
                        : 'Cuba bayar semula dengan FPX'}
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      type="button"
                      onClick={() => void load(true)}
                    >
                      Semak status
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <button
                    className="btn btn-primary pay-button"
                    type="button"
                    disabled={starting || !invoice.canPay}
                    onClick={() => void pay()}
                  >
                    {starting ? (
                      <Loader2 className="icon spin" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="icon" aria-hidden="true" />
                    )}
                    {starting
                      ? 'Menyediakan pembayaran…'
                      : `Bayar ${formatSen(invoice.outstandingSen)} dengan FPX`}
                    {!starting ? (
                      <ArrowRight className="icon icon-sm" aria-hidden="true" />
                    ) : null}
                  </button>
                  <p className="pay-help">
                    Anda akan dihalakan ke halaman pembayaran BayarCash untuk
                    memilih bank FPX. Resit dijana automatik selepas pembayaran
                    berjaya.
                  </p>
                </>
              )}

              {invoice.payment?.status === 'pending' &&
              !paid &&
              !waitingForConfirmation ? (
                <p className="pay-note">
                  Pembayaran sebelum ini masih menunggu pengesahan. Tekan butang
                  di atas untuk menyambung semula.
                </p>
              ) : null}

              {error ? <p className="form-error">{error}</p> : null}
            </section>

            {paid && receiptToken ? (
              <section className="pay-card public-receipt-card public-pay-receipt-card">
                {receipt ? (
                  <>
                    <div className="public-receipt-actions">
                      <div>
                        <strong>Resit {receipt.receiptNumber}</strong>
                        <p>Satu halaman A4 · sedia untuk dimuat turun</p>
                      </div>
                      <button
                        className="btn btn-primary btn-sm"
                        type="button"
                        disabled={downloadingReceipt}
                        onClick={() => void downloadReceipt()}
                      >
                        {downloadingReceipt ? (
                          <Loader2 className="icon spin" aria-hidden="true" />
                        ) : (
                          <Download className="icon" aria-hidden="true" />
                        )}
                        {downloadingReceipt
                          ? 'Generating PDF…'
                          : 'Download PDF'}
                      </button>
                    </div>
                    <div className="payment-receipt">
                      <ReceiptDocument
                        innerRef={receiptRef}
                        data={{
                          receiptNumber: receipt.receiptNumber,
                          date: receipt.paidAt ?? receipt.issuedAt,
                          status: receipt.status,
                          studentName: receipt.studentName,
                          studentPhone: receipt.studentPhone,
                          reference: receiptReferenceFor(receiptPackageLabel),
                          method: receipt.method,
                          periodMonth: receipt.periodMonth,
                          invoiceNumber: receipt.invoiceNumber,
                          description: receiptDescriptionFor(
                            receiptPackageLabel,
                            receipt.periodMonth,
                            receipt.studentName,
                            receipt.amountSen,
                          ),
                          amountSen: receipt.amountSen,
                          outstandingSen: receipt.outstandingSen,
                        }}
                      />
                    </div>
                  </>
                ) : (
                  <div className="pay-state" style={{ padding: '32px 20px' }}>
                    {receiptLoading ? (
                      <>
                        <Loader2
                          className="icon spin"
                          aria-hidden="true"
                        />
                        <p>Memuatkan resit…</p>
                      </>
                    ) : (
                      <p>Resit akan tersedia sebentar lagi.</p>
                    )}
                  </div>
                )}
              </section>
            ) : null}

            <p className="pay-foot">
              Bayaran diproses oleh BayarCash (FPX). Jika anda menghadapi
              masalah, hubungi pentadbir CQMS.
            </p>
          </>
        ) : null}
      </main>
    </div>
  )
}
