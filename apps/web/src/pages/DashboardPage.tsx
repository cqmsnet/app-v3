import { useEffect, useState } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router-dom'
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  CreditCard,
  Receipt,
  Users,
} from 'lucide-react'
import { getHealth, type HealthResponse, type SessionData } from '../lib/api'
import { setViewMode, useTeacherMode } from '../lib/viewMode'
import {
  getDashboardKpis,
  type DashboardKpis,
} from '../lib/reports'

function currentMonth() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .slice(0, 7)
}

function formatSen(sen: number) {
  return `RM ${(sen / 100).toLocaleString('en-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

type HealthState =
  | { status: 'loading' }
  | { status: 'ok'; data: HealthResponse }
  | { status: 'down' }

export function DashboardPage() {
  const session = useOutletContext<SessionData>()
  const navigate = useNavigate()
  const firstName = session.user.name.split(/\s+/)[0] ?? session.user.name
  const isTeacherMode = useTeacherMode(session)
  const canSwitchMode =
    session.roles.includes('supervisor') &&
    session.roles.includes('teacher') &&
    !session.roles.includes('super_admin') &&
    !session.roles.includes('operations_admin') &&
    Boolean(session.teacherUuid)
  const isSupervisor =
    session.roles.includes('supervisor') &&
    !session.roles.includes('super_admin') &&
    !session.roles.includes('operations_admin')
  const [health, setHealth] = useState<HealthState>({ status: 'loading' })
  const [report, setReport] = useState<DashboardKpis | null>(null)
  const [reportError, setReportError] = useState(false)

  useEffect(() => {
    if (isTeacherMode) return
    let active = true

    getHealth()
      .then((data) => {
        if (active) setHealth({ status: 'ok', data })
      })
      .catch(() => {
        if (active) setHealth({ status: 'down' })
      })

    getDashboardKpis(currentMonth())
      .then((data) => {
        if (active) setReport(data)
      })
      .catch(() => {
        if (active) setReportError(true)
      })

    return () => {
      active = false
    }
  }, [isTeacherMode])

  const today = new Intl.DateTimeFormat('ms-MY', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date())

  if (isTeacherMode) {
    return (
      <>
        <section className="hero-row">
          <div>
            <h2>Selamat datang, {firstName}.</h2>
            <p>Mod Guru — lihat pelajar dan kelas anda sahaja.</p>
          </div>
          <div className="hero-actions">
            {canSwitchMode ? (
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() => {
                  setViewMode('supervisor')
                  navigate('/dashboard')
                }}
              >
                Tukar ke Penyelia
              </button>
            ) : null}
          </div>
        </section>

        <section className="grid-12">
          <article className="card card-pad span-6">
            <div className="card-header">
              <div>
                <h3 className="card-title">Pelajar saya</h3>
                <p className="card-subtitle">
                  Senarai pelajar di bawah bimbingan anda.
                </p>
              </div>
              <Users className="icon" aria-hidden="true" />
            </div>
            <Link className="btn btn-primary" to="/students">
              Lihat pelajar saya
            </Link>
          </article>
          <article className="card card-pad span-6">
            <div className="card-header">
              <div>
                <h3 className="card-title">Kelas hari ini</h3>
                <p className="card-subtitle">
                  Kelas anda yang dijadualkan hari ini.
                </p>
              </div>
              <BookOpen className="icon" aria-hidden="true" />
            </div>
            <Link className="btn btn-secondary" to="/lessons">
              Buka kelas hari ini
            </Link>
          </article>
          <article className="card card-pad span-6">
            <div className="card-header">
              <div>
                <h3 className="card-title">Lesson score</h3>
                <p className="card-subtitle">
                  Masukkan skor pelajaran untuk pelajar anda.
                </p>
              </div>
              <CheckCircle2 className="icon" aria-hidden="true" />
            </div>
            <Link className="btn btn-secondary" to="/lesson/score">
              Buka lesson score
            </Link>
          </article>
          <article className="card card-pad span-6">
            <div className="card-header">
              <div>
                <h3 className="card-title">My payouts</h3>
                <p className="card-subtitle">Sejarah payout anda sendiri.</p>
              </div>
              <BarChart3 className="icon" aria-hidden="true" />
            </div>
            <Link className="btn btn-secondary" to="/my-payouts">
              Lihat payout
            </Link>
          </article>
          <article className="card card-pad span-6">
            <div className="card-header">
              <div>
                <h3 className="card-title">Panduan Guru</h3>
                <p className="card-subtitle">
                  Video dan PDF cara menggunakan CQMS.
                </p>
              </div>
              <BookOpen className="icon" aria-hidden="true" />
            </div>
            <Link className="btn btn-secondary" to="/tutorials/guru">
              Buka panduan
            </Link>
          </article>
        </section>
      </>
    )
  }

  const healthRows = report
    ? [
        {
          label: 'Active students without teacher',
          value: report.people.dataHealth.activeStudentsWithoutTeacher,
        },
        {
          label: 'Active students without class',
          value: report.people.dataHealth.activeStudentsWithoutClass,
        },
        {
          label: 'Students with multiple active classes',
          value: report.people.dataHealth.studentsWithMultipleActiveClasses,
        },
        {
          label: 'Active classes without schedule',
          value: report.people.dataHealth.activeClassesWithoutSchedule,
        },
        ...(isSupervisor
          ? []
          : [
              {
                label: 'Pending payout approvals',
                value: report.payouts.pendingApprovals,
              },
              {
                label: 'Failed notifications',
                value: report.notifications.failed,
              },
            ]),
      ]
    : []

  return (
    <>
      <section className="hero-row">
        <div>
          <h2>Selamat datang, {firstName}.</h2>
          <p>Pantau pelajar, guru, kelas dan jadual dalam satu pandangan.</p>
        </div>
        <div className="hero-actions">
          {canSwitchMode ? (
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => {
                setViewMode('teacher')
                navigate('/students')
              }}
            >
              <Users className="icon" aria-hidden="true" />
              Masuk sebagai Guru
            </button>
          ) : null}
          {!isSupervisor ? (
            <Link className="btn btn-secondary" to="/reports">
              <BarChart3 className="icon" aria-hidden="true" />
              View reports
            </Link>
          ) : null}
          <Link className="btn btn-primary" to="/students">
            <Users className="icon" aria-hidden="true" />
            Register student
          </Link>
        </div>
      </section>

      <section className="stats-grid" aria-label="Key metrics">
        <article className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Active students</span>
            <span className="stat-icon">
              <Users className="icon" aria-hidden="true" />
            </span>
          </div>
          <div className="stat-value">{report ? report.students.active : '—'}</div>
          <div className="stat-meta">
            <span>{report ? `${report.students.newThisMonth} new this month` : 'Data langsung'}</span>
          </div>
        </article>

        <article className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Lessons this month</span>
            <span className="stat-icon info">
              <BookOpen className="icon" aria-hidden="true" />
            </span>
          </div>
          <div className="stat-value">{report ? report.lessons.total : '—'}</div>
          <div className="stat-meta">
            <span>
              {report
                ? `${report.lessons.attendanceRate}% attendance`
                : 'Data langsung'}
            </span>
          </div>
        </article>

        {!isSupervisor ? (
          <>
            <article className="stat-card">
              <div className="stat-top">
                <span className="stat-label">Collected</span>
                <span className="stat-icon gold">
                  <CreditCard className="icon" aria-hidden="true" />
                </span>
              </div>
              <div className="stat-value">
                {report ? formatSen(report.payments.collectedSen) : '—'}
              </div>
              <div className="stat-meta">
                <span>
                  {report ? `${report.invoices.issued} invoices` : 'Data langsung'}
                </span>
              </div>
            </article>

            <article className="stat-card">
              <div className="stat-top">
                <span className="stat-label">Outstanding</span>
                <span className="stat-icon danger">
                  <Receipt className="icon" aria-hidden="true" />
                </span>
              </div>
              <div className="stat-value">
                {report ? formatSen(report.payments.outstandingSen) : '—'}
              </div>
              <div className="stat-meta">
                <span>Data langsung</span>
              </div>
            </article>
          </>
        ) : null}
      </section>

      <section className="grid-12">
        <article className="card card-pad span-8">
          <div className="card-header">
            <div>
              <h3 className="card-title">Data health</h3>
              <p className="card-subtitle">
                Semakan integriti pelajar, kelas dan jadual
              </p>
            </div>
            <span className="badge badge-info">Langsung</span>
          </div>

          {report ? (
            <div className="summary-list">
              {healthRows.map((row) => {
                const clear = row.value === 0
                return (
                  <div className="summary-row" key={row.label}>
                    <span>{row.label}</span>
                    <strong>
                      <span
                        className={`badge ${
                          clear ? 'badge-success' : 'badge-warning'
                        }`}
                      >
                        {clear ? (
                          <CheckCircle2 className="icon" aria-hidden="true" />
                        ) : (
                          <AlertTriangle className="icon" aria-hidden="true" />
                        )}
                        {clear ? 'Bersih' : `${row.value} perlu semakan`}
                      </span>
                    </strong>
                  </div>
                )
              })}
            </div>
          ) : reportError ? (
            <p className="card-subtitle">
              Laporan tidak tersedia untuk peranan anda.
            </p>
          ) : (
            <p className="muted">Memuatkan data operasi…</p>
          )}

          {report && !isSupervisor ? (
            <div className="hero-actions" style={{ marginTop: '16px' }}>
              <Link className="btn btn-secondary btn-sm" to="/reports">
                Open reports
              </Link>
            </div>
          ) : null}
        </article>

        <article className="card card-pad span-4">
          <div className="card-header">
            <div>
              <h3 className="card-title">API health</h3>
              <p className="card-subtitle">Sambungan Worker API</p>
            </div>
          </div>

          {health.status === 'ok' ? (
            <>
              <span className="badge badge-success">Bersambung</span>
              <div className="summary-list" style={{ marginTop: '14px' }}>
                <div className="summary-row">
                  <span>Service</span>
                  <strong>{health.data.service}</strong>
                </div>
                <div className="summary-row">
                  <span>Version</span>
                  <strong>{health.data.version}</strong>
                </div>
                <div className="summary-row">
                  <span>Environment</span>
                  <strong>{health.data.environment}</strong>
                </div>
                <div className="summary-row">
                  <span>Database</span>
                  <strong>{health.data.database}</strong>
                </div>
              </div>
            </>
          ) : health.status === 'down' ? (
            <>
              <span className="badge badge-danger">Tidak bersambung</span>
              <p className="card-subtitle" style={{ marginTop: '12px' }}>
                Jalankan `npm run dev:api` untuk memulakan Worker API.
              </p>
            </>
          ) : (
            <>
              <span className="badge badge-neutral">Menyemak…</span>
              <p className="card-subtitle" style={{ marginTop: '12px' }}>
                Menyemak sambungan API.
              </p>
            </>
          )}
        </article>
      </section>
    </>
  )
}
