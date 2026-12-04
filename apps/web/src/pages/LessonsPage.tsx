import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  History,
  RefreshCw,
  Search,
} from 'lucide-react'
import { getClassOptions, type ClassOptions } from '../lib/classes'
import {
  getTodayClasses,
  type TodayClassItem,
  type TodayClassesResponse,
} from '../lib/lessons'

function formatDate(date: string) {
  return new Intl.DateTimeFormat('ms-MY', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${date}T00:00:00`))
}

function statusFor(row: TodayClassItem) {
  if (row.lessonUuid && row.lessonAttended === false) {
    return { label: 'Tidak Hadir', className: 'badge-warning' }
  }
  if (row.lessonUuid) {
    return { label: 'Selesai', className: 'badge-success' }
  }
  if (row.cancellationUuid) {
    return {
      label:
        row.cancellationStatus === 'rescheduled'
          ? 'Dijadual Semula'
          : 'Dibatalkan',
      className:
        row.cancellationStatus === 'rescheduled'
          ? 'badge-info'
          : 'badge-warning',
    }
  }
  return { label: 'Belum diskor', className: 'badge-neutral' }
}

export function LessonsPage() {
  const [data, setData] = useState<TodayClassesResponse | null>(null)
  const [options, setOptions] = useState<ClassOptions | null>(null)
  const [q, setQ] = useState('')
  const [teacherUuid, setTeacherUuid] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getClassOptions()
      .then(setOptions)
      .catch(() => setOptions(null))
  }, [])

  const load = async () => {
    setLoading(true)
    setError(null)

    try {
      setData(await getTodayClasses({ q, teacherUuid }))
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Kelas hari ini tidak dapat dimuatkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, teacherUuid])

  const summary = data?.summary
  const nonScoreable =
    data?.items.filter(
      (row) => row.cancellationUuid && !row.isRescheduled && !row.lessonUuid,
    ).length ?? 0
  const scoreable = summary ? summary.total - nonScoreable : 0
  const progress =
    summary && scoreable > 0
      ? Math.round((summary.scored / scoreable) * 100)
      : 0

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Today</span>
          <h2>Lessons</h2>
          <p>
            {data
              ? formatDate(data.date)
              : 'Kelas yang dijadualkan hari ini.'}
          </p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/lesson-history">
            <History className="icon" aria-hidden="true" />
            Lesson history
          </Link>
          <Link className="btn btn-secondary" to="/corrections">
            <ClipboardCheck className="icon" aria-hidden="true" />
            Corrections
          </Link>
          <button
            className="btn btn-secondary"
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

      <section className="report-summary" aria-label="Today's lesson summary">
        <div className="report-summary-item">
          <span>Scheduled today</span>
          <strong>{summary?.total ?? '—'}</strong>
        </div>
        <div className="report-summary-item">
          <span>Scored</span>
          <strong>{summary?.scored ?? '—'}</strong>
        </div>
        <div className="report-summary-item">
          <span>Pending</span>
          <strong>{summary?.pending ?? '—'}</strong>
        </div>
        <div className="report-summary-item">
          <span>Canceled / resched.</span>
          <strong>{summary ? nonScoreable : '—'}</strong>
        </div>
      </section>

      <section className="card card-pad">
        <div className="card-header">
          <div>
            <h3 className="card-title">Score progress</h3>
            <p className="card-subtitle">
              {summary
                ? `${summary.scored} daripada ${scoreable} kelas boleh diskor telah diskor`
                : 'Menunggu data…'}
            </p>
          </div>
          <span className="badge badge-info">{progress}%</span>
        </div>
        <div className="progress">
          <span style={{ width: `${progress}%` }} />
        </div>
      </section>

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Today's classes</h3>
            <p className="card-subtitle">
              {loading
                ? 'Memuatkan…'
                : `${data?.items.length ?? 0} kelas dijadualkan`}
            </p>
          </div>
          <span className="badge badge-neutral">
            <CalendarDays className="icon" aria-hidden="true" />
            {data?.date ?? '—'}
          </span>
        </div>

        <div className="filter-bar">
          <div className="filter-field search-field">
            <label htmlFor="today-search">Search</label>
            <Search className="icon" aria-hidden="true" />
            <input
              className="input"
              id="today-search"
              type="search"
              placeholder="Student, teacher or module…"
              value={q}
              onChange={(event) => setQ(event.target.value)}
            />
          </div>

          <div className="filter-field">
            <label htmlFor="today-teacher">Teacher</label>
            <select
              className="select"
              id="today-teacher"
              value={teacherUuid}
              onChange={(event) => setTeacherUuid(event.target.value)}
            >
              <option value="">All teachers</option>
              {options?.teachers.map((teacher) => (
                <option key={teacher.uuid} value={teacher.uuid}>
                  {teacher.code} · {teacher.name}
                </option>
              ))}
            </select>
          </div>

          <button
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={() => {
              setQ('')
              setTeacherUuid('')
            }}
          >
            Reset
          </button>
        </div>

        {loading ? (
          <div className="table-empty">
            <p>Memuatkan kelas hari ini…</p>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="table-empty">
            <p>Tiada kelas dijadualkan untuk hari ini.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Student</th>
                  <th>Teacher</th>
                  <th>Module</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => {
                  const status = statusFor(row)
                  return (
                    <tr key={row.scheduleUuid}>
                      <td className="num">
                        <span className="cell-time">
                          <Clock className="icon" aria-hidden="true" />
                          {row.startTime}–{row.endTime}
                        </span>
                      </td>
                      <td>
                        <div className="cell-person">
                          <span className="avatar">ST</span>
                          <span className="cell-person-copy">
                            <span className="cell-person-name">
                              {row.studentName}
                            </span>
                            <span className="cell-person-meta">
                              {row.studentMode.toUpperCase()}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td>
                        {row.teacherCode}
                        <span className="cell-person-meta">
                          {' '}
                          · {row.teacherName}
                        </span>
                      </td>
                      <td>
                        {row.moduleName || '—'}
                        {row.chapter ? (
                          <span className="cell-person-meta">
                            {' '}
                            · {row.chapter}
                          </span>
                        ) : null}
                      </td>
                      <td>
                        <span className={`badge ${status.className}`}>
                          {row.lessonUuid ? (
                            <CheckCircle2 className="icon" aria-hidden="true" />
                          ) : (
                            <BookOpen className="icon" aria-hidden="true" />
                          )}
                          {status.label}
                        </span>
                        {row.lessonGrade ? (
                          <span className="cell-person-meta">
                            {' '}
                            · {row.lessonGrade}
                          </span>
                        ) : null}
                        {row.isRescheduled && row.originalDate ? (
                          <span className="cell-person-meta">
                            {' '}
                            · Ganti {row.originalDate}
                          </span>
                        ) : null}
                      </td>
                      <td>
                        <div className="row-actions">
                          {row.lessonUuid ? (
                            <Link
                              className="row-action"
                              to={`/lesson-score?classUuid=${row.classUuid}&date=${data.date}`}
                            >
                              Edit score <span aria-hidden="true">→</span>
                            </Link>
                          ) : !row.cancellationUuid || row.isRescheduled ? (
                            <Link
                              className="row-action"
                              to={`/lesson-score?classUuid=${row.classUuid}&date=${data.date}`}
                            >
                              Score <span aria-hidden="true">→</span>
                            </Link>
                          ) : null}

                          {row.cancellationUuid ? (
                            <Link
                              className="row-action"
                              to={`/lessons/cancel?cancellationUuid=${row.cancellationUuid}`}
                            >
                              View cancellation
                            </Link>
                          ) : (
                            <Link
                              className="row-action"
                              to={`/lessons/cancel?classUuid=${row.classUuid}&date=${data.date}`}
                            >
                              Cancel
                            </Link>
                          )}

                          <Link
                            className="row-action"
                            to={`/classes/${row.classUuid}`}
                          >
                            View class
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
      </section>
    </>
  )
}
