import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, Users } from 'lucide-react'
import {
  listStudents,
  type StudentListItem,
  type StudentMode,
  type StudentStatus,
} from '../lib/students'

const statusLabels: Record<StudentStatus, string> = {
  active: 'Aktif',
  inactive: 'Tidak Aktif',
  removed: 'Berhenti',
  waiting: 'Menunggu',
}

const statusClasses: Record<StudentStatus, string> = {
  active: 'badge-success',
  inactive: 'badge-warning',
  removed: 'badge-danger',
  waiting: 'badge-info',
}

const modeLabels: Record<StudentMode, string> = {
  kbo: 'KBO',
  kbi: 'KBI',
  kbb: 'KBB',
}

export function StudentsPage() {
  const [items, setItems] = useState<StudentListItem[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [mode, setMode] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    setLoading(true)
    setError(null)

    listStudents({ q, status, mode, page, perPage: 30 })
      .then((result) => {
        if (!active) return
        setItems(result.items)
        setTotal(result.pagination.total)
        setTotalPages(result.pagination.totalPages)
      })
      .catch((requestError) => {
        if (!active) return
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'Senarai pelajar tidak dapat dimuatkan.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [q, status, mode, page])

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Students</span>
          <h2>Students</h2>
          <p>Urus profil pelajar, status, guru dan pakej pembelajaran.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-primary" to="/students/new">
            <Plus className="icon" aria-hidden="true" />
            Add student
          </Link>
        </div>
      </section>

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Student directory</h3>
            <p className="card-subtitle">
              {loading ? 'Memuatkan…' : `${total} pelajar ditemui`}
            </p>
          </div>
          <span className="badge badge-neutral">
            <Users className="icon" aria-hidden="true" />
            {items.filter((item) => item.status === 'active').length} aktif
          </span>
        </div>

        <div className="filter-bar">
          <div className="filter-field search-field">
            <label htmlFor="student-search">Search</label>
            <Search className="icon" aria-hidden="true" />
            <input
              className="input"
              id="student-search"
              type="search"
              placeholder="Name, email or phone…"
              value={q}
              onChange={(event) => {
                setQ(event.target.value)
                setPage(1)
              }}
            />
          </div>

          <div className="filter-field">
            <label htmlFor="student-status">Status</label>
            <select
              className="select"
              id="student-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All statuses</option>
              <option value="active">Aktif</option>
              <option value="inactive">Tidak Aktif</option>
              <option value="removed">Berhenti</option>
              <option value="waiting">Menunggu</option>
            </select>
          </div>

          <div className="filter-field">
            <label htmlFor="student-mode">Mode</label>
            <select
              className="select"
              id="student-mode"
              value={mode}
              onChange={(event) => {
                setMode(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All modes</option>
              <option value="kbo">KBO</option>
              <option value="kbi">KBI</option>
              <option value="kbb">KBB</option>
            </select>
          </div>

          <button
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={() => {
              setQ('')
              setStatus('')
              setMode('')
              setPage(1)
            }}
          >
            Reset
          </button>
        </div>

        {error ? (
          <div className="table-empty">
            <p>{error}</p>
          </div>
        ) : loading ? (
          <div className="table-empty">
            <p>Memuatkan senarai pelajar…</p>
          </div>
        ) : items.length === 0 ? (
          <div className="table-empty">
            <p>Tiada pelajar sepadan dengan penapis ini.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Status</th>
                  <th>Mode</th>
                  <th>Teacher</th>
                  <th>Intake</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((student) => {
                  const initials = student.name
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((part) => part[0]?.toUpperCase() ?? '')
                    .join('')

                  return (
                    <tr key={student.uuid}>
                      <td>
                        <div className="cell-person">
                          <span className="avatar">{initials || 'ST'}</span>
                          <span className="cell-person-copy">
                            <span className="cell-person-name">
                              {student.name}
                            </span>
                            <span className="cell-person-meta">
                              {student.email || student.phone}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${statusClasses[student.status]}`}
                        >
                          {statusLabels[student.status]}
                        </span>
                      </td>
                      <td>
                        <span className="badge badge-neutral">
                          {modeLabels[student.mode]}
                        </span>
                      </td>
                      <td>{student.teacherCode || '—'}</td>
                      <td className="num">{student.intake}</td>
                      <td>
                        <Link
                          className="row-action"
                          to={`/students/${student.uuid}`}
                        >
                          View <span aria-hidden="true">→</span>
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && items.length > 0 ? (
          <div className="pagination">
            <p>
              Halaman {page} daripada {totalPages}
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
                disabled={page >= totalPages}
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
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
