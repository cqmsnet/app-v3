import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, ClipboardCheck, Search } from 'lucide-react'
import { getClassOptions, type ClassOptions } from '../lib/classes'
import {
  listLessons,
  type LessonListItem,
  type LessonListResponse,
} from '../lib/lessons'

const gradeBadge: Record<string, string> = {
  A: 'badge-success',
  B: 'badge-info',
  C: 'badge-warning',
}

export function LessonHistoryPage() {
  const [items, setItems] = useState<LessonListItem[]>([])
  const [summary, setSummary] = useState<LessonListResponse['summary'] | null>(
    null,
  )
  const [options, setOptions] = useState<ClassOptions | null>(null)
  const [q, setQ] = useState('')
  const [teacherUuid, setTeacherUuid] = useState('')
  const [month, setMonth] = useState('')
  const [grade, setGrade] = useState('')
  const [attended, setAttended] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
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
      const result = await listLessons({
        q,
        teacherUuid,
        month,
        grade,
        attended,
        page,
        perPage: 30,
      })
      setItems(result.items)
      setSummary(result.summary)
      setTotal(result.pagination.total)
      setTotalPages(result.pagination.totalPages)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Sejarah pelajaran tidak dapat dimuatkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, teacherUuid, month, grade, attended, page])

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Lessons</span>
          <h2>Lesson history</h2>
          <p>Semak rekod pelajaran, kehadiran, gred dan penggunaan kredit.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/lessons">
            <BookOpen className="icon" aria-hidden="true" />
            Today's classes
          </Link>
          <Link className="btn btn-secondary" to="/corrections">
            <ClipboardCheck className="icon" aria-hidden="true" />
            Corrections
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="report-summary" aria-label="Lesson summary">
        <div className="report-summary-item">
          <span>Lessons</span>
          <strong>{summary?.total ?? '—'}</strong>
        </div>
        <div className="report-summary-item">
          <span>Attended</span>
          <strong>{summary?.attended ?? '—'}</strong>
        </div>
        <div className="report-summary-item">
          <span>Absent</span>
          <strong>{summary?.absent ?? '—'}</strong>
        </div>
        <div className="report-summary-item">
          <span>Credit used</span>
          <strong>{summary?.credit ?? '—'}</strong>
        </div>
      </section>

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Lesson records</h3>
            <p className="card-subtitle">
              {loading ? 'Memuatkan…' : `${total} pelajaran ditemui`}
            </p>
          </div>
          <span className="report-meta">
            <span>Grade A: {summary?.gradeA ?? 0}</span>
            <span className="dot" />
            <span>B: {summary?.gradeB ?? 0}</span>
            <span className="dot" />
            <span>C: {summary?.gradeC ?? 0}</span>
          </span>
        </div>

        <div className="filter-bar">
          <div className="filter-field search-field">
            <label htmlFor="history-search">Search</label>
            <Search className="icon" aria-hidden="true" />
            <input
              className="input"
              id="history-search"
              type="search"
              placeholder="Student, teacher or module…"
              value={q}
              onChange={(event) => {
                setQ(event.target.value)
                setPage(1)
              }}
            />
          </div>

          <div className="filter-field">
            <label htmlFor="history-month">Month</label>
            <input
              className="input"
              id="history-month"
              type="month"
              value={month}
              onChange={(event) => {
                setMonth(event.target.value)
                setPage(1)
              }}
            />
          </div>

          <div className="filter-field">
            <label htmlFor="history-teacher">Teacher</label>
            <select
              className="select"
              id="history-teacher"
              value={teacherUuid}
              onChange={(event) => {
                setTeacherUuid(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All teachers</option>
              {options?.teachers.map((teacher) => (
                <option key={teacher.uuid} value={teacher.uuid}>
                  {teacher.code} · {teacher.name}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-field">
            <label htmlFor="history-grade">Grade</label>
            <select
              className="select"
              id="history-grade"
              value={grade}
              onChange={(event) => {
                setGrade(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All grades</option>
              <option value="A">A</option>
              <option value="B">B</option>
              <option value="C">C</option>
            </select>
          </div>

          <div className="filter-field">
            <label htmlFor="history-attended">Attendance</label>
            <select
              className="select"
              id="history-attended"
              value={attended}
              onChange={(event) => {
                setAttended(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All</option>
              <option value="true">Present</option>
              <option value="false">Absent</option>
            </select>
          </div>

          <button
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={() => {
              setQ('')
              setTeacherUuid('')
              setMonth('')
              setGrade('')
              setAttended('')
              setPage(1)
            }}
          >
            Reset
          </button>
        </div>

        {loading ? (
          <div className="table-empty">
            <p>Memuatkan sejarah pelajaran…</p>
          </div>
        ) : items.length === 0 ? (
          <div className="table-empty">
            <p>Tiada pelajaran sepadan dengan penapis ini.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Student</th>
                  <th>Teacher</th>
                  <th>Module / page</th>
                  <th>Attendance</th>
                  <th>Grade</th>
                  <th>Credit</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.uuid}>
                    <td className="num">
                      {row.date}
                      {row.timeStart ? (
                        <span className="cell-person-meta">
                          {' '}
                          · {row.timeStart}
                          {row.timeEnd ? `–${row.timeEnd}` : ''}
                        </span>
                      ) : null}
                    </td>
                    <td>{row.studentName}</td>
                    <td>{row.teacherCode}</td>
                    <td>
                      {row.moduleName || '—'}
                      {row.pageFrom != null ? (
                        <span className="cell-person-meta">
                          {' '}
                          · p. {row.pageFrom}
                          {row.pageTo != null ? `–${row.pageTo}` : ''}
                        </span>
                      ) : null}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          row.attended ? 'badge-success' : 'badge-warning'
                        }`}
                      >
                        {row.attended ? 'Hadir' : 'Tidak Hadir'}
                      </span>
                    </td>
                    <td>
                      {row.grade ? (
                        <span
                          className={`badge ${
                            gradeBadge[row.grade] ?? 'badge-neutral'
                          }`}
                        >
                          {row.grade}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="num">{row.credit}</td>
                    <td>
                      <Link
                        className="row-action"
                        to={`/lessons/${row.uuid}`}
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

        {!loading && items.length > 0 ? (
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
    </>
  )
}
