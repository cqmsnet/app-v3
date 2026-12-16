import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AlertTriangle, Download, Loader2 } from 'lucide-react'
import {
  ReceiptDocument,
  receiptDescriptionFor,
  receiptReferenceFor,
} from '../components/ReceiptDocument'
import { downloadElementAsPdf } from '../lib/pdf'
import { getPublicReceipt, type PublicReceipt } from '../lib/publicPayments'

export function PublicReceiptPage() {
  const { token = '' } = useParams<{ token: string }>()
  const [receipt, setReceipt] = useState<PublicReceipt | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [downloading, setDownloading] = useState(false)
  const receiptRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    getPublicReceipt(token)
      .then((data) => {
        if (cancelled) return
        setReceipt(data)
        setError(null)
      })
      .catch((requestError) => {
        if (cancelled) return
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'Resit tidak dapat dimuatkan.',
        )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [token])

  const downloadPdf = async () => {
    if (!receipt || !receiptRef.current) return
    setDownloading(true)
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
      setDownloading(false)
    }
  }

  const packageLabel = receipt
    ? (receipt.packageName ?? receipt.packageCode)
    : ''

  return (
    <div className="pay-page">
      <main className="pay-shell public-receipt-shell">
        <header className="pay-brand">
          <img src="/cqms-icon.png" alt="CQMS" />
          <div>
            <strong>Celik Quran Sdn Bhd</strong>
            <span>Resit rasmi pembayaran</span>
          </div>
        </header>

        {loading ? (
          <section className="pay-card pay-state">
            <Loader2 className="icon spin" aria-hidden="true" />
            <p>Memuatkan resit…</p>
          </section>
        ) : !receipt ? (
          <section className="pay-card pay-state">
            <AlertTriangle className="icon" aria-hidden="true" />
            <h1>Pautan tidak sah</h1>
            <p>{error ?? 'Resit tidak ditemui.'}</p>
            <p className="pay-help">
              Sila minta pautan resit baharu daripada pihak pentadbir CQMS.
            </p>
          </section>
        ) : (
          <section className="pay-card public-receipt-card">
            <div className="public-receipt-actions">
              <div>
                <strong>{receipt.receiptNumber}</strong>
                <p>
                  {receipt.studentName} · {receipt.periodMonth}
                </p>
              </div>
              <button
                className="btn btn-primary btn-sm"
                type="button"
                disabled={downloading}
                onClick={() => void downloadPdf()}
              >
                {downloading ? (
                  <Loader2 className="icon spin" aria-hidden="true" />
                ) : (
                  <Download className="icon" aria-hidden="true" />
                )}
                {downloading ? 'Generating PDF…' : 'Download PDF'}
              </button>
            </div>

            {receipt.voidedAt ? (
              <p className="pay-note" style={{ marginBottom: '12px' }}>
                Resit ini telah dibatalkan oleh pihak CQMS.
              </p>
            ) : null}
            {error ? <p className="form-error">{error}</p> : null}

            <div className="payment-receipt">
              <ReceiptDocument
                innerRef={receiptRef}
                data={{
                  receiptNumber: receipt.receiptNumber,
                  date: receipt.paidAt ?? receipt.issuedAt,
                  status: receipt.status,
                  studentName: receipt.studentName,
                  studentPhone: receipt.studentPhone,
                  reference: receiptReferenceFor(packageLabel),
                  method: receipt.method,
                  periodMonth: receipt.periodMonth,
                  invoiceNumber: receipt.invoiceNumber,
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
        )}

        <p className="pay-foot">
          Dokumen ini dijana oleh CQMS · Celik Quran Sdn Bhd.
        </p>
      </main>
    </div>
  )
}
