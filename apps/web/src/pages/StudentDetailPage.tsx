import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays, CreditCard, Pencil, Receipt, Users } from 'lucide-react'
import { formatSen } from '../lib/teachers'
import {
  getStudent,
  setStudentStatus,
  type StudentDetail,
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
  const [student, setStudent] = useState<StudentDetail | null>(null)
  const [tab, setTab] = useState<Tab>('overview')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<StudentStatus>('active')
  const [reason, setReason] = useState('')
  const [statusSaving, setStatusSaving] = useState(false)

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
          <Link
            className="btn btn-secondary"
            to={`/student/${student.uuid}/edit`}
          >
            <Pencil className="icon" aria-hidden="true" />
            Edit
          </Link>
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
        <article className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Invoices</span>
            <span className="stat-icon danger">
              <Receipt className="icon" aria-hidden="true" />
            </span>
          </div>
          <div className="stat-value">{student.invoices.length}</div>
        </article>
      </section>

      <section className="card detail-tabs-card">
        <div className="detail-tabs" role="tablist">
          {tabs.map((item) => (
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
                    <Link
                      className="text-link"
                      to={`/invoices?studentUuid=${student.uuid}`}
                    >
                      {student.currentPackage.name}
                    </Link>
                  ) : (
                    '—'
                  )}
                </strong>
              </div>
              <div className="info-item">
                <span>Default package</span>
                <strong>
                  {student.defaultPackage ? (
                    <Link
                      className="text-link"
                      to={`/invoices?studentUuid=${student.uuid}`}
                    >
                      {student.defaultPackage.name}
                    </Link>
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
                  </tr>
                </thead>
                <tbody>
                  {student.lessons.map((row) => (
                    <tr key={row.uuid}>
                      <td className="num">{row.date}</td>
                      <td>{row.moduleName || '—'}</td>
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

          {tab === 'invoices' ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {student.invoices.map((invoice) => (
                    <tr key={invoice.uuid}>
                      <td className="num">{invoice.periodMonth}</td>
                      <td className="num">{formatSen(invoice.amountSen)}</td>
                      <td>
                        <span className="badge badge-neutral">
                          {invoice.status}
                        </span>
                      </td>
                    </tr>
                  ))}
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
                    <label htmlFor="student-new-status">Status</label>
                    <select
                      className="select"
                      id="student-new-status"
                      value={status}
                      onChange={(event) =>
                        setStatus(event.target.value as StudentStatus)
                      }
                    >
                      <option value="active">Aktif</option>
                      <option value="inactive">Tidak Aktif</option>
                      <option value="removed">Berhenti</option>
                      <option value="waiting">Menunggu</option>
                    </select>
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
                <div className="form-actions">
                  <button
                    className="btn btn-primary"
                    type="button"
                    disabled={statusSaving}
                    onClick={async () => {
                      if (!uuid) return
                      setStatusSaving(true)
                      try {
                        await setStudentStatus(uuid, {
                          status,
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
                    }}
                  >
                    {statusSaving ? 'Menyimpan…' : 'Update status'}
                  </button>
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
