import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Check,
  ChevronDown,
  Link2,
  Plus,
  Search,
  Users,
} from 'lucide-react'
import { TeacherScoreLinkDialog } from '../components/TeacherScoreLinkDialog'
import {
  listTeachers,
  setTeacherStatus,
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

const statusOptions: Array<{ value: TeacherStatus; label: string }> = [
  { value: 'active', label: 'Aktif' },
  { value: 'inactive', label: 'Tidak Aktif' },
  { value: 'terminated', label: 'Berhenti' },
]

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
  const [statusMenu, setStatusMenu] = useState<{
    uuid: string
    status: TeacherStatus
    top: number
    left: number
  } | null>(null)
  const [statusSavingUuid, setStatusSavingUuid] = useState<string | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [scoreLinkTeacher, setScoreLinkTeacher] =
    useState<TeacherListItem | null>(null)
  const statusMenuRef = useRef<HTMLDivElement>(null)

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

  const changeStatus = async (uuid: string, nextStatus: TeacherStatus) => {
    const teacher = items.find((row) => row.uuid === uuid)
    setStatusMenu(null)
    if (!teacher || teacher.status === nextStatus) return

    setStatusSavingUuid(uuid)
    setStatusError(null)
    try {
      await setTeacherStatus(uuid, nextStatus)
      const result = await listTeachers({ q, status, type, page, perPage: 30 })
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
          : 'Status guru tidak dapat dikemas kini.',
      )
    } finally {
      setStatusSavingUuid(null)
    }
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <h2>Teachers</h2>
          <p>Urus profil guru, status, terma dan jadual pengajaran.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-primary" to="/teacher/new">
            <Plus className="icon" aria-hidden="true" />
            Add teacher
          </Link>
        </div>
      </section>

      {statusError ? <p className="form-error">{statusError}</p> : null}

      <section className="card table-card">
        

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
                        <button
                          className={`badge status-badge-button ${statusClasses[teacher.status]}`}
                          type="button"
                          aria-haspopup="menu"
                          aria-label={`Change status for ${teacher.name}: ${statusLabels[teacher.status]}`}
                          aria-expanded={statusMenu?.uuid === teacher.uuid}
                          disabled={statusSavingUuid === teacher.uuid}
                          onClick={(event) => {
                            if (statusMenu?.uuid === teacher.uuid) {
                              setStatusMenu(null)
                              return
                            }
                            const rect =
                              event.currentTarget.getBoundingClientRect()
                            const menuWidth = 190
                            const menuHeight = 170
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
                              uuid: teacher.uuid,
                              status: teacher.status,
                              top,
                              left,
                            })
                          }}
                        >
                          {statusLabels[teacher.status]}
                          <ChevronDown className="icon" aria-hidden="true" />
                        </button>
                      </td>
                      <td className="num">{teacher.studentCount}</td>
                      <td>
                        {teacher.terma ? termLabels[teacher.terma] : '—'}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            className="row-action row-action-button"
                            type="button"
                            onClick={() => setScoreLinkTeacher(teacher)}
                          >
                            <Link2 className="icon" aria-hidden="true" />
                            Score link
                          </button>
                          <Link
                            className="row-action"
                            to={`/teacher/${teacher.uuid}`}
                          >
                            View <span aria-hidden="true">→</span>
                          </Link>
                        </div>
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
          aria-label="Teacher status"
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

      {scoreLinkTeacher ? (
        <TeacherScoreLinkDialog
          teacher={{
            uuid: scoreLinkTeacher.uuid,
            name: scoreLinkTeacher.name,
            code: scoreLinkTeacher.code,
          }}
          onClose={() => setScoreLinkTeacher(null)}
        />
      ) : null}
    </>
  )
}
