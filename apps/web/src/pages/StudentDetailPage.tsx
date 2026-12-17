import { useEffect, useRef, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronDown,
  CreditCard,
  Pencil,
  Receipt,
  Users,
} from 'lucide-react'
import { formatSen } from '../lib/teachers'
import { useTeacherMode } from '../lib/viewMode'
import type { SessionData } from '../lib/api'
import {
  getStudent,
  setStudentStatus,
  type StudentDetail,
  type StudentStatus,
} from '../lib/students'

const statusLabels: Record<StudentStatus, string> = {
  active: 'Aktif',
  inactive: 'Tak Aktif',
  removed: 'Berhenti',
  waiting: 'Menunggu',
}

const statusOptions: Array<{ value: StudentStatus; label: string }> = [
  { value: 'active', label: 'Aktif' },
  { value: 'inactive', label: 'Tak Aktif' },
  { value: 'removed', label: 'Berhenti' },
]

const statusClasses: Record<StudentStatus, string> = {
  active: 'badge-success',
  inactive: 'badge-warning',
  removed: 'badge-danger',
  waiting: 'badge-info',
}

const modeLabels = { kbo: 'KBO', kbi: 'KBI', kbb: 'KBB' } as const

type Tab = 'overview' | 'classes' | 'lessons' | 'credits' | 'invoices' | 'status'

const tabs: Array<{ id: Tab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'classes', label: 'Classes' },
  { id: 'lessons', label: 'Lessons' },
  { id: 'credits', label: 'Credits' },
  { id: 'invoices', label: 'Invoices' },
  { id: 'status', label: 'Status' },
]

