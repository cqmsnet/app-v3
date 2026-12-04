import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Coins,
  Flame,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  Wand2,
} from 'lucide-react'
import {
  burnCredit,
  createAdjustment,
  getCreditAccount,
  listCreditLedger,
  reverseCredit,
  runCarryForward,
  runMonthlyGrant,
  type CreditAccount,
  type CreditLedgerResponse,
} from '../lib/credits'
import {
  listStudents,
  type StudentListItem,
} from '../lib/students'

function currentMonth() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .slice(0, 7)
}

export function CreditsPage() {
  const [searchParams] = useSearchParams()
  const studentUuid = searchParams.get('studentUuid') ?? ''
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<StudentListItem[]>([])
  const [searching, setSearching] = useState(false)
  const [account, setAccount] = useState<CreditAccount | null>(null)
  const [ledger, setLedger] = useState<CreditLedgerResponse | null>(null)
  const [month, setMonth] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(Boolean(studentUuid))
  const [error, setError] = useState<string | null>(null)
  const [actionMessage, setActionMessage] = useState<string | null>(null)
  const [acting, setActing] = useState(false)

  const [adjustDelta, setAdjustDelta] = useState('')
  const [adjustMonth, setAdjustMonth] = useState(currentMonth())
  const [adjustNote, setAdjustNote] = useState('')
  const [burnAmount, setBurnAmount] = useState('')
  const [burnMonth, setBurnMonth] = useState(currentMonth())
  const [burnNote, setBurnNote] = useState('')
  const [grantMonth, setGrantMonth] = useState(currentMonth())
  const [carryFrom, setCarryFrom] = useState(currentMonth())
  const [carryTo, setCarryTo] = useState('')

  useEffect(() => {
    if (studentUuid || query.trim().length < 2) {
      setResults([])
      return
    }

    let active = true
    setSearching(true)
    listStudents({ q: query.trim(), perPage: 20 })
      .then((result) => {
        if (active) setResults(result.items)
      })
      .catch(() => {
        if (active) setResults([])
      })
      .finally(() => {
        if (active) setSearching(false)
      })

    return () => {
      active = false
    }
  }, [query, studentUuid])

  const load = async () => {
    if (!studentUuid) return
    setLoading(true)
    setError(null)
    try {
      const [accountData, ledgerData] = await Promise.all([
        getCreditAccount(studentUuid),
        listCreditLedger({
          studentUuid,
          month,
          page,
          perPage: 30,
        }),
      ])
      setAccount(accountData)
      setLedger(ledgerData)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Akaun kredit tidak dapat dimuatkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentUuid, month, page])

  const refresh = async (message: string) => {
    setActionMessage(message)
    await load()
  }

  const submitAdjustment = async () => {
    if (!studentUuid) return
    const delta = Number(adjustDelta)
    if (!Number.isFinite(delta) || delta === 0 || !adjustNote.trim()) {
      setError('Jumlah dan sebab pelarasan diperlukan.')
      return
    }
    setActing(true)
    setError(null)
    try {
      await createAdjustment({
        studentUuid,
        delta,
        periodMonth: adjustMonth,
        note: adjustNote,
      })
      setAdjustDelta('')
      setAdjustNote('')
      await refresh('Pelarasan kredit disimpan.')
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Pelarasan tidak dapat disimpan.',
      )
    } finally {
      setActing(false)
    }
  }

  const submitBurn = async () => {
    if (!studentUuid) return
    const amount = Number(burnAmount)
    if (!Number.isFinite(amount) || amount <= 0 || !burnNote.trim()) {
      setError('Jumlah dan sebab burn diperlukan.')
      return
    }
    setActing(true)
    setError(null)
    try {
      await burnCredit({
        studentUuid,
        amount,
        periodMonth: burnMonth,
        note: burnNote,
      })
      setBurnAmount('')
      setBurnNote('')
      await refresh('Kredit dibakar.')
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Burn tidak dapat disimpan.',
      )
    } finally {
      setActing(false)
    }
  }

  const submitGrant = async () => {
    setActing(true)
    setError(null)
    try {
      const result = await runMonthlyGrant({ periodMonth: grantMonth })
      await refresh(
        `Geran ${grantMonth}: ${result.granted} diberi, ${result.skippedExisting} sudah wujud.`,
      )
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Geran bulanan tidak dapat dijalankan.',
      )
    } finally {
      setActing(false)
    }
  }

  const submitCarry = async () => {
    setActing(true)
    setError(null)
    try {
      const result = await runCarryForward({
        fromMonth: carryFrom,
        toMonth: carryTo,
      })
      await refresh(
        `Carry-forward ${carryFrom} → ${carryTo}: ${result.carried} pelajar.`,
      )
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Carry-forward tidak dapat dijalankan.',
      )
    } finally {
      setActing(false)
    }
  }

  const reverse = async (entryId: number) => {
    const note = window.prompt('Sebab pembalikan entri ini:')
    if (!note) return
    setActing(true)
    setError(null)
    try {
      await reverseCredit({ entryId, note })
      await refresh('Entri kredit dibalikkan.')
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Entri tidak dapat dibalikkan.',
      )
    } finally {
      setActing(false)
    }
  }

  if (!studentUuid) {
    return (
      <>
        <section className="hero-row">
          <div>
            <span className="eyebrow">Finance</span>
            <h2>Credits</h2>
            <p>Cari pelajar untuk melihat baki, ledger dan pelarasan kredit.</p>
          </div>
          <div className="hero-actions">
            <Link className="btn btn-secondary" to="/packages">
              <Coins className="icon" aria-hidden="true" />
              Packages
            </Link>
          </div>
        </section>

        <section className="card table-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Find student</h3>
              <p className="card-subtitle">
                Taip nama, e-mel atau telefon pelajar.
              </p>
            </div>
          </div>
          <div className="filter-bar">
            <div className="filter-field search-field">
              <label htmlFor="credit-student-search">Search</label>
              <Search className="icon" aria-hidden="true" />
              <input
                className="input"
                id="credit-student-search"
                type="search"
                placeholder="Student name, email or phone…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          </div>
          {searching ? (
            <div className="table-empty">
              <p>Mencari pelajar…</p>
            </div>
          ) : results.length === 0 ? (
            <div className="table-empty">
              <p>Taip sekurang-kurangnya dua aksara untuk mencari.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Status</th>
                    <th>Mode</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((row) => (
                    <tr key={row.uuid}>
                      <td>{row.name}</td>
                      <td>{row.status}</td>
                      <td>{row.mode.toUpperCase()}</td>
                      <td>
                        <Link
                          className="row-action"
                          to={`/credits?studentUuid=${row.uuid}`}
                        >
                          Open credit
                        </Link>
                      </td>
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

  if (loading && !account) {
    return (
      <section className="card card-pad">
        <p className="muted">Memuatkan akaun kredit…</p>
      </section>
    )
  }

  if (error && !account) {
    return (
      <section className="card card-pad">
        <p className="form-error">{error}</p>
        <Link className="btn btn-secondary" to="/credits">
          <ArrowLeft className="icon" aria-hidden="true" />
          Back to search
        </Link>
      </section>
    )
  }

  if (!account) return null

  const reasonMap = new Map(account.byReason.map((row) => [row.reason, row]))
  const granted = reasonMap.get('monthly_grant')?.delta ?? 0
  const used = Math.abs(reasonMap.get('lesson_attended')?.delta ?? 0)
  const burned = Math.abs(reasonMap.get('burn')?.delta ?? 0)

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Finance</span>
          <h2>{account.student.name}</h2>
          <p>
            {account.student.mode.toUpperCase()} · {account.student.status} ·
            Baki {account.balance} kredit
          </p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/credits">
            <ArrowLeft className="icon" aria-hidden="true" />
            Search student
          </Link>
          <Link
            className="btn btn-secondary"
            to={`/credits/reconciliation?periodMonth=${currentMonth()}`}
          >
            <Scale className="icon" aria-hidden="true" />
            Reconciliation
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}
      {actionMessage ? (
        <p className="helper" style={{ marginBottom: '12px' }}>
          {actionMessage}
        </p>
      ) : null}

      <section className="report-summary" aria-label="Credit summary">
        <div className="report-summary-item">
          <span>Balance</span>
          <strong>{account.balance}</strong>
        </div>
        <div className="report-summary-item">
          <span>Granted</span>
          <strong>{granted}</strong>
        </div>
        <div className="report-summary-item">
          <span>Used</span>
          <strong>{used}</strong>
        </div>
        <div className="report-summary-item">
          <span>Burned</span>
          <strong>{burned}</strong>
        </div>
      </section>

      <section className="grid-12">
        <article className="card table-card span-8">
          <div className="card-header">
            <div>
              <h3 className="card-title">Credit ledger</h3>
              <p className="card-subtitle">
                {ledger?.pagination.total ?? 0} entri · baki dikira daripada
                ledger
              </p>
            </div>
            <button
              className="btn btn-secondary btn-sm"
              type="button"
              onClick={() => void load()}
            >
              <RefreshCw className="icon" aria-hidden="true" />
              Refresh
            </button>
          </div>

          <div className="filter-bar">
            <div className="filter-field">
              <label htmlFor="credit-month">Month</label>
              <input
                className="input"
                id="credit-month"
                type="month"
                value={month}
                onChange={(event) => {
                  setMonth(event.target.value)
                  setPage(1)
                }}
              />
            </div>
            <button
              className="btn btn-secondary btn-sm"
              type="button"
              onClick={() => {
                setMonth('')
                setPage(1)
              }}
            >
              All months
            </button>
          </div>

          {ledger && ledger.items.length > 0 ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Month</th>
                    <th>Reason</th>
                    <th>Note</th>
                    <th>Delta</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.items.map((row) => (
                    <tr key={row.id}>
                      <td className="num">
                        {new Date(row.createdAt).toLocaleDateString('ms-MY')}
                      </td>
                      <td>{row.periodMonth}</td>
                      <td>{row.reason}</td>
                      <td>{row.note ?? '—'}</td>
                      <td className="num">
                        {row.delta > 0 ? `+${row.delta}` : row.delta}
                      </td>
                      <td>
                        {row.reason !== 'reversal' ? (
                          <button
                            className="row-action"
                            type="button"
                            disabled={acting}
                            onClick={() => void reverse(row.id)}
                          >
                            <RotateCcw className="icon" aria-hidden="true" />
                            Reverse
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="table-empty">
              <p>Tiada entri ledger untuk penapis ini.</p>
            </div>
          )}

          {ledger && ledger.pagination.totalPages > 1 ? (
            <div className="pagination">
              <p>
                Halaman {page} daripada {ledger.pagination.totalPages}
              </p>
              <div className="page-buttons">
                <button
                  className="page-btn"
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  ←
                </button>
                <button
                  className="page-btn"
                  type="button"
                  disabled={page >= ledger.pagination.totalPages}
                  onClick={() =>
                    setPage((current) =>
                      Math.min(ledger.pagination.totalPages, current + 1),
                    )
                  }
                >
                  →
                </button>
              </div>
            </div>
          ) : null}
        </article>

        <aside className="span-4">
          <div className="form-stack">
            <section className="card card-pad form-card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Manual adjustment</h3>
                  <p className="card-subtitle">Tambah atau tolak kredit.</p>
                </div>
                <Wand2 className="icon" aria-hidden="true" />
              </div>
              <div className="field">
                <label htmlFor="adjust-delta">Delta</label>
                <input
                  className="input"
                  id="adjust-delta"
                  type="number"
                  step="1"
                  value={adjustDelta}
                  onChange={(event) => setAdjustDelta(event.target.value)}
                  placeholder="Contoh: 2 atau -1"
                />
              </div>
              <div className="field" style={{ marginTop: '10px' }}>
                <label htmlFor="adjust-month">Month</label>
                <input
                  className="input"
                  id="adjust-month"
                  type="month"
                  value={adjustMonth}
                  onChange={(event) => setAdjustMonth(event.target.value)}
                />
              </div>
              <div className="field" style={{ marginTop: '10px' }}>
                <label htmlFor="adjust-note">Reason</label>
                <textarea
                  className="textarea"
                  id="adjust-note"
                  value={adjustNote}
                  onChange={(event) => setAdjustNote(event.target.value)}
                />
              </div>
              <button
                className="btn btn-primary"
                type="button"
                disabled={acting}
                onClick={() => void submitAdjustment()}
              >
                Save adjustment
              </button>
            </section>

            <section className="card card-pad form-card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Burn credit</h3>
                  <p className="card-subtitle">Kredit tidak boleh digunakan.</p>
                </div>
                <Flame className="icon" aria-hidden="true" />
              </div>
              <div className="field">
                <label htmlFor="burn-amount">Amount</label>
                <input
                  className="input"
                  id="burn-amount"
                  type="number"
                  min="1"
                  step="1"
                  value={burnAmount}
                  onChange={(event) => setBurnAmount(event.target.value)}
                />
              </div>
              <div className="field" style={{ marginTop: '10px' }}>
                <label htmlFor="burn-month">Month</label>
                <input
                  className="input"
                  id="burn-month"
                  type="month"
                  value={burnMonth}
                  onChange={(event) => setBurnMonth(event.target.value)}
                />
              </div>
              <div className="field" style={{ marginTop: '10px' }}>
                <label htmlFor="burn-note">Reason</label>
                <textarea
                  className="textarea"
                  id="burn-note"
                  value={burnNote}
                  onChange={(event) => setBurnNote(event.target.value)}
                />
              </div>
              <button
                className="btn btn-secondary"
                type="button"
                disabled={acting}
                onClick={() => void submitBurn()}
              >
                Burn credit
              </button>
            </section>
          </div>
        </aside>
      </section>

      <section className="grid-12">
        <article className="card card-pad span-6">
          <div className="card-header">
            <div>
              <h3 className="card-title">Monthly grant</h3>
              <p className="card-subtitle">
                Jalankan geran untuk semua pelajar aktif.
              </p>
            </div>
            <Coins className="icon" aria-hidden="true" />
          </div>
          <div className="field">
            <label htmlFor="grant-month">Month</label>
            <input
              className="input"
              id="grant-month"
              type="month"
              value={grantMonth}
              onChange={(event) => setGrantMonth(event.target.value)}
            />
          </div>
          <button
            className="btn btn-primary"
            type="button"
            disabled={acting}
            onClick={() => void submitGrant()}
            style={{ marginTop: '12px' }}
          >
            Run monthly grant
          </button>
        </article>

        <article className="card card-pad span-6">
          <div className="card-header">
            <div>
              <h3 className="card-title">Carry forward</h3>
              <p className="card-subtitle">
                Pindahkan baki ke bulan berikutnya.
              </p>
            </div>
            <RefreshCw className="icon" aria-hidden="true" />
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="carry-from">From</label>
              <input
                className="input"
                id="carry-from"
                type="month"
                value={carryFrom}
                onChange={(event) => setCarryFrom(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="carry-to">To</label>
              <input
                className="input"
                id="carry-to"
                type="month"
                value={carryTo}
                onChange={(event) => setCarryTo(event.target.value)}
              />
            </div>
          </div>
          <button
            className="btn btn-primary"
            type="button"
            disabled={acting || !carryTo}
            onClick={() => void submitCarry()}
            style={{ marginTop: '12px' }}
          >
            Run carry forward
          </button>
        </article>
      </section>
    </>
  )
}
