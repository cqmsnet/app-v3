import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, Users } from 'lucide-react'
import {
  listTeachers,
  type TeacherListItem,
  type TeacherStatus,
  type TeacherTerm,
  type TeacherType,
} from '../lib/teachers'

const statusLabels: Record<TeacherStatus, string> = {
  active: 'Aktif',
  inactive: 'Tidak Aktif',
  probation: 'Probation',
  terminated: 'Berhenti',
}

const statusClasses: Record<TeacherStatus, string> = {
  active: 'badge-success',
  inactive: 'badge-warning',
  probation: 'badge-info',
  terminated: 'badge-danger',
}

const typeLabels: Record<TeacherType, string> = {
  teacher: 'Guru',
  supervisor: 'Penyelia',
}

const termLabels: Record<TeacherTerm, string> = {
  supervisor: 'Penyelia',
  probation: 'Probation',
  fulltime: 'Full Time',
  parttime: 'Part Time',
}

export function TeachersPage() {
  const [items, setItems] = useState<TeacherListItem[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [type, setType] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    setLoading(true)
    setError(null)

    listTeachers({ q, status, type, page, perPage: 30 })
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
            : 'Senarai guru tidak dapat dimuatkan.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [q, status, type, page])

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Teachers</span>
          <h2>Teachers</h2>
          <p>Urus profil guru, status, terma dan jadual pengajaran.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-primary" to="/teachers/new">
            <Plus className="icon" aria-hidden="true" />
            Add teacher
          </Link>
        </div>
      </section>

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Teacher directory</h3>
            <p className="card-subtitle">
              {loading ? 'Memuatkan…' : `${total} guru ditemui`}
            </p>
          </div>
          <span className="badge badge-neutral">
            <Users className="icon" aria-hidden="true" />
            {items.filter((item) => item.status === 'active').length} aktif
          </span>
        </div>

        <div className="filter-bar">
          <div className="filter-field search-field">
            <label htmlFor="teacher-search">Search</label>
            <Search className="icon" aria-hidden="true" />
            <input
              className="input"
              id="teacher-search"
              type="search"
              placeholder="Name, code, email or phone…"
              value={q}
              onChange={(event) => {
                setQ(event.target.value)
                setPage(1)
              }}
            />
          </div>

          <div className="filter-field">
            <label htmlFor="teacher-status">Status</label>
            <select
              className="select"
              id="teacher-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All statuses</option>
              <option value="active">Aktif</option>
              <option value="inactive">Tidak Aktif</option>
              <option value="probation">Probation</option>
              <option value="terminated">Berhenti</option>
            </select>
          </div>

          <div className="filter-field">
            <label htmlFor="teacher-type">Type</label>
            <select
              className="select"
              id="teacher-type"
              value={type}
              onChange={(event) => {
                setType(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All types</option>
              <option value="teacher">Guru</option>
              <option value="supervisor">Penyelia</option>
            </select>
          </div>

          <button
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={() => {
              setQ('')
              setStatus('')
              setType('')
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
            <p>Memuatkan senarai guru…</p>
          </div>
        ) : items.length === 0 ? (
          <div className="table-empty">
            <p>Tiada guru sepadan dengan penapis ini.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Teacher</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Students</th>
                  <th>Term</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((teacher) => {
                  const initials = teacher.name
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((part) => part[0]?.toUpperCase() ?? '')
                    .join('')

                  return (
                    <tr key={teacher.uuid}>
                      <td className="num">{teacher.code}</td>
                      <td>
                        <div className="teacher-cell">
                          <span className="avatar">{initials || 'TE'}</span>
                          <span className="cell-person-copy">
                            <span className="cell-person-name">
                              {teacher.name}
                            </span>
                            <span className="cell-person-meta">
                              {teacher.email || teacher.phone}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td>{typeLabels[teacher.type]}</td>
                      <td>
                        <span
                          className={`badge ${statusClasses[teacher.status]}`}
                        >
                          {statusLabels[teacher.status]}
                        </span>
                      </td>
                      <td className="num">{teacher.studentCount}</td>
                      <td>
                        {teacher.terma ? termLabels[teacher.terma] : '—'}
                      </td>
                      <td>
                        <Link
                          className="row-action"
                          to={`/teachers/${teacher.uuid}`}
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