export function StudentDetailPage() {
  const { uuid } = useParams<{ uuid: string }>()
  const session = useOutletContext<SessionData>()
  const isTeacherMode = useTeacherMode(session)
  const isSupervisor =
    session.roles.includes('supervisor') &&
    !session.roles.includes('super_admin') &&
    !session.roles.includes('operations_admin')
  const hideFinance = isSupervisor || isTeacherMode
  const visibleTabs = tabs.filter((item) => {
    if (hideFinance && item.id === 'invoices') return false
    if (isTeacherMode && item.id === 'status') return false
    return true
  })
  const [student, setStudent] = useState<StudentDetail | null>(null)
  const [tab, setTab] = useState<Tab>('overview')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<StudentStatus>('active')
  const [reason, setReason] = useState('')
  const [statusSaving, setStatusSaving] = useState(false)
  const [statusMenuOpen, setStatusMenuOpen] = useState(false)
  const statusMenuRef = useRef<HTMLDivElement>(null)

  const load = async () => {
    if (!uuid) return
    setLoading(true)
    try {
      const data = await getStudent(uuid)
      setStudent(data)
      setStatus(data.status)
      setError(null)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Profil pelajar tidak dapat dimuatkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uuid])

  useEffect(() => {
    if (!statusMenuOpen) return

    const handlePointerDown = (event: MouseEvent) => {
      if (!statusMenuRef.current?.contains(event.target as Node)) {
        setStatusMenuOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setStatusMenuOpen(false)
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [statusMenuOpen])

  const applyStatus = async (nextStatus: StudentStatus) => {
    setStatusMenuOpen(false)
    if (!uuid || nextStatus === status) return
    setStatusSaving(true)
    try {
      await setStudentStatus(uuid, {
        status: nextStatus,
        reason: reason || null,
      })
      await load()
      setReason('')
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Status tidak dapat dikemas kini.',
      )
    } finally {
      setStatusSaving(false)
    }
  }

  if (loading) {
    return (
      <section className="card card-pad">
        <p className="muted">Memuatkan profil pelajar…</p>
      </section>
    )
  }

  if (error || !student) {
    return (
      <section className="card card-pad">
        <p className="form-error">{error ?? 'Pelajar tidak ditemui.'}</p>
        <Link className="btn btn-secondary" to="/students">
          <ArrowLeft className="icon" aria-hidden="true" />
          Back to students
        </Link>
      </section>
    )
  }

  const initials = student.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  return (
    <>
      <section className="teacher-header">
        <div className="teacher-identity">
          <span className="teacher-avatar">{initials || 'ST'}</span>
          <div>
            <h2>{student.name}</h2>
            <div className="teacher-meta">
              <span className="badge badge-neutral">{modeLabels[student.mode]}</span>
              <span className="dot" />
              <span className={`badge ${statusClasses[student.status]}`}>
                {statusLabels[student.status]}
              </span>
              <span className="dot" />
              <span>{student.teacherCode || 'No teacher'}</span>
              <span className="dot" />
              <span>Intake {student.intake}</span>
            </div>
          </div>
        </div>

        <div className="hero-actions">
          {!isTeacherMode ? (
            <Link
              className="btn btn-secondary"
              to={`/student/${student.uuid}/edit`}
            >
              <Pencil className="icon" aria-hidden="true" />
              Edit
            </Link>
          ) : null}
          <Link className="btn btn-secondary" to="/students">
            <ArrowLeft className="icon" aria-hidden="true" />
            Back
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="stats-grid" aria-label="Student summary">
        <article className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Classes</span>
            <span className="stat-icon info">
              <CalendarDays className="icon" aria-hidden="true" />
            </span>
          </div>
          <div className="stat-value">{student.classes.length}</div>
        </article>
        <article className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Recent lessons</span>
            <span className="stat-icon">
              <Users className="icon" aria-hidden="true" />
            </span>
          </div>
          <div className="stat-value">{student.lessons.length}</div>
        </article>
        <article className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Credit balance</span>
            <span className="stat-icon gold">
              <CreditCard className="icon" aria-hidden="true" />
            </span>
          </div>
          <div className="stat-value">{student.creditBalance}</div>
        </article>
        {!hideFinance ? (
          <article className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Invoices</span>
              <span className="stat-icon danger">
                <Receipt className="icon" aria-hidden="true" />
              </span>
            </div>
            <div className="stat-value">{student.invoices.length}</div>
          </article>
        ) : null}
      </section>

      <section className="card detail-tabs-card">
        <div className="detail-tabs" role="tablist">
          {visibleTabs.map((item) => (
            <button
              key={item.id}
              className={`tab-button${tab === item.id ? ' is-active' : ''}`}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="detail-tab-panel">
          {tab === 'overview' ? (
            <div className="info-grid">
              <div className="info-item">
                <span>Email</span>
                <strong>{student.email || '—'}</strong>
              </div>
              <div className="info-item">
                <span>Phone</span>
                <strong>{student.phone}</strong>
              </div>
              <div className="info-item">
                <span>Teacher</span>
                <strong>{student.teacherCode || '—'}</strong>
              </div>
              <div className="info-item">
                <span>Current package</span>
                <strong>
                  {student.currentPackage ? (
                    hideFinance ? (
                      student.currentPackage.name
                    ) : (
                      <Link
                        className="text-link"
                        to={`/invoices?studentUuid=${student.uuid}`}
                      >
                        {student.currentPackage.name}
                      </Link>
                    )
                  ) : (
                    '—'
                  )}
                </strong>
              </div>
              <div className="info-item">
                <span>Default package</span>
                <strong>
                  {student.defaultPackage ? (
                    hideFinance ? (
                      student.defaultPackage.name
                    ) : (
                      <Link
                        className="text-link"
                        to={`/invoices?studentUuid=${student.uuid}`}
                      >
                        {student.defaultPackage.name}
                      </Link>
                    )
                  ) : (
                    '—'
                  )}
                </strong>
              </div>
              <div className="info-item">
                <span>Tag</span>
                <strong>{student.profile?.tag || '—'}</strong>
              </div>
              <div className="info-item">
                <span>Occupation</span>
                <strong>{student.userProfile?.occupation || '—'}</strong>
              </div>
              <div className="info-item">
                <span>State</span>
                <strong>{student.userProfile?.state || '—'}</strong>
              </div>
              <div className="info-item">
                <span>Country</span>
                <strong>{student.userProfile?.country || '—'}</strong>
              </div>
              <div className="info-item info-item-wide">
                <span>Address</span>
                <strong>{student.userProfile?.address || '—'}</strong>
              </div>
              <div className="info-item info-item-wide">
                <span>Join reason</span>
                <strong>{student.profile?.joinReason || '—'}</strong>
              </div>
              <div className="info-item info-item-wide">
                <span>Goal</span>
                <strong>{student.profile?.goal || '—'}</strong>
              </div>
            </div>
          ) : null}

          {tab === 'classes' ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Started</th>
                    <th>Module</th>
                    <th>Chapter</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {student.classes.map((row) => (
                    <tr key={row.uuid}>
                      <td className="num">{row.startedAt}</td>
                      <td>{row.moduleName || '—'}</td>
                      <td>{row.chapter || '—'}</td>
                      <td>
                        <span className="badge badge-neutral">{row.status}</span>
                      </td>
                      <td>
                        <Link className="row-action" to={`/class/${row.uuid}`}>
                          View →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {tab === 'lessons' ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Module</th>
                    <th>Grade</th>
                    <th>Credit</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {student.lessons.map((row) => (
                    <tr key={row.uuid}>
                      <td className="num">{row.date}</td>
                      <td>{row.moduleName || '-'}</td>
                      <td>
                        <span
                          className={`badge ${
                            row.attended ? 'badge-success' : 'badge-danger'
                          }`}
                        >
                          {row.grade || (row.attended ? 'Present' : 'Absent')}
                        </span>
                      </td>
                      <td className="num">{row.credit}</td>
                      <td>
                        <Link className="row-action" to={`/lesson/${row.uuid}`}>
                          View →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {tab === 'credits' ? (
            <div className="detail-section-stack">
              <div className="invoice-panel">
                <div className="invoice-panel-head">
                  <span className="muted small">Credit balance</span>
                  <span className="badge badge-info">Ledger</span>
                </div>
                <div className="invoice-amount">{student.creditBalance}</div>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Reason</th>
                      <th>Delta</th>
                      <th>Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {student.creditEntries.map((entry) => (
                      <tr key={entry.id}>
                        <td className="num">{entry.periodMonth}</td>
                        <td>{entry.reason}</td>
                        <td className="num">{entry.delta > 0 ? `+${entry.delta}` : entry.delta}</td>
                        <td>{entry.note || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {!hideFinance && tab === 'invoices' ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Package</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {student.invoices.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="table-empty">
                        Tiada invois lagi.
                      </td>
                    </tr>
                  ) : (
                    student.invoices.map((invoice) => (
                      <tr key={invoice.uuid}>
                        <td className="num">
                          <Link
                            className="text-link"
                            to={`/invoice/${invoice.uuid}`}
                          >
                            {invoice.periodMonth}
                          </Link>
                        </td>
                        <td>
                          <Link
                            className="text-link"
                            to={`/invoice/${invoice.uuid}`}
                          >
                            {invoice.packageName ?? invoice.packageCode}
                          </Link>
                        </td>
                        <td className="num">{formatSen(invoice.amountSen)}</td>
                        <td>
                          <span className="badge badge-neutral">
                            {invoice.status}
                          </span>
                        </td>
                        <td>
                          <Link
                            className="row-action"
                            to={`/invoice/${invoice.uuid}`}
                          >
                            View / Edit →
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : null}

          {tab === 'status' ? (
            <div className="detail-section-stack">
              <div className="card card-pad">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">Change status</h3>
                    <p className="card-subtitle">
                      Perubahan status direkodkan dalam sejarah pelajar.
                    </p>
                  </div>
                </div>
                <div className="form-grid">
                  <div className="field">
                    <span className="field-label" id="student-status-label">
                      Status
                    </span>
                    <div className="status-dropdown" ref={statusMenuRef}>
                      <button
                        className="btn btn-secondary status-dropdown-trigger"
                        type="button"
                        aria-haspopup="menu"
                        aria-expanded={statusMenuOpen}
                        aria-labelledby="student-status-label student-status-value"
                        disabled={statusSaving}
                        onClick={() => setStatusMenuOpen((open) => !open)}
                      >
                        <span
                          className={`badge ${statusClasses[status]}`}
                          id="student-status-value"
                        >
                          {statusLabels[status]}
                        </span>
                        <ChevronDown className="icon" aria-hidden="true" />
                      </button>
                      {statusMenuOpen ? (
                        <div
                          className="status-dropdown-menu"
                          role="menu"
                          aria-labelledby="student-status-label"
                        >
                          {statusOptions.map((option) => (
                            <button
                              key={option.value}
                              className={`status-dropdown-item${
                                option.value === status ? ' is-active' : ''
                              }`}
                              type="button"
                              role="menuitemradio"
                              aria-checked={option.value === status}
                              onClick={() => void applyStatus(option.value)}
                            >
                              <span
                                className={`badge ${statusClasses[option.value]}`}
                              >
                                {option.label}
                              </span>
                              {option.value === status ? (
                                <Check className="icon" aria-hidden="true" />
                              ) : null}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="student-status-reason">Reason</label>
                    <input
                      className="input"
                      id="student-status-reason"
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {student.statusEvents.map((event) => (
                      <tr key={event.id}>
                        <td className="num">{event.effectiveDate}</td>
                        <td>{statusLabels[event.status]}</td>
                        <td>{event.reason || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </>
  )
}
