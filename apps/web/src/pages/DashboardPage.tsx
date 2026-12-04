import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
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
  const firstName = session.user.name.split(/\s+/)[0] ?? session.user.name
  const [health, setHealth] = useState<HealthState>({ status: 'loading' })
  const [report, setReport] = useState<DashboardKpis | null>(null)
  const [reportError, setReportError] = useState(false)

  useEffect(() => {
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
  }, [])

  const today = new Intl.DateTimeFormat('ms-MY', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date())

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
        {
          label: 'Pending payout approvals',
          value: report.payouts.pendingApprovals,
        },
        {
          label: 'Failed notifications',
          value: report.notifications.failed,
        },
      ]
    : []

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">{today}</span>
          <h2>Selamat datang, {firstName}.</h2>
          <p>Pantau pelajar, guru, kelas dan jadual dalam satu pandangan.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/reports">
            <BarChart3 className="icon" aria-hidden="true" />
            View reports
          </Link>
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
            <span>{report ? `${report.invoices.issued} invoices` : 'Data langsung'}</span>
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
      </section>

      <section className="report-summary" aria-label="Operations KPIs">
        <div className="report-summary-item">
          <span>Active classes</span>
          <strong>{report ? report.people.summary.activeClasses : '—'}</strong>
        </div>
        <div className="report-summary-item">
          <span>Cancellations</span>
          <strong>{report ? report.cancellations : '—'}</strong>
        </div>
        <div className="report-summary-item">
          <span>Credit granted</span>
          <strong>{report ? report.credits.granted : '—'}</strong>
        </div>
        <div className="report-summary-item">
          <span>Credit used</span>
          <strong>{report ? report.credits.used : '—'}</strong>
        </div>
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

          {report ? (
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
