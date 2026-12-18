import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CalendarDays,
  Copy,
  Mail,
  Pencil,
  UserPlus,
} from 'lucide-react'
import {
  formatSen,
  getTeacher,
  inviteTeacher,
  type TeacherDetail,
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

type Tab = 'overview' | 'students' | 'schedule' | 'lessons' | 'payouts' | 'terms'

const tabs: Array<{ id: Tab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'students', label: 'Students' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'lessons', label: 'Lessons' },
  { id: 'payouts', label: 'Payouts' },
  { id: 'terms', label: 'Terms' },
]

export function TeacherDetailPage() {
  const { uuid } = useParams<{ uuid: string }>()
  const [teacher, setTeacher] = useState<TeacherDetail | null>(null)
  const [tab, setTab] = useState<Tab>('overview')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [inviteUrl, setInviteUrl] = useState<string | null>(null)
  const [inviteError, setInviteError] = useState<string | null>(null)

  useEffect(() => {
    if (!uuid) return
    let active = true

    setLoading(true)
    getTeacher(uuid)
      .then((data) => {
        if (active) setTeacher(data)
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Profil guru tidak dapat dimuatkan.',
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [uuid])

  if (loading) {
    return (
      <section className="card card-pad">
        <p className="muted">Memuatkan profil guru…</p>
      </section>
    )
  }

  if (error || !teacher) {
    return (
      <section className="card card-pad">
        <p className="form-error">{error ?? 'Guru tidak ditemui.'}</p>
        <Link className="btn btn-secondary" to="/teachers">
          <ArrowLeft className="icon" aria-hidden="true" />
          Back to teachers
        </Link>
      </section>
    )
  }

  const initials = teacher.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
  const currentTerm = teacher.terms[0]

  return (
    <>
      <section className="teacher-header">
        <div className="teacher-identity">
          <span className="teacher-avatar">{initials || 'TE'}</span>
          <div>
            <h2>{teacher.name}</h2>
            <div className="teacher-meta">
              <span>{teacher.code}</span>
              <span className="dot" />
              <span>{typeLabels[teacher.type]}</span>
              <span className="dot" />
              <span className={`badge ${statusClasses[teacher.status]}`}>
                {statusLabels[teacher.status]}
              </span>
              {currentTerm ? (
                <>
                  <span className="dot" />
                  <span>{termLabels[currentTerm.terma]}</span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/teachers">
            <ArrowLeft className="icon" aria-hidden="true" />
            Back
          </Link>
          <Link
            className="btn btn-secondary"
            to={`/teacher/${teacher.uuid}/schedule`}
          >
            <CalendarDays className="icon" aria-hidden="true" />
            Schedule
          </Link>
          <Link
            className="btn btn-secondary"
            to={`/teacher/${teacher.uuid}/edit`}
          >
            <Pencil className="icon" aria-hidden="true" />
            Edit
          </Link>
          <button
            className="btn btn-primary"
            type="button"
            onClick={async () => {
              setInviteError(null)
              try {
                const result = await inviteTeacher(teacher.uuid)
                setInviteUrl(result.url)
              } catch (requestError) {
                setInviteError(
                  requestError instanceof Error
                    ? requestError.message
                    : 'Jemputan tidak dapat dijana.',
                )
              }
            }}
          >
            <UserPlus className="icon" aria-hidden="true" />
            Invite
          </button>
        </div>
      </section>

      {inviteUrl ? (
        <section className="card card-pad invite-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Invite link ready</h3>
              <p className="card-subtitle">
                Hantar pautan ini kepada guru untuk menetapkan kata laluan.
              </p>
            </div>
            <span className="badge badge-info">7 hari</span>
          </div>
          <div className="invite-link-row">
            <code>{inviteUrl}</code>
            <button
              className="btn btn-secondary btn-sm"
              type="button"
              onClick={() => navigator.clipboard?.writeText(inviteUrl)}
            >
              <Copy className="icon" aria-hidden="true" />
              Copy
            </button>
          </div>
        </section>
      ) : null}

      {inviteError ? <p className="form-error">{inviteError}</p> : null}

      <section className="stats-grid" aria-label="Teacher summary">
        <article className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Students</span>
            <span className="stat-icon">
              <UserPlus className="icon" aria-hidden="true" />
            </span>
          </div>
          <div className="stat-value">{teacher.students.length}</div>
        </article>
        <article className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Classes</span>
            <span className="stat-icon info">
              <CalendarDays className="icon" aria-hidden="true" />
            </span>
          </div>
          <div className="stat-value">{teacher.classes.length}</div>
        </article>
        <article className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Recent lessons</span>
            <span className="stat-icon gold">
              <CalendarDays className="icon" aria-hidden="true" />
            </span>
          </div>
          <div className="stat-value">{teacher.lessons.length}</div>
        </article>
        <article className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Joined</span>
            <span className="stat-icon">
              <Mail className="icon" aria-hidden="true" />
            </span>
          </div>
          <div className="stat-value stat-value-date">{teacher.joinedAt}</div>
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
                <strong>{teacher.email || '—'}</strong>
              </div>
              <div className="info-item">
                <span>Phone</span>
                <strong>{teacher.phone}</strong>
              </div>
              <div className="info-item">
                <span>Occupation</span>
                <strong>{teacher.userProfile?.occupation || '—'}</strong>
              </div>
              <div className="info-item">
                <span>Gender</span>
                <strong>{teacher.userProfile?.gender || '—'}</strong>
              </div>
              <div className="info-item">
                <span>Marital status</span>
                <strong>{teacher.userProfile?.maritalStatus || '—'}</strong>
              </div>
              <div className="info-item">
                <span>Legacy pay grade</span>
                <strong>{teacher.legacyPayGrade || '—'}</strong>
              </div>
              <div className="info-item">
                <span>Bank</span>
                <strong>{teacher.profile?.bankName || '—'}</strong>
              </div>
              <div className="info-item">
                <span>Bank account</span>
                <strong>{teacher.profile?.bankNo || '—'}</strong>
              </div>
              <div className="info-item info-item-wide">
                <span>Address</span>
                <strong>{teacher.userProfile?.address || '—'}</strong>
              </div>
            </div>
          ) : null}

          {tab === 'students' ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Mode</th>
                    <th>Status</th>
                    <th className="num">Available credit</th>
                    <th className="num">Balance credit</th>
                    <th>Phone</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {teacher.students.map((student) => {
                    const creditBalance =
                      student.status === 'inactive' ||
                      student.status === 'removed'
                        ? 0
                        : Number(student.creditBalance) || 0

                    return (
                      <tr key={student.uuid}>
                        <td>
                          <div className="cell-person">
                            <span className="avatar">ST</span>
                            <span className="cell-person-copy">
                              <span className="cell-person-name">
                                {student.name}
                              </span>
                              <span className="cell-person-meta">
                                {student.email || '—'}
                              </span>
                            </span>
                          </div>
                        </td>
                        <td>{student.mode.toUpperCase()}</td>
                        <td>
                          <span className="badge badge-neutral">
                            {student.status}
                          </span>
                        </td>
                        <td className="num">{Math.max(creditBalance, 0)}</td>
                        <td className="num">{creditBalance}</td>
                        <td>{student.phone}</td>
                        <td>
                          <div className="row-actions">
                            <Link
                              className="row-action"
                              to={`/credits?studentUuid=${student.uuid}`}
                            >
                              Key in credit
                            </Link>
                            <Link
                              className="row-action"
                              to={`/student/${student.uuid}`}
                            >
                              View →
                            </Link>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : null}

          {tab === 'schedule' ? (
            <div className="detail-section-stack">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Weekly schedule</h3>
                  <p className="card-subtitle">
                    {teacher.schedule.classSchedules.length} kelas dijadualkan
                  </p>
                </div>
                <Link
                  className="btn btn-secondary btn-sm"
                  to={`/teacher/${teacher.uuid}/schedule`}
                >
                  Open schedule
                </Link>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Day</th>
                      <th>Time</th>
                      <th>Student</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teacher.schedule.classSchedules.map((slot) => {
                      const student = teacher.students.find(
                        (row) => row.id === slot.studentId,
                      )
                      return (
                        <tr key={slot.id}>
                          <td className="day-capitalize">{slot.day}</td>
                          <td className="num">
                            {slot.startTime}–{slot.endTime}
                          </td>
                          <td>{student?.name ?? `Student #${slot.studentId}`}</td>
                          <td>
                            <span className="badge badge-success">
                              {slot.status}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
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
                  {teacher.lessons.map((lesson) => (
                    <tr key={lesson.uuid}>
                      <td className="num">{lesson.date}</td>
                      <td>{lesson.moduleName || '—'}</td>
                      <td>
                        <span className="badge badge-success">
                          {lesson.grade || '—'}
                        </span>
                      </td>
                      <td className="num">{lesson.credit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {tab === 'payouts' ? (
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
                  {teacher.payouts.map((payout) => (
                    <tr key={payout.uuid}>
                      <td className="num">{payout.periodMonth}</td>
                      <td className="num">{formatSen(payout.amountSen)}</td>
                      <td>
                        <span className="badge badge-neutral">
                          {payout.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {tab === 'terms' ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Term</th>
                    <th>Start month</th>
                    <th>Probation month</th>
                  </tr>
                </thead>
                <tbody>
                  {teacher.terms.map((term) => (
                    <tr key={term.id}>
                      <td>{termLabels[term.terma]}</td>
                      <td className="num">{term.startMonth}</td>
                      <td className="num">{term.probationMonth ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </section>
    </>
  )
}
