import { useEffect, useRef, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { Check, ChevronDown, Plus, Search, Users } from 'lucide-react'
import { useTeacherMode } from '../lib/viewMode'
import type { SessionData } from '../lib/api'
import {
  listStudents,
  setStudentStatus,
  type StudentListItem,
  type StudentMode,
  type StudentStatus,
} from '../lib/students'

const statusLabels: Record<StudentStatus, string> = {
  active: 'Aktif',
  inactive: 'Tak Aktif',
  removed: 'Berhenti',
  waiting: 'Menunggu',
}

const statusClasses: Record<StudentStatus, string> = {
  active: 'badge-success',
  inactive: 'badge-warning',
  removed: 'badge-danger',
  waiting: 'badge-info',
}

const statusOptions: Array<{ value: StudentStatus; label: string }> = [
  { value: 'active', label: 'Aktif' },
  { value: 'inactive', label: 'Tak Aktif' },
  { value: 'removed', label: 'Berhenti' },
]

const modeLabels: Record<StudentMode, string> = {
  kbo: 'KBO',
  kbi: 'KBI',
  kbb: 'KBB',
}

export function StudentsPage() {
  const session = useOutletContext<SessionData>()
  const isTeacherMode = useTeacherMode(session)
  const [items, setItems] = useState<StudentListItem[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [mode, setMode] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusMenu, setStatusMenu] = useState<{
    uuid: string
    status: StudentStatus
    top: number
    left: number
  } | null>(null)
  const [statusSavingUuid, setStatusSavingUuid] = useState<string | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)
  const statusMenuRef = useRef<HTMLDivElement>(null)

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

  useEffect(() => {
    if (!statusMenu) return

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Element
      if (statusMenuRef.current?.contains(target)) return
      if (target.closest('.status-badge-button')) return
      setStatusMenu(null)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setStatusMenu(null)
    }
    const closeMenu = () => setStatusMenu(null)

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    window.addEventListener('resize', closeMenu)
    window.addEventListener('scroll', closeMenu, true)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('resize', closeMenu)
      window.removeEventListener('scroll', closeMenu, true)
    }
  }, [statusMenu])

  const changeStatus = async (uuid: string, nextStatus: StudentStatus) => {
    const student = items.find((row) => row.uuid === uuid)
    setStatusMenu(null)
    if (!student || student.status === nextStatus) return

    setStatusSavingUuid(uuid)
    setStatusError(null)
    try {
      await setStudentStatus(uuid, { status: nextStatus })
      const result = await listStudents({ q, status, mode, page, perPage: 30 })
      setItems(result.items)
      setTotal(result.pagination.total)
      setTotalPages(result.pagination.totalPages)
      if (result.pagination.totalPages < page) {
        setPage(Math.max(1, result.pagination.totalPages))
      }
    } catch (requestError) {
      setStatusError(
        requestError instanceof Error
          ? requestError.message
          : 'Status pelajar tidak dapat dikemas kini.',
      )
    } finally {
      setStatusSavingUuid(null)
    }
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <h2>Students</h2>
          <p>
            {isTeacherMode
              ? 'Senarai pelajar di bawah bimbingan anda.'
              : 'Urus profil pelajar, status, guru dan pakej pembelajaran.'}
          </p>
        </div>
        <div className="hero-actions">
          {!isTeacherMode ? (
            <Link className="btn btn-primary" to="/student/new">
              <Plus className="icon" aria-hidden="true" />
              Add student
            </Link>
          ) : null}
        </div>
      </section>

      {statusError ? <p className="form-error">{statusError}</p> : null}

      <section className="card table-card">
        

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
              <option value="inactive">Tak Aktif</option>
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
                        {isTeacherMode ? (
                          <span
                            className={`badge ${statusClasses[student.status]}`}
                          >
                            {statusLabels[student.status]}
                          </span>
                        ) : (
                          <button
                            className={`badge status-badge-button ${statusClasses[student.status]}`}
                            type="button"
                            aria-haspopup="menu"
                            aria-label={`Change status for ${student.name}: ${statusLabels[student.status]}`}
                            aria-expanded={statusMenu?.uuid === student.uuid}
                            disabled={statusSavingUuid === student.uuid}
                            onClick={(event) => {
                              if (statusMenu?.uuid === student.uuid) {
                                setStatusMenu(null)
                                return
                              }
                              const rect =
                                event.currentTarget.getBoundingClientRect()
                              const menuWidth = 190
                              const menuHeight = 130
                              const left = Math.max(
                                12,
                                Math.min(
                                  rect.left,
                                  window.innerWidth - menuWidth - 12,
                                ),
                              )
                              const top =
                                rect.bottom + 6 + menuHeight >
                                window.innerHeight
                                  ? Math.max(12, rect.top - menuHeight - 6)
                                  : rect.bottom + 6
                              setStatusMenu({
                                uuid: student.uuid,
                                status: student.status,
                                top,
                                left,
                              })
                            }}
                          >
                            {statusLabels[student.status]}
                            <ChevronDown
                              className="icon"
                              aria-hidden="true"
                            />
                          </button>
                        )}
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
                          to={`/student/${student.uuid}`}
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

      {statusMenu ? (
        <div
          className="status-dropdown-menu is-floating"
          ref={statusMenuRef}
          role="menu"
          aria-label="Student status"
          style={{ top: statusMenu.top, left: statusMenu.left }}
        >
          {statusOptions.map((option) => (
            <button
              key={option.value}
              className={`status-dropdown-item${
                option.value === statusMenu.status ? ' is-active' : ''
              }`}
              type="button"
              role="menuitemradio"
              aria-checked={option.value === statusMenu.status}
              onClick={() =>
                void changeStatus(statusMenu.uuid, option.value)
              }
            >
              <span className={`badge ${statusClasses[option.value]}`}>
                {option.label}
              </span>
              {option.value === statusMenu.status ? (
                <Check className="icon" aria-hidden="true" />
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </>
  )
}
