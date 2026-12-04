import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BarChart3, Download, RefreshCw } from 'lucide-react'
import {
  getOperationalReport,
  type OperationalReport,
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

export function OperationalReportPage() {
  const [searchParams] = useSearchParams()
  const [periodMonth, setPeriodMonth] = useState(
    searchParams.get('periodMonth') ?? currentMonth(),
  )
  const [data, setData] = useState<OperationalReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await getOperationalReport(periodMonth))
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Laporan operasi tidak dapat dimuatkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodMonth])

  const attendanceRate =
    data && data.lessons.total > 0
      ? Math.round((data.lessons.attended / data.lessons.total) * 1000) / 10
      : 0

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Reports</span>
          <h2>Operational report</h2>
          <p>Pelajar, guru, kelas, kehadiran dan liputan skor bulanan.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/reports/finance">
            <BarChart3 className="icon" aria-hidden="true" />
            Finance report
          </Link>
          <a
            className="btn btn-secondary"
            href={`/api/v1/reports/operations/export?periodMonth=${periodMonth}`}
          >
            <Download className="icon" aria-hidden="true" />
            Export CSV
          </a>
          <button
            className="btn btn-primary"
            type="button"
            disabled={loading}
            onClick={() => void load()}
          >
            <RefreshCw className="icon" aria-hidden="true" />
            Refresh
          </button>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Report period</h3>
            <p className="card-subtitle">Pilih bulan laporan operasi.</p>
          </div>
        </div>
        <div className="filter-bar">
          <div className="filter-field">
            <label htmlFor="operations-month">Month</label>
            <input
              className="input"
              id="operations-month"
              type="month"
              value={periodMonth}
              onChange={(event) => setPeriodMonth(event.target.value)}
            />
          </div>
        </div>
      </section>

      {loading && !data ? (
        <section className="card card-pad">
          <p className="muted">Memuatkan laporan operasi…</p>
        </section>
      ) : null}

      {data ? (
        <>
          <section className="report-summary">
            <div className="report-summary-item">
              <span>Active students</span>
              <strong>{data.people.summary.activeStudents}</strong>
            </div>
            <div className="report-summary-item">
              <span>Lessons</span>
              <strong>{data.lessons.total}</strong>
            </div>
            <div className="report-summary-item">
              <span>Attendance</span>
              <strong>{attendanceRate}%</strong>
            </div>
            <div className="report-summary-item">
              <span>Credit used</span>
              <strong>{data.lessons.credit}</strong>
            </div>
          </section>

          <section className="grid-12">
            <article className="card table-card span-6">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Teacher activity</h3>
                  <p className="card-subtitle">Lessons and credit this month</p>
                </div>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Teacher</th>
                      <th>Lessons</th>
                      <th>Credit</th>
                      <th>Last lesson</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.teacherActivity.length === 0 ? (
                      <tr>
                        <td colSpan={4}>Tiada aktiviti pelajaran.</td>
                      </tr>
                    ) : (
                      data.teacherActivity.map((row) => (
                        <tr key={row.teacherUuid}>
                          <td>
                            {row.teacherCode}
                            <span className="cell-person-meta">
                              {' '}
                              · {row.teacherName}
                            </span>
                          </td>
                          <td className="num">{row.lessonCount}</td>
                          <td className="num">{row.credit}</td>
                          <td className="num">{row.lastLessonDate ?? '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="card table-card span-6">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Students by package</h3>
                  <p className="card-subtitle">Active students</p>
                </div>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Package</th>
                      <th>Students</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.packages.length === 0 ? (
                      <tr>
                        <td colSpan={2}>Tiada pakej aktif.</td>
                      </tr>
                    ) : (
                      data.packages.map((row) => (
                        <tr key={row.packageCode}>
                          <td>
                            {row.packageCode}
                            <span className="cell-person-meta">
                              {' '}
                              · {row.packageName}
                            </span>
                          </td>
                          <td className="num">{row.count}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </article>
          </section>

          <section className="grid-12">
            <article className="card table-card span-6">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Attendance and grades</h3>
                  <p className="card-subtitle">Lesson outcomes this month</p>
                </div>
              </div>
              <div className="summary-list">
                <div className="summary-row">
                  <span>Attended</span>
                  <strong>{data.lessons.attended}</strong>
                </div>
                <div className="summary-row">
                  <span>Absent</span>
                  <strong>{data.lessons.absent}</strong>
                </div>
                {data.lessons.grades.map((row) => (
                  <div className="summary-row" key={row.grade ?? 'none'}>
                    <span>Grade {row.grade ?? '—'}</span>
                    <strong>{row.count}</strong>
                  </div>
                ))}
              </div>
            </article>

            <article className="card table-card span-6">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Cancellations</h3>
                  <p className="card-subtitle">By source and status</p>
                </div>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Canceled by</th>
                      <th>Status</th>
                      <th>Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.cancellations.length === 0 ? (
                      <tr>
                        <td colSpan={3}>Tiada pembatalan.</td>
                      </tr>
                    ) : (
                      data.cancellations.map((row) => (
                        <tr key={`${row.canceledBy}:${row.status}`}>
                          <td>{row.canceledBy}</td>
                          <td>{row.status}</td>
                          <td className="num">{row.count}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </article>
          </section>

          <section className="card table-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Active classes without lesson</h3>
                <p className="card-subtitle">
                  Missing score candidates for this month
                </p>
              </div>
              <span className="badge badge-warning">
                {data.missingScores.length}
              </span>
            </div>
            {data.missingScores.length === 0 ? (
              <div className="table-empty">
                <p>Semua kelas aktif mempunyai rekod pelajaran.</p>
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
                    {data.missingScores.map((row) => (
                      <tr key={row.classUuid}>
                        <td>{row.studentName}</td>
                        <td>
                          {row.teacherCode} · {row.teacherName}
                        </td>
                        <td>{row.moduleName ?? '—'}</td>
                        <td className="num">{row.startedAt}</td>
                        <td>
                          <Link
                            className="row-action"
                            to={`/classes/${row.classUuid}`}
                          >
                            View class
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
      ) : null}
    </>
  )
}
