import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  Printer,
  RefreshCw,
  Search,
} from 'lucide-react'
import {
  getPeopleClassReport,
  type PeopleClassReport,
} from '../lib/reports'

const studentStatusLabels: Record<string, string> = {
  active: 'Aktif',
  inactive: 'Tidak Aktif',
  removed: 'Dibuang',
  waiting: 'Menunggu',
}

const teacherStatusLabels: Record<string, string> = {
  active: 'Aktif',
  inactive: 'Tidak Aktif',
  probation: 'Probasi',
  terminated: 'Ditamatkan',
}

const classStatusLabels: Record<string, string> = {
  active: 'Aktif',
  rescheduled: 'Dijadual Semula',
  inactive: 'Tidak Aktif',
  removed: 'Tamat',
}

const modeLabels: Record<string, string> = {
  kbo: 'KBO',
  kbi: 'KBI',
  kbb: 'KBB',
}

const typeLabels: Record<string, string> = {
  teacher: 'Guru',
  supervisor: 'Penyelia',
}

const statusBadge: Record<string, string> = {
  active: 'badge-success',
  inactive: 'badge-warning',
  removed: 'badge-neutral',
  waiting: 'badge-info',
  probation: 'badge-info',
  terminated: 'badge-neutral',
  rescheduled: 'badge-info',
}

