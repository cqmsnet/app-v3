import { useEffect, useState, type FormEvent } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  History,
  Loader2,
  Save,
  Search,
  ShieldAlert,
} from 'lucide-react'
import {
  createPublicLessonScore,
  getPublicScoreLink,
  getPublicScorePrefill,
  getPublicScorePreviousLessons,
  updatePublicLessonScore,
  type PublicScoreLinkContext,
  type PublicScorePreviousLesson,
} from '../lib/publicTeacherScore'
import type { LessonFormInput, LessonPrefill } from '../lib/lessons'

type Grade = 'A' | 'B' | 'C'

function initialsFor(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'ST'
  )
}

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

export function PublicTeacherScorePage() {
  const { token = '' } = useParams<{ token: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const classUuid = searchParams.get('classUuid') ?? ''
  const today = todayInMalaysia()
  const date = searchParams.get('date') ?? today

  const [context, setContext] = useState<PublicScoreLinkContext | null>(null)
  const [contextLoading, setContextLoading] = useState(true)
  const [contextError, setContextError] = useState<string | null>(null)

  const [classSearch, setClassSearch] = useState('')
  const [selectedDate, setSelectedDate] = useState(today)
  const [previousOpen, setPreviousOpen] = useState(false)
  const [previousLessons, setPreviousLessons] = useState<
    PublicScorePreviousLesson[]
  >([])
  const [previousLoading, setPreviousLoading] = useState(false)
  const [previousError, setPreviousError] = useState<string | null>(null)

  const [prefill, setPrefill] = useState<LessonPrefill | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<{
    studentName: string
    date: string
    corrected: boolean
  } | null>(null)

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
    let active = true
    setContextLoading(true)
    setContextError(null)
    getPublicScoreLink(token)
      .then((data) => {
        if (!active) return
        setContext(data)
        setSelectedDate(data.today)
      })
      .catch((requestError) => {
        if (!active) return
        setContextError(
          requestError instanceof Error
            ? requestError.message
            : 'Pautan skor tidak dapat dimuatkan.',
        )
      })
      .finally(() => {
        if (active) setContextLoading(false)
      })
    return () => {
      active = false
    }
  }, [token])

  useEffect(() => {
    if (contextLoading || !context || contextError || !classUuid) {
      setPrefill(null)
      setLoading(false)
      return
    }

    let active = true
    setLoading(true)
    setError(null)
    setSaved(null)
    getPublicScorePrefill(token, { classUuid, date })
      .then((data) => {
        if (!active) return
        setPrefill(data)
        const existing = data.existingLesson
        setAttended(existing?.attended ?? true)
        setAbsentReason(existing?.absentReason ?? '')
        setTimeStart(
          normalizeTime(existing?.timeStart ?? data.suggested.timeStart),
        )
        setTimeEnd(normalizeTime(existing?.timeEnd ?? data.suggested.timeEnd))
        setCredit(String(existing?.credit ?? data.suggested.credit ?? 1))
        setModuleName(existing?.moduleName ?? data.suggested.moduleName ?? '')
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
            previousChecks[field] === 'yes' || previousChecks[field] === 'true'
        }
        setChecks(nextChecks)
      })
      .catch((requestError) => {
        if (!active) return
        setPrefill(null)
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
  }, [token, classUuid, date, context, contextError, contextLoading])

  useEffect(() => {
    if (contextLoading || !context || contextError || !classUuid) {
      setPreviousLessons([])
      setPreviousLoading(false)
      setPreviousError(null)
      setPreviousOpen(false)
      return
    }

    let active = true
    setPreviousLessons([])
    setPreviousLoading(true)
    setPreviousError(null)
    getPublicScorePreviousLessons(token, { classUuid, beforeDate: date })
      .then((data) => {
        if (!active) return
        setPreviousLessons(data.items)
      })
      .catch((requestError) => {
        if (!active) return
        setPreviousLessons([])
        setPreviousError(
          requestError instanceof Error
            ? requestError.message
            : 'Rekod sebelumnya tidak dapat dimuatkan.',
        )
      })
      .finally(() => {
        if (active) setPreviousLoading(false)
      })

    return () => {
      active = false
    }
  }, [token, classUuid, date, context, contextError, contextLoading])

  if (contextLoading) {
    return (
      <div className="pay-page">
        <main className="pay-shell">
          <header className="pay-brand">
            <img src="/cqms-icon.png" alt="CQMS" />
            <div>
              <strong>Celik Quran Sdn Bhd</strong>
              <span>Skor pelajaran pelajar</span>
            </div>
          </header>
          <section className="pay-card pay-state">
            <Loader2 className="icon spin" aria-hidden="true" />
            <p>Memuatkan pautan skor...</p>
          </section>
        </main>
      </div>
    )
  }

  if (contextError || !context) {
    return (
      <div className="pay-page">
        <main className="pay-shell">
          <header className="pay-brand">
            <img src="/cqms-icon.png" alt="CQMS" />
            <div>
              <strong>Celik Quran Sdn Bhd</strong>
              <span>Skor pelajaran pelajar</span>
            </div>
          </header>
          <section className="pay-card pay-state">
            <AlertTriangle className="icon" aria-hidden="true" />
            <h1>Pautan tidak sah</h1>
            <p>
              {contextError ??
                'Pautan skor tidak sah atau telah tamat tempoh. Sila hubungi pentadbir.'}
            </p>
          </section>
        </main>
      </div>
    )
  }

  const classQuery = classSearch.trim().toLowerCase()
  const visibleClasses = context.classes.filter((row) => {
    if (!classQuery) return true
    return (
      row.studentName.toLowerCase().includes(classQuery) ||
      (row.moduleName ?? '').toLowerCase().includes(classQuery)
    )
  })
  const currentMonth = context.today.slice(0, 7)
  const isPastMonth = date.slice(0, 7) !== currentMonth
  const existing = prefill?.existingLesson ?? null

  const openStudent = (nextClassUuid: string) => {
    setSaved(null)
    setError(null)
    setPreviousOpen(false)
    setSearchParams({
      classUuid: nextClassUuid,
      date: selectedDate || context.today,
    })
  }

  const changeDate = (nextDate: string) => {
    if (!nextDate) return
    setSaved(null)
    setSearchParams({ classUuid, date: nextDate })
  }

  const openPreviousLesson = (lessonDate: string) => {
    setPreviousOpen(false)
    changeDate(lessonDate)
  }

  const resetToPicker = () => {
    setSaved(null)
    setError(null)
    setPreviousOpen(false)
    setSearchParams({})
  }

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
    if (!prefill) return
    if (isPastMonth) return

    const payload = buildPayload()
    if (!payload) return

    if (existing && !correctionReason.trim()) {
      setError('Sebab pembetulan diperlukan untuk menyimpan perubahan.')
      return
    }

    setSaving(true)
    setError(null)
    try {
      if (existing) {
        await updatePublicLessonScore(token, existing.uuid, {
          ...payload,
          correctionReason: correctionReason.trim(),
        })
      } else {
        await createPublicLessonScore(token, payload)
      }
      setSaved({
        studentName: prefill.class.studentName,
        date,
        corrected: Boolean(existing),
      })
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Skor pelajaran tidak dapat disimpan.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="pay-page">
      <main className="score-shell">
        <header className="pay-brand">
          <img src="/cqms-icon.png" alt="CQMS" />
          <div>
            <strong>Celik Quran Sdn Bhd</strong>
            <span>Skor pelajaran pelajar</span>
          </div>
        </header>

        <section className="pay-card score-hero">
          <div>
            <span className="pay-label">Teacher</span>
            <h1>{context.teacher.name}</h1>
            <p className="pay-sub">
              Kod guru: {context.teacher.code} &middot; Pautan ini hanya untuk
              kelas anda.
            </p>
          </div>
          <span className="badge badge-success">Link access</span>
        </section>

        {saved ? (
          <section className="pay-card pay-state score-success">
            <CheckCircle2 className="icon" aria-hidden="true" />
            <h1>
              {saved.corrected
                ? 'Skor pelajaran dikemas kini'
                : 'Skor pelajaran disimpan'}
            </h1>
            <p>
              {saved.studentName} &middot; {saved.date}
            </p>
            <div className="hero-actions" style={{ marginTop: 10 }}>
              <button
                className="btn btn-primary"
                type="button"
                onClick={resetToPicker}
              >
                Back to students
              </button>
            </div>
          </section>
        ) : !classUuid ? (
          <section className="pay-card score-form-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Students</h3>
                <p className="card-subtitle">
                  Pilih pelajar untuk membuka borang skor pelajaran.
                </p>
              </div>
              <span className="badge badge-info">
                {context.classes.length} students
              </span>
            </div>

            {context.classes.length === 0 ? (
              <p className="muted">
                Tiada kelas aktif untuk guru ini. Sila hubungi pentadbir jika
                anda mempunyai kelas aktif.
              </p>
            ) : (
              <>
                <div className="field">
                  <label htmlFor="public-score-search">Search</label>
                  <div className="select-search">
                    <Search className="icon" aria-hidden="true" />
                    <input
                      className="input"
                      id="public-score-search"
                      type="search"
                      placeholder="Cari nama pelajar atau modul..."
                      value={classSearch}
                      onChange={(event) => setClassSearch(event.target.value)}
                    />
                  </div>
                </div>
                {visibleClasses.length === 0 ? (
                  <p className="helper" style={{ marginTop: 12 }}>
                    Tiada pelajar sepadan dengan carian ini.
                  </p>
                ) : (
                  <div className="score-student-list">
                    {visibleClasses.map((row) => (
                      <button
                        key={row.uuid}
                        className="score-student-card"
                        type="button"
                        onClick={() => openStudent(row.uuid)}
                      >
                        <span className="avatar">
                          {initialsFor(row.studentName)}
                        </span>
                        <span className="score-student-copy">
                          <span className="score-student-name">
                            {row.studentName}
                          </span>
                          <span className="score-student-meta">
                            {row.studentMode.toUpperCase()} &middot;{' '}
                            {row.moduleName ?? 'No module'}
                            {row.chapter ? ` · ${row.chapter}` : ''}
                          </span>
                        </span>
                        <ChevronRight
                          className="icon score-student-chevron"
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        ) : loading ? (
          <section className="pay-card pay-state">
            <Loader2 className="icon spin" aria-hidden="true" />
            <p>Memuatkan borang skor...</p>
          </section>
        ) : error && !prefill ? (
          <section className="pay-card pay-state">
            <AlertTriangle className="icon" aria-hidden="true" />
            <p>{error}</p>
            <button
              className="btn btn-secondary"
              type="button"
              onClick={resetToPicker}
            >
              <ArrowLeft className="icon" aria-hidden="true" />
              Back to students
            </button>
          </section>
        ) : prefill ? (
          <>
            <section className="score-hero-row">
              <div>
                <h2>{prefill.class.studentName}</h2>
                <p>
                  {prefill.class.teacherCode} &middot;{' '}
                  {prefill.class.moduleName ?? 'No module'} &middot; {date}
                  {timeStart && timeEnd ? ` · ${timeStart}-${timeEnd}` : ''}
                </p>
              </div>
              <div className="score-top-actions">
                <button
                  className="btn btn-secondary"
                  type="button"
                  aria-expanded={previousOpen}
                  aria-controls="public-score-previous"
                  onClick={() => setPreviousOpen((open) => !open)}
                >
                  <History className="icon" aria-hidden="true" />
                  Previous records
                  {!previousLoading && previousLessons.length > 0 ? (
                    <span className="score-count-pill">
                      {previousLessons.length}
                    </span>
                  ) : null}
                  <ChevronDown
                    className={`icon score-chevron${
                      previousOpen ? ' is-open' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                <button
                  className="btn btn-secondary"
                  type="button"
                  onClick={resetToPicker}
                >
                  <ArrowLeft className="icon" aria-hidden="true" />
                  Back to students
                </button>
              </div>
            </section>

            {previousOpen ? (
              <section
                className="pay-card score-previous-card"
                id="public-score-previous"
              >
                <div className="card-header">
                  <div>
                    <h3 className="card-title">Previous records</h3>
                    <p className="card-subtitle">
                      Rekod skor sebelum {date}.
                    </p>
                  </div>
                  {previousLoading ? (
                    <Loader2 className="icon spin" aria-hidden="true" />
                  ) : null}
                </div>
                {previousError ? (
                  <p className="form-error" style={{ margin: 0 }}>
                    {previousError}
                  </p>
                ) : previousLoading ? (
                  <p className="muted" style={{ margin: 0 }}>
                    Memuatkan rekod sebelumnya...
                  </p>
                ) : previousLessons.length === 0 ? (
                  <p className="muted" style={{ margin: 0 }}>
                    Tiada rekod sebelumnya untuk pelajar ini.
                  </p>
                ) : (
                  <div className="score-previous-list">
                    {previousLessons.map((lesson) => (
                      <article
                        className="score-previous-item"
                        key={lesson.uuid}
                      >
                        <div className="score-previous-date">
                          <CalendarDays
                            className="icon"
                            aria-hidden="true"
                          />
                          <div>
                            <strong>{lesson.date}</strong>
                            <span>
                              {[
                                lesson.timeStart && lesson.timeEnd
                                  ? `${normalizeTime(lesson.timeStart)}-${normalizeTime(lesson.timeEnd)}`
                                  : null,
                                lesson.attended ? 'Present' : 'Absent',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          </div>
                        </div>
                        <div className="score-previous-body">
                          <strong>{lesson.moduleName ?? 'No module'}</strong>
                          <span>
                            {[
                              lesson.chapter,
                              lesson.pageFrom != null || lesson.pageTo != null
                                ? `${lesson.pageFrom ?? '-'}-${lesson.pageTo ?? '-'}`
                                : null,
                              `Credit ${lesson.credit}`,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                          {lesson.absentReason ? (
                            <p>Sebab tidak hadir: {lesson.absentReason}</p>
                          ) : null}
                          {lesson.remarks ? <p>{lesson.remarks}</p> : null}
                        </div>
                        <div className="score-previous-side">
                          <span
                            className={`badge ${
                              lesson.grade === 'A'
                                ? 'badge-success'
                                : lesson.grade === 'B'
                                  ? 'badge-info'
                                  : lesson.grade === 'C'
                                    ? 'badge-warning'
                                    : 'badge-neutral'
                            }`}
                          >
                            {lesson.grade ? `Grade ${lesson.grade}` : 'No grade'}
                          </span>
                          <button
                            className="btn btn-secondary btn-sm"
                            type="button"
                            onClick={() => openPreviousLesson(lesson.date)}
                          >
                            Open date
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            ) : null}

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
                Skor untuk tarikh ini sudah wujud. Menyimpan akan merekod
                pembetulan.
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
                      <label htmlFor="public-absent-reason">
                        Absent reason
                      </label>
                      <input
                        className="input"
                        id="public-absent-reason"
                        value={absentReason}
                        onChange={(event) =>
                          setAbsentReason(event.target.value)
                        }
                        placeholder="Sebab tidak hadir..."
                      />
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
                      <label htmlFor="public-score-student">Student</label>
                      <input
                        className="input"
                        id="public-score-student"
                        value={prefill.class.studentName}
                        readOnly
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="public-score-teacher">Teacher</label>
                      <input
                        className="input"
                        id="public-score-teacher"
                        value={`${prefill.class.teacherCode} · ${prefill.class.teacherName}`}
                        readOnly
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="public-score-date-field">Date</label>
                      <input
                        className="input"
                        id="public-score-date-field"
                        type="date"
                        max={context.today}
                        value={date}
                        onChange={(event) => changeDate(event.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="public-score-mode">Class mode</label>
                      <input
                        className="input"
                        id="public-score-mode"
                        value={prefill.class.studentMode.toUpperCase()}
                        readOnly
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="public-score-start">Time start</label>
                      <input
                        className="input"
                        id="public-score-start"
                        type="time"
                        value={timeStart}
                        onChange={(event) => setTimeStart(event.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="public-score-end">Time end</label>
                      <input
                        className="input"
                        id="public-score-end"
                        type="time"
                        value={timeEnd}
                        onChange={(event) => setTimeEnd(event.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="public-score-credit">Credit</label>
                      <input
                        className="input"
                        id="public-score-credit"
                        type="number"
                        min="0"
                        step="1"
                        value={credit}
                        onChange={(event) => setCredit(event.target.value)}
                      />
                      <p className="helper">
                        Credit hour: {Number(credit || 0) / 2}
                      </p>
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
                      <label htmlFor="public-score-module">Module</label>
                      <input
                        className="input"
                        id="public-score-module"
                        value={moduleName}
                        onChange={(event) => setModuleName(event.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="public-score-chapter">Chapter</label>
                      <input
                        className="input"
                        id="public-score-chapter"
                        value={chapter}
                        onChange={(event) => setChapter(event.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="public-score-page-from">
                        {prefill.class.chapterLabel || 'Page from'}
                      </label>
                      <input
                        className="input"
                        id="public-score-page-from"
                        type="number"
                        min="0"
                        value={pageFrom}
                        onChange={(event) => setPageFrom(event.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="public-score-page-to">
                        {prefill.class.chapterLabel || 'Page to'}
                      </label>
                      <input
                        className="input"
                        id="public-score-page-to"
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
                        Tiada checklist untuk modul ini. Skor boleh disimpan
                        tanpa checklist.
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
                    <label htmlFor="public-score-remarks">Remarks</label>
                    <textarea
                      className="textarea"
                      id="public-score-remarks"
                      value={remarks}
                      onChange={(event) => setRemarks(event.target.value)}
                      placeholder="Tambah nota tentang pelajaran hari ini..."
                    />
                  </div>

                  {existing && !isPastMonth ? (
                    <div className="field" style={{ marginTop: '14px' }}>
                      <label htmlFor="public-score-correction-reason">
                        Correction reason
                      </label>
                      <input
                        className="input"
                        id="public-score-correction-reason"
                        value={correctionReason}
                        onChange={(event) =>
                          setCorrectionReason(event.target.value)
                        }
                        placeholder="Sebab pembetulan diperlukan..."
                      />
                    </div>
                  ) : null}

                  <div className="form-actions">
                    <button
                      className="btn btn-secondary"
                      type="button"
                      onClick={resetToPicker}
                    >
                      Cancel
                    </button>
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
                        <CheckCircle2 className="icon" aria-hidden="true" />
                      )}
                      {saving
                        ? 'Menyimpan...'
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
                        {initialsFor(prefill.class.studentName)}
                      </span>
                      <span>
                        <span className="cell-person-name">
                          {prefill.class.studentName}
                        </span>
                        <span className="cell-person-meta">
                          {prefill.class.studentMode.toUpperCase()} &middot;{' '}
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
                        <strong>{moduleName || '-'}</strong>
                      </div>
                      <div className="summary-row">
                        <span>Chapter</span>
                        <strong>{chapter || '-'}</strong>
                      </div>
                      <div className="summary-row">
                        <span>Credit effect</span>
                        <strong style={{ color: 'var(--danger)' }}>
                          -{Number(credit || 0)}
                        </strong>
                      </div>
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
                      <li>
                        Pastikan julat halaman sepadan dengan pelajaran hari
                        ini.
                      </li>
                      <li>Semak status kehadiran sebelum menyimpan.</li>
                      <li>
                        Rekod sedia ada akan disimpan sebagai pembetulan dengan
                        sebab.
                      </li>
                      <li>
                        Kredit pelajar diselaraskan secara automatik selepas
                        skor dihantar.
                      </li>
                    </ul>
                  </article>
                </div>
              </aside>
            </form>
          </>
        ) : null}

        <p className="pay-foot">
          Pautan ini hanya untuk guru berkenaan. Jangan kongsi pautan dengan
          orang lain.
        </p>
      </main>
    </div>
  )
}
