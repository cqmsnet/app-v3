import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Ban,
  Check,
  FileText,
  Loader2,
  Send,
  Upload,
  Wallet,
} from 'lucide-react'
import { fileUrl, uploadFile } from '../lib/files'
import { formatSen } from '../lib/payments'
import {
  addPayoutProof,
  approvePayout,
  getPayout,
  markPayoutPaid,
  submitPayout,
  voidPayout,
  type PayoutDetail,
} from '../lib/payouts'

const statusBadge: Record<string, string> = {
  draft: 'badge-neutral',
  submitted: 'badge-warning',
  approved: 'badge-info',
  paid: 'badge-success',
  void: 'badge-neutral',
}

export function PayoutDetailPage() {
  const { uuid } = useParams<{ uuid: string }>()
  const [payout, setPayout] = useState<PayoutDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [acting, setActing] = useState(false)
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10))
  const [paymentReference, setPaymentReference] = useState('')
  const [voidReason, setVoidReason] = useState('')
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const load = async () => {
    if (!uuid) return
    setLoading(true)
    setError(null)
    try {
      setPayout(await getPayout(uuid))
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Payout tidak dapat dimuatkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uuid])

  const run = async (action: () => Promise<unknown>, success: string) => {
    setActing(true)
    setError(null)
    setMessage(null)
    try {
      await action()
      setMessage(success)
      await load()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Tindakan payout gagal.',
      )
    } finally {
      setActing(false)
    }
  }

  const uploadProof = async () => {
    if (!payout || !proofFile) return
    setActing(true)
    setError(null)
    setMessage(null)
    try {
      const uploaded = await uploadFile(proofFile, 'payout_proof')
      await addPayoutProof(payout.uuid, uploaded.fileUuid)
      setProofFile(null)
      setMessage('Bukti payout dilampirkan.')
      await load()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Bukti tidak dapat dimuat naik.',
      )
    } finally {
      setActing(false)
    }
  }

  if (loading) {
    return (
      <section className="card card-pad">
        <p className="muted">Memuatkan payout…</p>
      </section>
    )
  }

  if (error || !payout) {
    return (
      <section className="card card-pad">
        <p className="form-error">{error ?? 'Payout tidak ditemui.'}</p>
        <Link className="btn btn-secondary" to="/payouts">
          <ArrowLeft className="icon" aria-hidden="true" />
          Back to payouts
        </Link>
      </section>
    )
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Finance</span>
          <h2>{payout.teacherName}</h2>
          <p>
            {payout.periodMonth} · {formatSen(payout.amountSen)} ·{' '}
            {payout.teacherCode}
          </p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/payouts">
            <ArrowLeft className="icon" aria-hidden="true" />
            Back to payouts
          </Link>
          {payout.status === 'draft' ? (
            <Link
              className="btn btn-secondary"
              to={`/payouts/${payout.uuid}/edit`}
            >
              Edit payout
            </Link>
          ) : null}
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}
      {message ? (
        <p className="helper" style={{ marginBottom: '12px' }}>
          {message}
        </p>
      ) : null}

      <section className="report-summary" aria-label="Payout summary">
        <div className="report-summary-item">
          <span>Amount</span>
          <strong>{formatSen(payout.amountSen)}</strong>
        </div>
        <div className="report-summary-item">
          <span>Status</span>
          <strong>{payout.status}</strong>
        </div>
        <div className="report-summary-item">
          <span>Proofs</span>
          <strong>{payout.proofs.length}</strong>
        </div>
        <div className="report-summary-item">
          <span>Items</span>
          <strong>{payout.items.length}</strong>
        </div>
      </section>

      <section className="grid-12">
        <article className="card card-pad span-7">
          <div className="card-header">
            <div>
              <h3 className="card-title">Payout details</h3>
              <p className="card-subtitle">Rekod bayaran manual</p>
            </div>
            <span
              className={`badge ${statusBadge[payout.status] ?? 'badge-neutral'}`}
            >
              {payout.status}
            </span>
          </div>
          <div className="info-grid">
            <div className="info-item">
              <span>Teacher</span>
              <strong>
                {payout.teacherCode} · {payout.teacherName}
              </strong>
            </div>
            <div className="info-item">
              <span>Month</span>
              <strong>{payout.periodMonth}</strong>
            </div>
            <div className="info-item">
              <span>Created</span>
              <strong>
                {new Date(payout.createdAt).toLocaleString('ms-MY')}
              </strong>
            </div>
            <div className="info-item">
              <span>Approved</span>
              <strong>
                {payout.approvedAt
                  ? new Date(payout.approvedAt).toLocaleString('ms-MY')
                  : '—'}
              </strong>
            </div>
            <div className="info-item">
              <span>Paid</span>
              <strong>
                {payout.paidAt
                  ? new Date(payout.paidAt).toLocaleString('ms-MY')
                  : '—'}
              </strong>
            </div>
            <div className="info-item">
              <span>Reference</span>
              <strong>{payout.paymentReference ?? '—'}</strong>
            </div>
            <div className="info-item info-item-wide">
              <span>Remarks</span>
              <strong>{payout.remarks ?? '—'}</strong>
            </div>
            {payout.voidedAt ? (
              <div className="info-item info-item-wide">
                <span>Void reason</span>
                <strong>{payout.voidReason ?? '—'}</strong>
              </div>
            ) : null}
          </div>

          {payout.items.length > 0 ? (
            <div className="table-wrap" style={{ marginTop: '16px' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Note</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {payout.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.label}</td>
                      <td>{item.note ?? '—'}</td>
                      <td className="num">{formatSen(item.amountSen)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </article>

        <aside className="span-5">
          <div className="form-stack">
            <article className="card card-pad">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Workflow</h3>
                  <p className="card-subtitle">Kelulusan dan bayaran berasingan.</p>
                </div>
                <Wallet className="icon" aria-hidden="true" />
              </div>

              {payout.status === 'draft' ? (
                <button
                  className="btn btn-primary"
                  type="button"
                  disabled={acting}
                  onClick={() =>
                    void run(
                      () => submitPayout(payout.uuid),
                      'Payout dihantar untuk kelulusan.',
                    )
                  }
                >
                  <Send className="icon" aria-hidden="true" />
                  Submit for approval
                </button>
              ) : null}

              {payout.status === 'submitted' ? (
                <button
                  className="btn btn-primary"
                  type="button"
                  disabled={acting}
                  onClick={() =>
                    void run(
                      () => approvePayout(payout.uuid),
                      'Payout diluluskan.',
                    )
                  }
                >
                  <Check className="icon" aria-hidden="true" />
                  Approve payout
                </button>
              ) : null}

              {payout.status === 'approved' ? (
                <div className="form-stack">
                  <div className="field">
                    <label htmlFor="payout-paid-at">Paid at</label>
                    <input
                      className="input"
                      id="payout-paid-at"
                      type="date"
                      value={paidAt}
                      onChange={(event) => setPaidAt(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="payout-reference">Payment reference</label>
                    <input
                      className="input"
                      id="payout-reference"
                      value={paymentReference}
                      onChange={(event) =>
                        setPaymentReference(event.target.value)
                      }
                    />
                  </div>
                  <button
                    className="btn btn-primary"
                    type="button"
                    disabled={acting}
                    onClick={() =>
                      void run(
                        () =>
                          markPayoutPaid(payout.uuid, {
                            paidAt,
                            paymentReference,
                          }),
                        'Payout ditanda dibayar.',
                      )
                    }
                  >
                    <Check className="icon" aria-hidden="true" />
                    Mark paid
                  </button>
                </div>
              ) : null}

              {payout.status === 'paid' ? (
                <p className="muted">Payout ini sudah dibayar.</p>
              ) : null}
              {payout.status === 'void' ? (
                <p className="muted">Payout ini dibatalkan.</p>
              ) : null}

              {payout.status !== 'paid' && payout.status !== 'void' ? (
                <div className="field" style={{ marginTop: '14px' }}>
                  <label htmlFor="payout-void-reason">Void reason</label>
                  <input
                    className="input"
                    id="payout-void-reason"
                    value={voidReason}
                    onChange={(event) => setVoidReason(event.target.value)}
                  />
                  <button
                    className="btn btn-secondary btn-sm"
                    type="button"
                    disabled={acting || !voidReason.trim()}
                    onClick={() =>
                      void run(
                        () => voidPayout(payout.uuid, voidReason),
                        'Payout dibatalkan.',
                      )
                    }
                    style={{ marginTop: '8px' }}
                  >
                    <Ban className="icon" aria-hidden="true" />
                    Void payout
                  </button>
                </div>
              ) : null}
            </article>

            <article className="card card-pad">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Proof of payment</h3>
                  <p className="card-subtitle">Bukti bank atau resit.</p>
                </div>
                <Upload className="icon" aria-hidden="true" />
              </div>
              {payout.status === 'void' ? (
                <p className="muted">Payout dibatalkan.</p>
              ) : (
                <>
                  <div className="field">
                    <label htmlFor="payout-proof">Proof file</label>
                    <input
                      className="input"
                      id="payout-proof"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={(event) =>
                        setProofFile(event.target.files?.[0] ?? null)
                      }
                    />
                  </div>
                  <button
                    className="btn btn-secondary"
                    type="button"
                    disabled={acting || !proofFile}
                    onClick={() => void uploadProof()}
                    style={{ marginTop: '10px' }}
                  >
                    {acting ? (
                      <Loader2 className="icon" aria-hidden="true" />
                    ) : (
                      <Upload className="icon" aria-hidden="true" />
                    )}
                    Upload proof
                  </button>
                </>
              )}

              {payout.proofs.length > 0 ? (
                <div className="summary-list" style={{ marginTop: '14px' }}>
                  {payout.proofs.map((proof) => (
                    <div className="summary-row" key={proof.id}>
                      <span>
                        <FileText className="icon" aria-hidden="true" />{' '}
                        {new Date(proof.createdAt).toLocaleDateString('ms-MY')}
                      </span>
                      <strong>
                        <a
                          href={fileUrl(proof.fileUuid)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          View
                        </a>
                      </strong>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted" style={{ marginTop: '12px' }}>
                  Tiada bukti dilampirkan.
                </p>
              )}
            </article>
          </div>
        </aside>
      </section>
    </>
  )
}