function DistributionCard({
  title,
  subtitle,
  rows,
}: {
  title: string
  subtitle: string
  rows: Array<{ key: string; label: string; count: number }>
}) {
  const max = Math.max(1, ...rows.map((row) => row.count))

  return (
    <article className="card card-pad span-3">
      <div className="card-header">
        <div>
          <h3 className="card-title">{title}</h3>
          <p className="card-subtitle">{subtitle}</p>
        </div>
      </div>
      <div className="teacher-progress">
        {rows.map((row) => (
          <div className="progress-row" key={row.key}>
            <div className="progress-row-head">
              <strong>{row.label}</strong>
              <span>{row.count}</span>
            </div>
            <div className="progress">
              <span style={{ width: `${(row.count / max) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </article>
  )
}

export function ReportsPage() {
  const [report, setReport] = useState<PeopleClassReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const data = await getPeopleClassReport()
      setReport(data)
      setError(null)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Laporan tidak dapat dimuatkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (loading && !report) {
    return (
      <section className="card card-pad">
        <p className="muted">Memuatkan laporan…</p>
      </section>
    )
  }

  if (error && !report) {
    return (
      <section className="card card-pad">
        <p className="form-error">{error}</p>
        <button className="btn btn-secondary" type="button" onClick={load}>
          <RefreshCw className="icon" aria-hidden="true" />
          Retry
        </button>
      </section>
    )
  }

  if (!report) return null

  const query = search.trim().toLowerCase()
  const workload = report.teacherWorkload.filter((row) =>
    `${row.code} ${row.name}`.toLowerCase().includes(query),
  )
  const moduleRows = [...report.classesByModule].sort(
    (a, b) => b.count - a.count,
  )
  const moduleTotal =
    moduleRows.reduce((total, row) => total + row.count, 0) || 1

  const healthRows = [
    {
      label: 'Active students without teacher',
      value: report.dataHealth.activeStudentsWithoutTeacher,
    },
    {
      label: 'Active students without class',
      value: report.dataHealth.activeStudentsWithoutClass,
    },
    {
      label: 'Students with multiple active classes',
      value: report.dataHealth.studentsWithMultipleActiveClasses,
    },
    {
      label: 'Active classes without schedule',
      value: report.dataHealth.activeClassesWithoutSchedule,
    },
  ]

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Reports</span>
          <h2>Reports</h2>
          <p>
            Ringkasan pelajar, guru, kelas dan liputan jadual untuk operasi
            harian.
          </p>
        </div>
        <div className="hero-actions">
          <button
            className="btn btn-secondary"
            type="button"
            onClick={() => window.print()}
          >
            <Printer className="icon" aria-hidden="true" />
            Print
          </button>
          <button
            className="btn btn-primary"
            type="button"
            disabled={loading}
            onClick={() => void load()}
          >
            <RefreshCw className="icon" aria-hidden="true" />
            {loading ? 'Memuatkan…' : 'Refresh'}
          </button>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="report-summary" aria-label="Report summary">
        <div className="report-summary-item">
          <span>Active students</span>
          <strong>{report.summary.activeStudents}</strong>
        </div>
        <div className="report-summary-item">
          <span>Active teachers</span>
          <strong>{report.summary.activeTeachers}</strong>
        </div>
        <div className="report-summary-item">
          <span>Active classes</span>
          <strong>{report.summary.activeClasses}</strong>
        </div>
        <div className="report-summary-item">
          <span>Booked slots</span>
          <strong>{report.summary.activeSchedules}</strong>
        </div>
      </section>

      <section className="grid-12 dashboard-lower">
        <DistributionCard
          title="Students by status"
          subtitle="Semua rekod pelajar"
          rows={report.studentsByStatus.map((row) => ({
            key: row.status,
            label: studentStatusLabels[row.status] ?? row.status,
            count: row.count,
          }))}
        />
        <DistributionCard
          title="Active students by mode"
          subtitle="KBO, KBI dan KBB"
          rows={report.studentsByMode.map((row) => ({
            key: row.mode,
            label: modeLabels[row.mode] ?? row.mode,
            count: row.count,
          }))}
        />
        <DistributionCard
          title="Classes by status"
          subtitle="Semua kelas dalam sistem"
          rows={report.classesByStatus.map((row) => ({
            key: row.status,
            label: classStatusLabels[row.status] ?? row.status,
            count: row.count,
          }))}
        />
        <DistributionCard
          title="Teachers by status"
          subtitle="Semua rekod guru"
          rows={report.teachersByStatus.map((row) => ({
            key: row.status,
            label: teacherStatusLabels[row.status] ?? row.status,
            count: row.count,
          }))}
        />
      </section>

      <section className="grid-12">
        <article className="card card-pad span-4">
          <div className="card-header">
            <div>
              <h3 className="card-title">Data health</h3>
              <p className="card-subtitle">Semakan integriti operasi</p>
            </div>
          </div>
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
        </article>

        <article className="card table-card span-8">
          <div className="card-header">
            <div>
              <h3 className="card-title">Active classes by module</h3>
              <p className="card-subtitle">Taburan kelas aktif mengikut modul</p>
            </div>
            <span className="badge badge-neutral">
              {report.summary.activeClasses} aktif
            </span>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Module</th>
                  <th>Active classes</th>
                  <th>Share</th>
                </tr>
              </thead>
              <tbody>
                {moduleRows.map((row) => (
                  <tr key={row.moduleId ?? 'none'}>
                    <td>{row.moduleName ?? 'Tiada modul'}</td>
                    <td className="num">{row.count}</td>
                    <td>
                      <div className="progress">
                        <span
                          style={{
                            width: `${(row.count / moduleTotal) * 100}%`,
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </section>

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Teacher workload</h3>
            <p className="card-subtitle">
              Pelajar aktif, kelas aktif dan slot mingguan
            </p>
          </div>
          <span className="report-meta">
            <span>{workload.length} guru</span>
            <span className="dot" />
            <span>
              Dikemas kini{' '}
              {new Date(report.generatedAt).toLocaleString('ms-MY')}
            </span>
          </span>
        </div>

        <div className="filter-bar">
          <div className="filter-field search-field">
            <label htmlFor="report-teacher-search">Search</label>
            <Search className="icon" aria-hidden="true" />
            <input
              className="input"
              id="report-teacher-search"
              type="search"
              placeholder="Teacher name or code…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <button
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={() => setSearch('')}
          >
            Reset
          </button>
        </div>

        {workload.length === 0 ? (
          <div className="table-empty">
            <p>Tiada guru sepadan dengan carian ini.</p>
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
                  <th>Active students</th>
                  <th>Active classes</th>
                  <th>Booked slots</th>
                </tr>
              </thead>
              <tbody>
                {workload.map((row) => (
                  <tr key={row.uuid}>
                    <td>{row.code}</td>
                    <td>{row.name}</td>
                    <td>{typeLabels[row.type] ?? row.type}</td>
                    <td>
                      <span
                        className={`badge ${
                          statusBadge[row.status] ?? 'badge-neutral'
                        }`}
                      >
                        {teacherStatusLabels[row.status] ?? row.status}
                      </span>
                    </td>
                    <td className="num">{row.activeStudents}</td>
                    <td className="num">{row.activeClasses}</td>
                    <td className="num">{row.bookedSlots}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Active classes without schedule</h3>
            <p className="card-subtitle">
              Kelas aktif yang belum mempunyai slot mingguan
            </p>
          </div>
          <span
            className={`badge ${
              report.unscheduledClasses.length === 0
                ? 'badge-success'
                : 'badge-warning'
            }`}
          >
            {report.unscheduledClasses.length} kelas
          </span>
        </div>

        {report.unscheduledClasses.length === 0 ? (
          <div className="table-empty">
            <p>Semua kelas aktif mempunyai slot mingguan.</p>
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
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {report.unscheduledClasses.map((row) => (
                  <tr key={row.uuid}>
                    <td>{row.studentName}</td>
                    <td>
                      {row.teacherCode} · {row.teacherName}
                    </td>
                    <td>{row.moduleName ?? '—'}</td>
                    <td className="num">{row.startedAt}</td>
                    <td>
                      <Link
                        className="row-action"
                        to={`/classes/${row.uuid}`}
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
      </section>
    </>
  )
}
