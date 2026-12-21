import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  CalendarX2,
  Check,
  ClipboardList,
  Info,
  Loader2,
  Save,
  Search,
  ShieldAlert,
} from 'lucide-react'
import type { SessionData } from '../lib/api'
import { useTeacherMode } from '../lib/viewMode'
import {
  createLesson,
  getLessonClassOptions,
  getLessonPrefill,
  updateLesson,
  type LessonClassOption,
  type LessonFormInput,
  type LessonPrefill,
} from '../lib/lessons'
import { createCorrectionRequest } from '../lib/corrections'

type Grade = 'A' | 'B' | 'C'

function todayInMalaysia() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function parseChecklist(raw: string | null) {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, string>
    }
  } catch {
    return {}
  }
  return {}
}

function normalizeTime(value: string | null | undefined) {
  return value ? value.slice(0, 5) : ''
}

export function LessonScorePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const classUuid = searchParams.get('classUuid') ?? ''
  const date = searchParams.get('date') ?? todayInMalaysia()

  const [classOptions, setClassOptions] = useState<LessonClassOption[]>([])
  const [selectedClass, setSelectedClass] = useState('')
  const session = useOutletContext<SessionData>()
  const isTeacherMode = useTeacherMode(session)
  const today = todayInMalaysia()
  const isPastMonth = isTeacherMode && date.slice(0, 7) !== today.slice(0, 7)
  const [teacherFilter, setTeacherFilter] = useState(
    session.teacherUuid ?? '',
  )
  const [classSearch, setClassSearch] = useState('')
  const [selectedDate, setSelectedDate] = useState(date)
  const [prefill, setPrefill] = useState<LessonPrefill | null>(null)
  const [loading, setLoading] = useState(Boolean(classUuid))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [attended, setAttended] = useState(true)
  const [absentReason, setAbsentReason] = useState('')
  const [timeStart, setTimeStart] = useState('')
  const [timeEnd, setTimeEnd] = useState('')
  const [credit, setCredit] = useState('1')
  const [moduleName, setModuleName] = useState('')
  const [chapter, setChapter] = useState('')
  const [pageFrom, setPageFrom] = useState('')
  const [pageTo, setPageTo] = useState('')
  const [grade, setGrade] = useState<Grade>('A')
  const [remarks, setRemarks] = useState('')
  const [correctionReason, setCorrectionReason] = useState('')
  const [checks, setChecks] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (classUuid) return
    getLessonClassOptions()
      .then((rows) => {
        setClassOptions(rows)
      })
      .catch((requestError) => {
        setClassOptions([])
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'Pilihan kelas tidak dapat dimuatkan.',
        )
      })
  }, [classUuid])

  useEffect(() => {
    if (!classUuid) {
      setLoading(false)
      return
    }

    let active = true
    setLoading(true)
    setError(null)

    getLessonPrefill({ classUuid, date })
      .then((data) => {
        if (!active) return
        setPrefill(data)
        const existing = data.existingLesson
        setAttended(existing?.attended ?? true)
        setAbsentReason(existing?.absentReason ?? '')
        setTimeStart(
          normalizeTime(existing?.timeStart ?? data.suggested.timeStart),
        )
        setTimeEnd(
          normalizeTime(existing?.timeEnd ?? data.suggested.timeEnd),
        )
        setCredit(String(existing?.credit ?? data.suggested.credit ?? 1))
        setModuleName(
          existing?.moduleName ?? data.suggested.moduleName ?? '',
        )
        setChapter(existing?.chapter ?? data.suggested.chapter ?? '')
        setPageFrom(
          existing?.pageFrom != null
            ? String(existing.pageFrom)
            : data.suggested.pageFrom != null
              ? String(data.suggested.pageFrom)
              : '',
        )
        setPageTo(
          existing?.pageTo != null
            ? String(existing.pageTo)
            : data.suggested.pageTo != null
              ? String(data.suggested.pageTo)
              : '',
        )
        setGrade(existing?.grade ?? 'A')
        setRemarks(existing?.remarks ?? '')
        setCorrectionReason('')
        const previousChecks = parseChecklist(existing?.checklist ?? null)
        const nextChecks: Record<string, boolean> = {}
        for (const field of data.checklistFields) {
          nextChecks[field] =
            previousChecks[field] === 'yes' ||
            previousChecks[field] === 'true'
        }
        setChecks(nextChecks)
      })
      .catch((requestError) => {
        if (!active) return
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'Prefill pelajaran tidak dapat dimuatkan.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [classUuid, date])

  const openForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedClass) return
    navigate(`/lesson/score?classUuid=${selectedClass}&date=${selectedDate}`)
  }

  const teacherOptions = Array.from(
    new Map(
      classOptions.map((row) => [
        row.teacherUuid,
        { uuid: row.teacherUuid, name: row.teacherName, code: row.teacherCode },
      ]),
    ).values(),
  ).sort((left, right) => left.name.localeCompare(right.name, 'ms'))
  const classQuery = classSearch.trim().toLowerCase()
  const visibleClasses = classOptions.filter((row) => {
    if (teacherFilter && row.teacherUuid !== teacherFilter) return false
    if (!classQuery) return true
    return (
      row.studentName.toLowerCase().includes(classQuery) ||
      row.teacherName.toLowerCase().includes(classQuery) ||
      row.teacherCode.toLowerCase().includes(classQuery)
    )
  })

  const buildPayload = (): LessonFormInput | null => {
    const numericCredit = Number(credit)
    if (!Number.isInteger(numericCredit) || numericCredit < 0) {
      setError('Kredit mesti nombor bulat 0 atau lebih.')
      return null
    }

    const checklist =
      prefill && prefill.checklistFields.length > 0
        ? JSON.stringify(
            Object.fromEntries(
              prefill.checklistFields.map((field) => [
                field,
                checks[field] ? 'yes' : 'no',
              ]),
            ),
          )
        : null

    return {
      classUuid,
      date,
      timeStart: timeStart || null,
      timeEnd: timeEnd || null,
      attended,
      absentReason: attended ? null : absentReason || null,
      credit: numericCredit,
      creditHour: numericCredit / 2,
      moduleName: moduleName || null,
      chapter: chapter || null,
      pageFrom: pageFrom ? Number(pageFrom) : null,
      pageTo: pageTo ? Number(pageTo) : null,
      checklist,
      grade,
      remarks: remarks || null,
    }
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!prefill || isPastMonth) return

    const payload = buildPayload()
    if (!payload) return

    setSaving(true)
    setError(null)

    try {
      if (prefill.existingLesson) {
        if (!correctionReason.trim()) {
          setError('Sebab pembetulan diperlukan untuk menyimpan perubahan.')
          setSaving(false)
          return
        }
        await updateLesson(prefill.existingLesson.uuid, {
          ...payload,
          correctionReason,
        })
      } else {
        await createLesson(payload)
      }
      navigate('/lessons')
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Skor pelajaran tidak dapat disimpan.',
      )
      setSaving(false)
    }
  }

  const requestCorrection = async () => {
    if (!prefill?.existingLesson) return
    if (!correctionReason.trim()) {
      setError('Sebab pembetulan diperlukan untuk permohonan ini.')
      return
    }

    const payload = buildPayload()
    if (!payload) return

    setSaving(true)
    setError(null)
    try {
      await createCorrectionRequest(prefill.existingLesson.uuid, {
        reason: correctionReason,
        proposed: {
          timeStart: payload.timeStart,
          timeEnd: payload.timeEnd,
          attended: payload.attended,
          absentReason: payload.absentReason,
          credit: payload.credit,
          creditHour: payload.creditHour,
          moduleName: payload.moduleName,
          chapter: payload.chapter,
          pageFrom: payload.pageFrom,
          pageTo: payload.pageTo,
          checklist: payload.checklist,
          grade: payload.grade,
          remarks: payload.remarks,
        },
      })
      navigate('/corrections')
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Permohonan pembetulan tidak dapat dihantar.',
      )
      setSaving(false)
    }
  }

  if (!classUuid) {
    return (
      <>
        <section className="hero-row">
          <div>
            <h2>Lesson score</h2>
            <p>Pilih kelas dan tarikh untuk membuka borang skor.</p>
          </div>
          <div className="hero-actions">
            <Link className="btn btn-secondary" to="/lessons">
              <ArrowLeft className="icon" aria-hidden="true" />
              Back to lessons
            </Link>
          </div>
        </section>

        <section className="card card-pad form-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Choose class</h3>
              <p className="card-subtitle">
                Pilih kelas aktif untuk membuka borang skor.
              </p>
            </div>
          </div>

          {classOptions.length === 0 ? (
            <p className="muted">
              {error ?? 'Tiada kelas aktif tersedia.'}
            </p>
          ) : (
            <form className="form-grid" onSubmit={openForm}>
              {!isTeacherMode ? (
                <div className="field">
                  <label htmlFor="score-teacher-filter">Teacher</label>
                  <select
                    className="select"
                    id="score-teacher-filter"
                    value={teacherFilter}
                    onChange={(event) => {
                      setTeacherFilter(event.target.value)
                      setSelectedClass('')
                    }}
                  >
                    <option value="">All teachers</option>
                    {teacherOptions.map((teacher) => (
                      <option key={teacher.uuid} value={teacher.uuid}>
                        {teacher.name} · {teacher.code}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              <div className="field">
                <label htmlFor="score-class-search">Search</label>
                <div className="select-search">
                  <Search className="icon" aria-hidden="true" />
                  <input
                    className="input"
                    id="score-class-search"
                    type="search"
                    placeholder="Cari nama pelajar atau guru…"
                    value={classSearch}
                    onChange={(event) => setClassSearch(event.target.value)}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="score-class">Class</label>
                <select
                  className="select"
                  id="score-class"
                  value={
                    visibleClasses.some((row) => row.uuid === selectedClass)
                      ? selectedClass
                      : visibleClasses[0]?.uuid ?? ''
                  }
                  onChange={(event) => setSelectedClass(event.target.value)}
                >
                  {visibleClasses.length === 0 ? (
                    <option value="">Tiada kelas sepadan</option>
                  ) : null}
                  {visibleClasses.map((row) => (
                    <option key={row.uuid} value={row.uuid}>
                      {row.studentName} · {row.teacherCode} ·{' '}
                      {row.moduleName ?? 'No module'}
                    </option>
                  ))}
                </select>
                {visibleClasses.length === 0 ? (
                  <p className="helper">
                    Tiada pelajar sepadan dengan penapis guru/carian.
                  </p>
                ) : null}
              </div>
              <div className="field">
                <label htmlFor="score-date">Date</label>
                <input
                  className="input"
                  id="score-date"
                  type="date"
                  max={today}
                  value={selectedDate}
                  onChange={(event) => setSelectedDate(event.target.value)}
                />
              </div>
              <div className="form-actions field-wide">
                <button
                  className="btn btn-primary"
                  type="submit"
                  disabled={visibleClasses.length === 0}
                >
                  <ClipboardList className="icon" aria-hidden="true" />
                  Open score form
                </button>
              </div>
            </form>
          )}
        </section>
      </>
    )
  }

  if (loading) {
    return (
      <section className="card card-pad">
        <p className="muted">Memuatkan borang skor…</p>
      </section>
    )
  }

  if (error || !prefill) {
    return (
      <section className="card card-pad">
        <p className="form-error">{error ?? 'Kelas tidak ditemui.'}</p>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/lessons">
            <ArrowLeft className="icon" aria-hidden="true" />
            Back to lessons
          </Link>
          <Link className="btn btn-secondary" to="/lesson/score">
            Choose another class
          </Link>
        </div>
      </section>
    )
  }

  const existing = prefill.existingLesson

  return (
    <>
      <section className="hero-row">
        <div>
          <h2>{prefill.class.studentName}</h2>
          <p>
            {prefill.class.teacherCode} ·{' '}
            {prefill.class.moduleName ?? 'No module'} · {prefill.date} ·{' '}
            {timeStart && timeEnd ? `${timeStart}–${timeEnd}` : 'Tiada masa'}
          </p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/lessons">
            <ArrowLeft className="icon" aria-hidden="true" />
            Back to lessons
          </Link>
          {!isTeacherMode ? (
            <Link
              className="btn btn-secondary"
              to={`/lesson/cancel?classUuid=${classUuid}&date=${date}`}
            >
              <CalendarX2 className="icon" aria-hidden="true" />
              Cancel class
            </Link>
          ) : null}
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      {isPastMonth ? (
        <section className="card card-pad notice-card">
          <p className="form-error" style={{ margin: 0 }}>
            <ShieldAlert className="icon" aria-hidden="true" />{' '}
            {existing
              ? 'Skor untuk bulan ini sudah wujud. Pembetulan hanya dibenarkan untuk bulan semasa. Sila hubungi penyelia atau pentadbir.'
              : 'Skor hanya boleh direkod untuk bulan semasa. Sila hubungi penyelia atau pentadbir untuk merekod pelajaran bulan lampau.'}
          </p>
        </section>
      ) : existing ? (
        <p className="card-subtitle">
          Skor untuk tarikh ini sudah wujud. Menyimpan akan merekod pembetulan.
        </p>
      ) : null}

      <form className="grid-12" onSubmit={submit}>
        <div className="span-8 form-stack">
          <section className="card card-pad form-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Attendance</h3>
                <p className="card-subtitle">
                  Bagaimana kelas ini berlangsung?
                </p>
              </div>
              <span
                className={`badge ${
                  existing ? 'badge-success' : 'badge-info'
                }`}
              >
                {existing ? 'Scored' : 'Scheduled'}
              </span>
            </div>
            <div
              className="segmented"
              role="radiogroup"
              aria-label="Attendance"
              style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}
            >
              <label>
                <input
                  type="radio"
                  name="attendance"
                  checked={attended}
                  onChange={() => setAttended(true)}
                />
                <span>Present</span>
              </label>
              <label>
                <input
                  type="radio"
                  name="attendance"
                  checked={!attended}
                  onChange={() => setAttended(false)}
                />
                <span>Absent</span>
              </label>
            </div>
            {!attended ? (
              <div className="field" style={{ marginTop: '14px' }}>
                <label htmlFor="absent-reason">Absent reason</label>
                <input
                  className="input"
                  id="absent-reason"
                  value={absentReason}
                  onChange={(event) => setAbsentReason(event.target.value)}
                  placeholder="Sebab tidak hadir…"
                />
                <p className="helper">
                  Pembatalan dan penjadualan semula akan ditambah dalam M3-04.
                </p>
              </div>
            ) : null}
          </section>

          <section className="card card-pad form-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Lesson details</h3>
                <p className="card-subtitle">
                  Diambil daripada kelas yang dijadualkan
                </p>
              </div>
            </div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="score-student">Student</label>
                <input
                  className="input"
                  id="score-student"
                  value={prefill.class.studentName}
                  readOnly
                />
              </div>
              <div className="field">
                <label htmlFor="score-teacher">Teacher</label>
                <input
                  className="input"
                  id="score-teacher"
                  value={`${prefill.class.teacherCode} · ${prefill.class.teacherName}`}
                  readOnly
                />
              </div>
              <div className="field">
                <label htmlFor="score-date-field">Date</label>
                <input
                  className="input"
                  id="score-date-field"
                  type="date"
                  max={today}
                  value={date}
                  onChange={(event) => {
                    const next = event.target.value
                    if (!next) return
                    navigate(
                      `/lesson/score?classUuid=${classUuid}&date=${next}`,
                    )
                  }}
                />
              </div>
              <div className="field">
                <label htmlFor="score-mode">Class mode</label>
                <input
                  className="input"
                  id="score-mode"
                  value={prefill.class.studentMode.toUpperCase()}
                  readOnly
                />
              </div>
              <div className="field">
                <label htmlFor="score-start">Time start</label>
                <input
                  className="input"
                  id="score-start"
                  type="time"
                  value={timeStart}
                  onChange={(event) => setTimeStart(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="score-end">Time end</label>
                <input
                  className="input"
                  id="score-end"
                  type="time"
                  value={timeEnd}
                  onChange={(event) => setTimeEnd(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="score-credit">Credit</label>
                <input
                  className="input"
                  id="score-credit"
                  type="number"
                  min="0"
                  step="1"
                  value={credit}
                  onChange={(event) => setCredit(event.target.value)}
                />
                <p className="helper">Credit hour: {Number(credit || 0) / 2}</p>
              </div>
            </div>
          </section>

          <section className="card card-pad form-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Learning progress</h3>
                <p className="card-subtitle">
                  Kemas kini modul, halaman dan penilaian
                </p>
              </div>
            </div>

            <div className="form-grid">
              <div className="field">
                <label htmlFor="score-module">Module</label>
                <input
                  className="input"
                  id="score-module"
                  value={moduleName}
                  onChange={(event) => setModuleName(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="score-chapter">Chapter</label>
                <input
                  className="input"
                  id="score-chapter"
                  value={chapter}
                  onChange={(event) => setChapter(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="score-page-from">
                  {prefill.class.chapterLabel || 'Page from'}
                </label>
                <input
                  className="input"
                  id="score-page-from"
                  type="number"
                  min="0"
                  value={pageFrom}
                  onChange={(event) => setPageFrom(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="score-page-to">
                  {prefill.class.chapterLabel || 'Page to'}
                </label>
                <input
                  className="input"
                  id="score-page-to"
                  type="number"
                  min="0"
                  value={pageTo}
                  onChange={(event) => setPageTo(event.target.value)}
                />
              </div>
            </div>

            <div className="field" style={{ marginTop: '18px' }}>
              <label>Checklist</label>
              {prefill.checklistFields.length === 0 ? (
                <p className="helper">
                  Tiada checklist untuk modul ini. Skor boleh disimpan tanpa
                  checklist.
                </p>
              ) : (
                <div className="checklist">
                  {prefill.checklistFields.map((field) => (
                    <label className="check-item" key={field}>
                      <input
                        type="checkbox"
                        checked={checks[field] ?? false}
                        onChange={(event) =>
                          setChecks((current) => ({
                            ...current,
                            [field]: event.target.checked,
                          }))
                        }
                      />
                      <span>{field}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className="field" style={{ marginTop: '18px' }}>
              <label>Grade</label>
              <div className="choice-cards">
                {(['A', 'B', 'C'] as Grade[]).map((value) => (
                  <label className="choice-card" key={value}>
                    <input
                      type="radio"
                      name="grade"
                      value={value}
                      checked={grade === value}
                      onChange={() => setGrade(value)}
                    />
                    <strong>{value}</strong>
                    <span>
                      {value === 'A'
                        ? 'Teruskan ke bab seterusnya'
                        : value === 'B'
                          ? 'Ulang latihan'
                          : 'Ulang konsep'}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </section>

          <section className="card card-pad form-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Teacher notes</h3>
                <p className="card-subtitle">
                  Konteks pilihan untuk pelajar dan pentadbir
                </p>
              </div>
            </div>
            <div className="field">
              <label htmlFor="score-remarks">Remarks</label>
              <textarea
                className="textarea"
                id="score-remarks"
                value={remarks}
                onChange={(event) => setRemarks(event.target.value)}
                placeholder="Add a note about today's lesson…"
              />
            </div>

            {existing && !isPastMonth ? (
              <div className="field" style={{ marginTop: '14px' }}>
                <label htmlFor="score-correction-reason">
                  Correction reason
                </label>
                <input
                  className="input"
                  id="score-correction-reason"
                  value={correctionReason}
                  onChange={(event) =>
                    setCorrectionReason(event.target.value)
                  }
                  placeholder="Sebab pembetulan diperlukan…"
                />
              </div>
            ) : null}

            <div className="form-actions">
              <Link className="btn btn-secondary" to="/lessons">
                Cancel
              </Link>
              {existing && !isTeacherMode && !isPastMonth ? (
                <button
                  className="btn btn-secondary"
                  type="button"
                  disabled={saving}
                  onClick={() => void requestCorrection()}
                >
                  <ClipboardList className="icon" aria-hidden="true" />
                  Request correction
                </button>
              ) : null}
              <button
                className="btn btn-primary"
                type="submit"
                disabled={saving || isPastMonth}
              >
                {saving ? (
                  <Loader2 className="icon" aria-hidden="true" />
                ) : existing ? (
                  <Save className="icon" aria-hidden="true" />
                ) : (
                  <Check className="icon" aria-hidden="true" />
                )}
                {saving
                  ? 'Menyimpan…'
                  : existing
                    ? 'Save correction'
                    : 'Submit score'}
              </button>
            </div>
          </section>
        </div>

        <aside className="span-4" aria-label="Lesson summary">
          <div className="form-stack">
            <article className="card card-pad">
              <div className="student-summary-head">
                <span className="avatar">
                  {prefill.class.studentName
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((part) => part[0]?.toUpperCase() ?? '')
                    .join('') || 'ST'}
                </span>
                <span>
                  <span className="cell-person-name">
                    {prefill.class.studentName}
                  </span>
                  <span className="cell-person-meta">
                    {prefill.class.studentMode.toUpperCase()} ·{' '}
                    {prefill.class.teacherCode}
                  </span>
                </span>
              </div>
              <div className="summary-list">
                <div className="summary-row">
                  <span>Teacher</span>
                  <strong>{prefill.class.teacherName}</strong>
                </div>
                <div className="summary-row">
                  <span>Date</span>
                  <strong>{date}</strong>
                </div>
                <div className="summary-row">
                  <span>Module</span>
                  <strong>{moduleName || '—'}</strong>
                </div>
                <div className="summary-row">
                  <span>Chapter</span>
                  <strong>{chapter || '—'}</strong>
                </div>
                <div className="summary-row">
                  <span>Credit effect</span>
                  <strong style={{ color: 'var(--danger)' }}>
                    −{Number(credit || 0)}
                  </strong>
                </div>
                {prefill.previousLesson ? (
                  <div className="summary-row">
                    <span>Previous lesson</span>
                    <strong>
                      {prefill.previousLesson.date} ·{' '}
                      {prefill.previousLesson.pageTo ?? '—'}
                    </strong>
                  </div>
                ) : null}
              </div>
            </article>

            <article className="card card-pad notice-card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Before you submit</h3>
                  <p className="card-subtitle">
                    Semakan pantas memastikan rekod bersih
                  </p>
                </div>
              </div>
              <ul className="notice-list">
                <li>Pastikan julat halaman sepadan dengan pelajaran hari ini.</li>
                <li>Semak status kehadiran sebelum menyimpan.</li>
                <li>
                  Rekod sedia ada akan disimpan sebagai pembetulan dengan sebab.
                </li>
                <li>
                  Kredit pelajar diselaraskan secara automatik selepas skor
                  dihantar.
                </li>
              </ul>
            </article>

            <article className="card card-pad">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Prefill source</h3>
                  <p className="card-subtitle">Daripada kelas dan jadual</p>
                </div>
                <Info className="icon" aria-hidden="true" />
              </div>
              <div className="summary-list">
                <div className="summary-row">
                  <span>Schedule</span>
                  <strong>
                    {prefill.schedule
                      ? `${prefill.schedule.startTime}–${prefill.schedule.endTime}`
                      : 'Tiada slot hari ini'}
                  </strong>
                </div>
                <div className="summary-row">
                  <span>Suggested page</span>
                  <strong>
                    {prefill.suggested.pageFrom ?? '—'}
                    {prefill.suggested.pageTo != null
                      ? `–${prefill.suggested.pageTo}`
                      : ''}
                  </strong>
                </div>
              </div>
            </article>
          </div>
        </aside>
      </form>
    </>
  )
}
