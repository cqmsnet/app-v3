import { Fragment, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  ChevronDown,
  ChevronRight,
  RefreshCw,
  Search,
} from 'lucide-react'
import { CarryForwardCard } from '../components/CarryForwardCard'
import type { SessionData } from '../lib/api'
import {
  getMonthlyCreditsReport,
  type MonthlyCreditsReport,
} from '../lib/credits'

function currentMonth() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .slice(0, 7)
}

function displayTeacherName(name: string) {
  return name.trim()
}

interface ActionStudent {
  studentUuid: string
  name: string
}

export function MonthlyCreditsPage() {
  const session = useOutletContext<SessionData>()
  const isTeacherMode = session.viewMode === 'teacher'
  const isAdmin =
    !isTeacherMode &&
    (session.roles.includes('super_admin') ||
      session.roles.includes('operations_admin'))

  const [periodMonth, setPeriodMonth] = useState(currentMonth())
  const [data, setData] = useState<MonthlyCreditsReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [teacherMenuOpen, setTeacherMenuOpen] = useState(false)
  const [activeTeacherIndex, setActiveTeacherIndex] = useState(-1)
  const searchBoxRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [expandedTeachers, setExpandedTeachers] = useState<Set<string>>(
    new Set(),
  )
  const [actionStudent, setActionStudent] = useState<ActionStudent | null>(
    null,
  )
  const [actionMessage, setActionMessage] = useState<string | null>(null)
  const isFutureMonth = periodMonth > currentMonth()

  const load = async (month: string, resetView = false) => {
    setLoading(true)
    setError(null)
    if (resetView) {
      setData(null)
      setExpandedTeachers(new Set())
      setActionStudent(null)
      setActionMessage(null)
      setTeacherMenuOpen(false)
      setActiveTeacherIndex(-1)
    }
    try {
      const report = await getMonthlyCreditsReport(month)
      setData(report)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Laporan kredit bulanan tidak dapat dimuatkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load(periodMonth, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodMonth])

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!searchBoxRef.current?.contains(event.target as Node)) {
        setTeacherMenuOpen(false)
        setActiveTeacherIndex(-1)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [])

  useEffect(() => {
    if (!teacherMenuOpen || activeTeacherIndex < 0) return
    document
      .getElementById(`monthly-teacher-option-${activeTeacherIndex}`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [activeTeacherIndex, teacherMenuOpen])

  const toggleTeacher = (teacherUuid: string) => {
    setExpandedTeachers((current) => {
      const next = new Set(current)
      if (next.has(teacherUuid)) next.delete(teacherUuid)
      else next.add(teacherUuid)
      return next
    })
  }

  const normalizedQuery = query.trim().toLowerCase()
  const filteredTeachers = (data?.teachers ?? []).filter((teacher) => {
    if (!normalizedQuery) return true
    return (
      teacher.teacherName.toLowerCase().includes(normalizedQuery) ||
      (teacher.teacherCode ?? '').toLowerCase().includes(normalizedQuery)
    )
  })

  const selectTeacher = (
    teacher: MonthlyCreditsReport['teachers'][number],
  ) => {
    setQuery(displayTeacherName(teacher.teacherName))
    setTeacherMenuOpen(false)
    setActiveTeacherIndex(-1)
    setActionStudent(null)
    setActionMessage(null)
    setExpandedTeachers((current) => {
      const next = new Set(current)
      next.add(teacher.teacherUuid)
      return next
    })
  }

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!teacherMenuOpen) {
        setTeacherMenuOpen(true)
        setActiveTeacherIndex(filteredTeachers.length > 0 ? 0 : -1)
        return
      }
      if (filteredTeachers.length === 0) return
      setActiveTeacherIndex((current) =>
        current < filteredTeachers.length - 1 ? current + 1 : 0,
      )
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (!teacherMenuOpen) {
        setTeacherMenuOpen(true)
        setActiveTeacherIndex(
          filteredTeachers.length > 0 ? filteredTeachers.length - 1 : -1,
        )
        return
      }
      if (filteredTeachers.length === 0) return
      setActiveTeacherIndex((current) =>
        current <= 0 ? filteredTeachers.length - 1 : current - 1,
      )
      return
    }

    if (event.key === 'Enter' && teacherMenuOpen) {
      const teacher = filteredTeachers[activeTeacherIndex]
      if (teacher) {
        event.preventDefault()
        selectTeacher(teacher)
      }
      return
    }

    if (event.key === 'Escape' && teacherMenuOpen) {
      event.preventDefault()
      setTeacherMenuOpen(false)
      setActiveTeacherIndex(-1)
      return
    }

    if (event.key === 'Tab') {
      setTeacherMenuOpen(false)
      setActiveTeacherIndex(-1)
    }
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <h2>Monthly credits</h2>
          <p>Laporan kredit bulanan mengikut guru dan pelajar.</p>
        </div>
        <div className="hero-actions">
          <button
            className="btn btn-secondary"
            type="button"
            disabled={loading}
            onClick={() => void load(periodMonth)}
          >
            <RefreshCw className="icon" aria-hidden="true" />
            Refresh
          </button>
        </div>
      </section>

      <section className="card filter-card">
        <div className="filter-bar">
          <div className="filter-field">
            <label htmlFor="monthly-credits-month">Month</label>
            <input
              className="input"
              id="monthly-credits-month"
              type="month"
              value={periodMonth}
              onChange={(event) => {
                if (event.target.value) setPeriodMonth(event.target.value)
              }}
            />
          </div>
          <div className="filter-field search-field">
            <label htmlFor="monthly-credits-search">Search teacher</label>
            <div className="teacher-combobox" ref={searchBoxRef}>
              <Search className="icon" aria-hidden="true" />
              <input
                ref={searchInputRef}
                className="input"
                id="monthly-credits-search"
                type="search"
                placeholder="Teacher name…"
                value={query}
                autoComplete="off"
                role="combobox"
                aria-expanded={teacherMenuOpen}
                aria-controls="monthly-teacher-options"
                aria-autocomplete="list"
                aria-activedescendant={
                  teacherMenuOpen && activeTeacherIndex >= 0
                    ? `monthly-teacher-option-${activeTeacherIndex}`
                    : undefined
                }
                onFocus={() => {
                  setTeacherMenuOpen(true)
                  setActiveTeacherIndex(-1)
                }}
                onClick={() => setTeacherMenuOpen(true)}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setTeacherMenuOpen(true)
                  setActiveTeacherIndex(-1)
                }}
                onKeyDown={handleSearchKeyDown}
              />
              <button
                className="teacher-combobox-toggle"
                type="button"
                tabIndex={-1}
                aria-label={
                  teacherMenuOpen ? 'Hide teacher list' : 'Show teacher list'
                }
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setTeacherMenuOpen((open) => !open)
                  setActiveTeacherIndex(-1)
                }}
              >
                <ChevronDown
                  className={`teacher-combobox-chevron${
                    teacherMenuOpen ? ' is-open' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {teacherMenuOpen ? (
                <div
                  className="teacher-combobox-menu"
                  id="monthly-teacher-options"
                  role="listbox"
                  aria-label="Teachers"
                >
                  {filteredTeachers.length > 0 ? (
                    filteredTeachers.map((teacher, index) => (
                      <button
                        key={teacher.teacherUuid}
                        id={`monthly-teacher-option-${index}`}
                        className={`teacher-combobox-option${
                          index === activeTeacherIndex ? ' is-active' : ''
                        }`}
                        type="button"
                        role="option"
                        aria-selected={index === activeTeacherIndex}
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={() => setActiveTeacherIndex(index)}
                        onClick={() => selectTeacher(teacher)}
                      >
                        <span className="teacher-combobox-option-name">
                          {displayTeacherName(teacher.teacherName)}
                        </span>
                        <span className="teacher-combobox-option-meta">
                          {teacher.teacherCode
                            ? `${teacher.teacherCode} · `
                            : ''}
                          {teacher.studentCount} students
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="teacher-combobox-empty">
                      {data
                        ? 'Tiada guru sepadan.'
                        : 'Memuatkan senarai guru…'}
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {!isAdmin ? (
        <p className="helper" style={{ marginTop: '12px' }}>
          Mod baca sahaja: tindakan carry-forward hanya boleh dilakukan oleh
          pentadbir.
        </p>
      ) : isFutureMonth ? (
        <p className="helper" style={{ marginTop: '12px' }}>
          Paparan bulan hadapan adalah rujukan sahaja. Carry-forward hanya
          boleh disahkan untuk bulan semasa atau bulan lalu.
        </p>
      ) : null}

      {actionMessage ? (
        <p className="helper" style={{ marginTop: '12px' }}>
          {actionMessage}
        </p>
      ) : null}

      {error ? (
        <p className="form-error" style={{ marginTop: '12px' }}>
          {error}
        </p>
      ) : null}

      {data ? (
        <p className="helper" style={{ margin: '12px 0' }}>
          {data.periodMonth} → {data.nextMonth} · {data.totals.students}{' '}
          pelajar · {data.totals.granted} diberi · {data.totals.carriedIn}{' '}
          dibawa masuk · {data.totals.used} digunakan ·{' '}
          {data.totals.unused} belum guna · {data.totals.carriedForward}{' '}
          dibawa ke hadapan
        </p>
      ) : null}

      <section className="card table-card">
        {loading && !data ? (
          <div className="table-empty">
            <p>Memuatkan laporan kredit bulanan…</p>
          </div>
        ) : !data ? (
          <div className="table-empty">
            <p>Laporan kredit bulanan tidak dapat dimuatkan.</p>
          </div>
        ) : filteredTeachers.length === 0 ? (
          <div className="table-empty">
            <p>Tiada guru sepadan untuk dipaparkan.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Teacher</th>
                  <th className="num">Students</th>
                  <th className="num">Granted</th>
                  <th className="num">Carried in</th>
                  <th className="num">Used</th>
                  <th className="num">Unused</th>
                  <th className="num">Carried forward</th>
                </tr>
              </thead>
              <tbody>
                {filteredTeachers.map((teacher) => {
                  const expanded = expandedTeachers.has(teacher.teacherUuid)
                  return (
                    <Fragment key={teacher.teacherUuid}>
                      <tr
                        onClick={() => toggleTeacher(teacher.teacherUuid)}
                        style={{ cursor: 'pointer' }}
                      >
                        <td>
                          <button
                            className="row-action"
                            type="button"
                            aria-expanded={expanded}
                            onClick={(event) => {
                              event.stopPropagation()
                              toggleTeacher(teacher.teacherUuid)
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              fontWeight: 600,
                            }}
                          >
                            {expanded ? (
                              <ChevronDown
                                className="icon"
                                aria-hidden="true"
                              />
                            ) : (
                              <ChevronRight
                                className="icon"
                                aria-hidden="true"
                              />
                            )}
                            <span>{teacher.teacherName}</span>
                          </button>
                          {teacher.teacherCode ? (
                            <span
                              className="helper"
                              style={{ marginLeft: '22px' }}
                            >
                              {teacher.teacherCode}
                            </span>
                          ) : null}
                        </td>
                        <td className="num">{teacher.studentCount}</td>
                        <td className="num">{teacher.granted}</td>
                        <td className="num">{teacher.carriedIn}</td>
                        <td className="num">{teacher.used}</td>
                        <td className="num">{teacher.unused}</td>
                        <td className="num">{teacher.carriedForward}</td>
                      </tr>

                      {expanded ? (
                        <tr>
                          <td
                            colSpan={7}
                            style={{
                              padding: '0 16px 16px',
                              background: 'rgba(0, 0, 0, 0.02)',
                            }}
                          >
                            <div
                              className="table-wrap"
                              style={{ marginTop: '10px' }}
                            >
                              <table className="data-table">
                                <thead>
                                  <tr>
                                    <th>Student</th>
                                    <th className="num">Granted</th>
                                    <th className="num">Carried in</th>
                                    <th className="num">Used</th>
                                    <th className="num">Unused</th>
                                    <th className="num">Carried forward</th>
                                    {isAdmin ? <th></th> : null}
                                  </tr>
                                </thead>
                                <tbody>
                                  {teacher.students.map((student) => {
                                    const actionOpen =
                                      actionStudent?.studentUuid ===
                                      student.studentUuid
                                    return (
                                      <Fragment key={student.studentUuid}>
                                        <tr>
                                          <td>
                                            <strong>{student.name}</strong>
                                            {student.status !== 'active' ? (
                                              <span className="helper">
                                                {' '}
                                                · {student.status}
                                              </span>
                                            ) : null}
                                            {student.carryForwardMessage ? (
                                              <p
                                                className="helper"
                                                style={{
                                                  margin: '4px 0 0',
                                                }}
                                              >
                                                {
                                                  student.carryForwardMessage
                                                }
                                              </p>
                                            ) : null}
                                          </td>
                                          <td className="num">
                                            {student.granted}
                                          </td>
                                          <td className="num">
                                            {student.carriedIn}
                                          </td>
                                          <td className="num">
                                            {student.used}
                                          </td>
                                          <td className="num">
                                            {student.unused}
                                          </td>
                                          <td className="num">
                                            {student.carriedForward}
                                          </td>
                                          {isAdmin ? (
                                            <td>
                                              {student.carryForwardConfirmed ? (
                                                <span className="helper">
                                                  Confirmed
                                                </span>
                                              ) : isFutureMonth ? (
                                                <span className="helper">
                                                  Future month
                                                </span>
                                              ) : student.status ===
                                                'active' ? (
                                                <button
                                                  className="row-action"
                                                  type="button"
                                                  onClick={() =>
                                                    setActionStudent(
                                                      actionOpen
                                                        ? null
                                                        : {
                                                            studentUuid:
                                                              student.studentUuid,
                                                            name: student.name,
                                                          },
                                                    )
                                                  }
                                                >
                                                  {actionOpen
                                                    ? 'Close'
                                                    : 'Carry forward'}
                                                </button>
                                              ) : (
                                                <span className="helper">
                                                  Inactive
                                                </span>
                                              )}
                                            </td>
                                          ) : null}
                                        </tr>

                                        {isAdmin && actionOpen ? (
                                          <tr>
                                            <td
                                              colSpan={isAdmin ? 7 : 6}
                                              style={{
                                                padding: '12px 0',
                                              }}
                                            >
                                              <CarryForwardCard
                                                key={`${student.studentUuid}-${data.periodMonth}`}
                                                presetStudent={{
                                                  uuid: student.studentUuid,
                                                  name: student.name,
                                                }}
                                                initialFromMonth={
                                                  data.periodMonth
                                                }
                                                lockFromMonth
                                                className="card card-pad"
                                                onConfirmed={(message) => {
                                                  setActionStudent(null)
                                                  setActionMessage(message)
                                                  void load(periodMonth)
                                                }}
                                              />
                                            </td>
                                          </tr>
                                        ) : null}
                                      </Fragment>
                                    )
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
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
