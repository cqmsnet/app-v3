import { useEffect, useState } from 'react'
import { Wallet } from 'lucide-react'
import { formatSen } from '../lib/payments'
import { getMyPayouts, type MyPayoutsResponse } from '../lib/payouts'

const statusBadge: Record<string, string> = {
  submitted: 'badge-warning',
  approved: 'badge-info',
  paid: 'badge-success',
  void: 'badge-neutral',
}

export function MyPayoutsPage() {
  const [data, setData] = useState<MyPayoutsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    getMyPayouts()
      .then((result) => {
        if (active) setData(result)
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Payout anda tidak dapat dimuatkan.',
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  if (loading) {
    return (
      <section className="card card-pad">
        <p className="muted">Memuatkan payout…</p>
      </section>
    )
  }

  if (error || !data) {
    return (
      <section className="card card-pad">
        <p className="form-error">{error ?? 'Profil guru tidak ditemui.'}</p>
      </section>
    )
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">My work</span>
          <h2>My payouts</h2>
          <p>
            {data.teacher.code} · Rekod payout yang telah dihantar atau dibayar.
          </p>
        </div>
        <div className="hero-actions">
          <span className="badge badge-info">
            <Wallet className="icon" aria-hidden="true" />
            {data.items.length} rekod
          </span>
        </div>
      </section>

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Payout history</h3>
            <p className="card-subtitle">Payout manual oleh pihak pentadbir.</p>
          </div>
        </div>

        {data.items.length === 0 ? (
          <div className="table-empty">
            <p>Tiada payout direkodkan untuk anda.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Paid at</th>
                  <th>Reference</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.uuid}>
                    <td>{row.periodMonth}</td>
                    <td className="num">{formatSen(row.amountSen)}</td>
                    <td>
                      <span
                        className={`badge ${
                          statusBadge[row.status] ?? 'badge-neutral'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="num">
                      {row.paidAt
                        ? new Date(row.paidAt).toLocaleDateString('ms-MY')
                        : '—'}
                    </td>
                    <td>{row.paymentReference ?? '—'}</td>
                    <td>{row.remarks ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
