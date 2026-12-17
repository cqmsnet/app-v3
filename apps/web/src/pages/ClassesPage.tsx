import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { useTeacherMode } from '../lib/viewMode'
import type { SessionData } from '../lib/api'
import {
  getClassOptions,
  listClasses,
  type ClassListItem,
  type ClassOptions,
  type ClassStatus,
} from '../lib/classes'

const statusLabels: Record<ClassStatus, string> = {
  active: 'Aktif',
  inactive: 'Tidak Aktif',
  rescheduled: 'Dijadual Semula',
  removed: 'Tamat',
}

const statusClasses: Record<ClassStatus, string> = {
  active: 'badge-success',
  inactive: 'badge-warning',
  rescheduled: 'badge-info',
  removed: 'badge-neutral',
}

export function ClassesPage() {
  const session = useOutletContext<SessionData>()
  const isTeacherMode = useTeacherMode(session)
  const [items, setItems] = useState<ClassListItem[]>([])
  const [options, setOptions] = useState<ClassOptions | null>(null)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [teacherUuid, setTeacherUuid] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isTeacherMode) return
    getClassOptions()
      .then(setOptions)
      .catch(() => setOptions(null))
  }, [isTeacherMode])

  useEffect(() => {
    let active = true

    setLoading(true)
    setError(null)

    listClasses({ q, status, teacherUuid, page, perPage: 30 })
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
            : 'Senarai kelas tidak dapat dimuatkan.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [q, status, teacherUuid, page])

  return (
    <>
      <section className="hero-row">
        <div>
          <h2>Classes</h2>
          <p>
            {isTeacherMode
              ? 'Kelas di bawah bimbingan anda.'
              : 'Urus kelas aktif, pindah guru dan tamatkan kelas.'}
          </p>
        </div>
        <div className="hero-actions">
          {!isTeacherMode ? (
            <Link className="btn btn-primary" to="/class/new">
              <Plus className="icon" aria-hidden="true" />
              Add class
            </Link>
          ) : null}
        </div>
      </section>

      <section className="card table-card">
        

        <div className="filter-bar">
          <div className="filter-field search-field">
            <label htmlFor="class-search">Search</label>
            <Search className="icon" aria-hidden="true" />
            <input
              className="input"
              id="class-search"
              type="search"
              placeholder="Student, teacher or code…"
              value={q}
              onChange={(event) => {
                setQ(event.target.value)
                setPage(1)
              }}
            />
          </div>

          <div className="filter-field">
            <label htmlFor="class-status">Status</label>
            <select
              className="select"
              id="class-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All statuses</option>
              <option value="active">Aktif</option>
              <option value="inactive">Tidak Aktif</option>
              <option value="rescheduled">Dijadual Semula</option>
              <option value="removed">Tamat</option>
            </select>
          </div>

          {!isTeacherMode ? (
            <div className="filter-field">
              <label htmlFor="class-teacher">Teacher</label>
              <select
                className="select"
                id="class-teacher"
                value={teacherUuid}
                onChange={(event) => {
                  setTeacherUuid(event.target.value)
                  setPage(1)
                }}
              >
                <option value="">All teachers</option>
                {options?.teachers.map((teacher) => (
                  <option key={teacher.uuid} value={teacher.uuid}>
                    {teacher.code} · {teacher.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <button
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={() => {
              setQ('')
              setStatus('')
              setTeacherUuid('')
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
            <p>Memuatkan senarai kelas…</p>
          </div>
        ) : items.length === 0 ? (
          <div className="table-empty">
            <p>Tiada kelas sepadan dengan penapis ini.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Teacher</th>
                  <th>Module</th>
                  <th>Started</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.uuid}>
                    <td>
                      <div className="cell-person">
                        <span className="avatar">ST</span>
                        <span className="cell-person-copy">
                          <span className="cell-person-name">
                            {row.studentName}
                          </span>
                          <span className="cell-person-meta">
                            {row.studentUuid.slice(0, 8)}
                          </span>
                        </span>
                      </div>
                    </td>
                    <td>{row.teacherCode}</td>
                    <td>
                      {row.moduleName || '—'}
                      {row.chapter ? (
                        <span className="cell-person-meta"> · {row.chapter}</span>
                      ) : null}
                    </td>
                    <td className="num">{row.startedAt}</td>
                    <td>
                      <span className={`badge ${statusClasses[row.status]}`}>
                        {statusLabels[row.status]}
                      </span>
                    </td>
                    <td>
                      <Link
                        className="row-action"
                        to={`/class/${row.uuid}`}
                      >
                        View <span aria-hidden="true">→</span>
                      </Link>
                    </td>
                  </tr>
                ))}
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
