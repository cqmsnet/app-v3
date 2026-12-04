import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, RefreshCw, Scale } from 'lucide-react'
import {
  getCreditReconciliation,
  type CreditReconciliation,
} from '../lib/credits'

function currentMonth() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .slice(0, 7)
}

export function CreditReconciliationPage() {
  const [searchParams] = useSearchParams()
  const [periodMonth, setPeriodMonth] = useState(
    searchParams.get('periodMonth') ?? currentMonth(),
  )
  const [data, setData] = useState<CreditReconciliation | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await getCreditReconciliation(periodMonth))
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Rekonsiliasi tidak dapat dimuatkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodMonth])

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Finance</span>
          <h2>Credit reconciliation</h2>
          <p>Bandingkan ledger kredit dengan rekod pelajaran.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/credits">
            <ArrowLeft className="icon" aria-hidden="true" />
            Back to credits
          </Link>
          <button
            className="btn btn-secondary"
            type="button"
            disabled={loading}
            onClick={() => void load()}
          >
            <RefreshCw className="icon" aria-hidden="true" />
            Refresh
          </button>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Reconciliation period</h3>
            <p className="card-subtitle">
              Pilih bulan untuk membandingkan entri kredit.
            </p>
          </div>
          <span className="badge badge-info">
            <Scale className="icon" aria-hidden="true" />
            Ledger check
          </span>
        </div>
        <div className="filter-bar">
          <div className="filter-field">
            <label htmlFor="reconciliation-month">Month</label>
            <input
              className="input"
              id="reconciliation-month"
              type="month"
              value={periodMonth}
              onChange={(event) => setPeriodMonth(event.target.value)}
            />
          </div>
        </div>
      </section>

      {loading && !data ? (
        <section className="card card-pad">
          <p className="muted">Memuatkan rekonsiliasi…</p>
        </section>
      ) : null}

      {data ? (
        <>
          <section className="report-summary" aria-label="Reconciliation summary">
            <div className="report-summary-item">
              <span>Balance</span>
              <strong>{data.balance}</strong>
            </div>
            <div className="report-summary-item">
              <span>Monthly grant</span>
              <strong>{data.monthlyGrant}</strong>
            </div>
            <div className="report-summary-item">
              <span>Lesson credit</span>
              <strong>{data.lessonCredit}</strong>
            </div>
            <div className="report-summary-item">
              <span>Difference</span>
              <strong
                style={{
                  color:
                    data.difference === 0 ? 'var(--primary)' : 'var(--danger)',
                }}
              >
                {data.difference}
              </strong>
            </div>
          </section>

          <section className="grid-12">
            <article className="card table-card span-7">
              <div className="card-header">
                <div>
                  <h3 className="card-title">By reason</h3>
                  <p className="card-subtitle">
                    Entri kredit untuk {data.periodMonth}
                  </p>
                </div>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Reason</th>
                      <th>Entries</th>
                      <th>Delta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.byReason.map((row) => (
                      <tr key={row.reason}>
                        <td>{row.reason}</td>
                        <td className="num">{row.count}</td>
                        <td className="num">
                          {row.delta > 0 ? `+${row.delta}` : row.delta}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="card card-pad span-5">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Lesson check</h3>
                  <p className="card-subtitle">
                    Kredit pelajaran dijangka berbanding ledger
                  </p>
                </div>
              </div>
              <div className="summary-list">
                <div className="summary-row">
                  <span>Expected from lessons</span>
                  <strong>{data.lessonCreditExpected}</strong>
                </div>
                <div className="summary-row">
                  <span>Lesson ledger</span>
                  <strong>{data.lessonCreditLedger}</strong>
                </div>
                <div className="summary-row">
                  <span>Difference</span>
                  <strong>{data.difference}</strong>
                </div>
                <div className="summary-row">
                  <span>Carry forward</span>
                  <strong>{data.carryForward}</strong>
                </div>
                <div className="summary-row">
                  <span>Manual adjustment</span>
                  <strong>{data.manualAdjustment}</strong>
                </div>
                <div className="summary-row">
                  <span>Burn</span>
                  <strong>{data.burn}</strong>
                </div>
                <div className="summary-row">
                  <span>Reversal</span>
                  <strong>{data.reversal}</strong>
                </div>
              </div>
            </article>
          </section>
        </>
      ) : null}
    </>
  )
}
