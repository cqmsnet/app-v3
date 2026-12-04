import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart3, Plus, Search } from 'lucide-react'
import { formatSen } from '../lib/payments'
import {
  listPayouts,
  type PayoutListResponse,
} from '../lib/payouts'
import { listTeachers, type TeacherListItem } from '../lib/teachers'

const statusBadge: Record<string, string> = {
  draft: 'badge-neutral',
  submitted: 'badge-warning',
  approved: 'badge-info',
  paid: 'badge-success',
  void: 'badge-neutral',
}

export function PayoutsPage() {
  const [data, setData] = useState<PayoutListResponse | null>(null)
  const [teachers, setTeachers] = useState<TeacherListItem[]>([])
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [periodMonth, setPeriodMonth] = useState('')
  const [teacherUuid, setTeacherUuid] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const loadRef = useRef(0)

  useEffect(() => {
    listTeachers({ status: 'active', perPage: 100 })
      .then((result) => setTeachers(result.items))
      .catch(() => setTeachers([]))
  }, [])

  const load = async () => {
    const requestId = ++loadRef.current
    setLoading(true)
    setError(null)
    try {
      const result = await listPayouts({
        q,
        status,
        periodMonth,
        teacherUuid,
        page,
        perPage: 30,
      })
      if (requestId !== loadRef.current) return
      setData(result)
    } catch (requestError) {
      if (requestId !== loadRef.current) return
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Payout tidak dapat dimuatkan.',
      )
    } finally {
      if (requestId === loadRef.current) setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, status, periodMonth, teacherUuid, page])

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Finance</span>
          <h2>Payouts</h2>
          <p>Rekod bayaran manual kepada guru dengan bukti dan kelulusan.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/payouts/reports">
            <BarChart3 className="icon" aria-hidden="true" />
            Payout reports
          </Link>
          <Link className="btn btn-primary" to="/payouts/new">
            <Plus className="icon" aria-hidden="true" />
            Add payout
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Payout records</h3>
            <p className="card-subtitle">
              {loading
                ? 'Memuatkan…'
                : `${data?.pagination.total ?? 0} payout ditemui`}
            </p>
          </div>
        </div>

        <div className="filter-bar">
          <div className="filter-field search-field">
            <label htmlFor="payout-search">Search</label>
            <Search className="icon" aria-hidden="true" />
            <input
              className="input"
              id="payout-search"
              type="search"
              placeholder="Teacher name or code…"
              value={q}
              onChange={(event) => {
                setQ(event.target.value)
                setPage(1)
              }}
            />
          </div>
          <div className="filter-field">
            <label htmlFor="payout-month">Month</label>
            <input
              className="input"
              id="payout-month"
              type="month"
              value={periodMonth}
              onChange={(event) => {
                setPeriodMonth(event.target.value)
                setPage(1)
              }}
            />
          </div>
          <div className="filter-field">
            <label htmlFor="payout-teacher">Teacher</label>
            <select
              className="select"
              id="payout-teacher"
              value={teacherUuid}
              onChange={(event) => {
                setTeacherUuid(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All teachers</option>
              {teachers.map((teacher) => (
                <option key={teacher.uuid} value={teacher.uuid}>
                  {teacher.code} · {teacher.name}
                </option>
              ))}
            </select>
          </div>
          <div className="filter-field">
            <label htmlFor="payout-status">Status</label>
            <select
              className="select"
              id="payout-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="submitted">Submitted</option>
              <option value="approved">Approved</option>
              <option value="paid">Paid</option>
              <option value="void">Void</option>
            </select>
          </div>
          <button
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={() => {
              setQ('')
              setStatus('')
              setPeriodMonth('')
              setTeacherUuid('')
              setPage(1)
            }}
          >
            Reset
          </button>
        </div>

        {loading ? (
          <div className="table-empty">
            <p>Memuatkan payout…</p>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="table-empty">
            <p>Tiada payout untuk penapis ini.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Teacher</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Items</th>
                  <th>Proofs</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.uuid}>
                    <td>{row.periodMonth}</td>
                    <td>
                      {row.teacherCode}
                      <span className="cell-person-meta">
                        {' '}
                        · {row.teacherName}
                      </span>
                    </td>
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
                    <td className="num">{row.itemCount}</td>
                    <td className="num">{row.proofCount}</td>
                    <td>
                      <div className="row-actions">
                        <Link
                          className="row-action"
                          to={`/payouts/${row.uuid}`}
                        >
                          View
                        </Link>
                        {row.status === 'draft' ? (
                          <Link
                            className="row-action"
                            to={`/payouts/${row.uuid}/edit`}
                          >
                            Edit
                          </Link>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.items.length > 0 ? (
          <div className="pagination">
            <p>
              Halaman {page} daripada {data.pagination.totalPages}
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
                disabled={page >= data.pagination.totalPages}
                onClick={() =>
                  setPage((current) =>
                    Math.min(data.pagination.totalPages, current + 1),
                  )
                }
              >
                →
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </>
  )
}
