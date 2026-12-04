import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CalendarX2, Loader2, RefreshCw } from 'lucide-react'
import {
  createCancellation,
  getCancellation,
  listCancellations,
  updateCancellation,
  type CanceledBy,
  type CancellationRow,
  type CancellationStatus,
} from '../lib/cancellations'
import {
  getLessonClassOptions,
  getLessonPrefill,
  type LessonClassOption,
  type LessonPrefill,
} from '../lib/lessons'

function todayInMalaysia() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

export function LessonCancelPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const classUuid = searchParams.get('classUuid') ?? ''
  const date = searchParams.get('date') ?? todayInMalaysia()
  const cancellationUuid = searchParams.get('cancellationUuid') ?? ''

  const [classOptions, setClassOptions] = useState<LessonClassOption[]>([])
  const [selectedClass, setSelectedClass] = useState('')
  const [selectedDate, setSelectedDate] = useState(date)
  const [prefill, setPrefill] = useState<LessonPrefill | null>(null)
  const [existing, setExisting] = useState<CancellationRow | null>(null)
  const [loading, setLoading] = useState(Boolean(classUuid || cancellationUuid))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [canceledBy, setCanceledBy] = useState<CanceledBy>('student')
  const [reason, setReason] = useState('')
  const [newDate, setNewDate] = useState('')
  const [newTime, setNewTime] = useState('')
  const [status, setStatus] = useState<CancellationStatus>('pending')
  const [followUpAt, setFollowUpAt] = useState('')
  const [followUpRemarks, setFollowUpRemarks] = useState('')

  useEffect(() => {
    if (classUuid || cancellationUuid) return
    getLessonClassOptions()
      .then((rows) => {
        setClassOptions(rows)
        setSelectedClass((current) => current || rows[0]?.uuid || '')
      })
      .catch(() => setClassOptions([]))
  }, [classUuid, cancellationUuid])

  useEffect(() => {
    if (!classUuid && !cancellationUuid) {
      setLoading(false)
      return
    }

    let active = true
    setLoading(true)
    setError(null)

    const load = async () => {
      try {
        if (cancellationUuid) {
          const cancellation = await getCancellation(cancellationUuid)
          if (!active) return
          setExisting(cancellation)
          setCanceledBy(cancellation.canceledBy)
          setReason(cancellation.reason)
          setNewDate(cancellation.newDate ?? '')
          setNewTime(cancellation.newTime ?? '')
          setStatus(cancellation.status)
          setFollowUpAt(cancellation.followUpAt ?? '')
          setFollowUpRemarks(cancellation.followUpRemarks ?? '')
          return
        }

        const [prefillData, cancellationList] = await Promise.all([
          getLessonPrefill({ classUuid, date }),
          listCancellations({ classUuid, from: date, to: date, perPage: 1 }),
        ])
        if (!active) return
        setPrefill(prefillData)
        const found = cancellationList.items[0] ?? null
        setExisting(found)
        if (found) {
          setCanceledBy(found.canceledBy)
          setReason(found.reason)
          setNewDate(found.newDate ?? '')
          setNewTime(found.newTime ?? '')
          setStatus(found.status)
          setFollowUpAt(found.followUpAt ?? '')
          setFollowUpRemarks(found.followUpRemarks ?? '')
        }
      } catch (requestError) {
        if (!active) return
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'Maklumat pembatalan tidak dapat dimuatkan.',
        )
      } finally {
        if (active) setLoading(false)
      }
    }

    void load()

    return () => {
      active = false
    }
  }, [classUuid, date, cancellationUuid])

  const openForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedClass) return
    navigate(`/lessons/cancel?classUuid=${selectedClass}&date=${selectedDate}`)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if ((!classUuid && !existing) || !reason.trim()) {
      setError('Sebab pembatalan diperlukan.')
      return
    }

    setSaving(true)
    setError(null)

    try {
      if (existing) {
        await updateCancellation(existing.uuid, {
          canceledBy,
          reason,
          newDate: newDate || null,
          newTime: newTime || null,
          status,
          followUpAt: followUpAt || null,
          followUpRemarks: followUpRemarks || null,
        })
      } else {
        await createCancellation({
          classUuid,
          date,
          canceledBy,
          reason,
          newDate: newDate || null,
          newTime: newTime || null,
          followUpAt: followUpAt || null,
          followUpRemarks: followUpRemarks || null,
        })
      }
      navigate('/lessons')
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Pembatalan tidak dapat disimpan.',
      )
      setSaving(false)
    }
  }

  const classInfo = existing
    ? {
        studentName: existing.studentName,
        studentMode: existing.studentMode,
        teacherCode: existing.teacherCode,
        teacherName: existing.teacherName,
        moduleName: null,
        chapter: null,
      }
    : prefill
      ? {
          studentName: prefill.class.studentName,
          studentMode: prefill.class.studentMode,
          teacherCode: prefill.class.teacherCode,
          teacherName: prefill.class.teacherName,
          moduleName: prefill.class.moduleName,
          chapter: prefill.class.chapter,
        }
      : null

  if (!classUuid && !cancellationUuid) {
    return (
      <>
        <section className="hero-row">
          <div>
            <span className="eyebrow">Lessons</span>
            <h2>Cancel class</h2>
            <p>Pilih kelas dan tarikh untuk merekod pembatalan atau jadual semula.</p>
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
                Pilih kelas aktif untuk membuka borang pembatalan.
              </p>
            </div>
          </div>

          {classOptions.length === 0 ? (
            <p className="muted">Tiada kelas aktif tersedia.</p>
          ) : (
            <form className="form-grid" onSubmit={openForm}>
              <div className="field">
                <label htmlFor="cancel-class">Class</label>
                <select
                  className="select"
                  id="cancel-class"
                  value={selectedClass}
                  onChange={(event) => setSelectedClass(event.target.value)}
                >
                  {classOptions.map((row) => (
                    <option key={row.uuid} value={row.uuid}>
                      {row.studentName} · {row.teacherCode} ·{' '}
                      {row.moduleName ?? 'No module'}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="cancel-date">Date</label>
                <input
                  className="input"
                  id="cancel-date"
                  type="date"
                  value={selectedDate}
                  onChange={(event) => setSelectedDate(event.target.value)}
                />
              </div>
              <div className="form-actions field-wide">
                <button
                  className="btn btn-primary"
                  type="submit"
                  disabled={!selectedClass}
                >
                  <CalendarX2 className="icon" aria-hidden="true" />
                  Open cancellation form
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
        <p className="muted">Memuatkan borang pembatalan…</p>
      </section>
    )
  }

  if (error && !classInfo) {
    return (
      <section className="card card-pad">
        <p className="form-error">{error}</p>
        <Link className="btn btn-secondary" to="/lessons">
          <ArrowLeft className="icon" aria-hidden="true" />
          Back to lessons
        </Link>
      </section>
    )
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Lessons</span>
          <h2>Cancel class</h2>
          <p>
            {classInfo?.studentName ?? 'Kelas'} · {date}
            {existing ? ' · Pembatalan sedia ada' : ''}
          </p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/lessons">
            <ArrowLeft className="icon" aria-hidden="true" />
            Back to lessons
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <form className="grid-12" onSubmit={submit}>
        <div className="span-8 form-stack">
          <section className="card card-pad form-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Cancellation</h3>
                <p className="card-subtitle">
                  Rekod pembatalan tanpa memadam pelajaran atau kelas.
                </p>
              </div>
              <span
                className={`badge ${
                  existing ? 'badge-warning' : 'badge-info'
                }`}
              >
                {existing ? existing.status : 'New'}
              </span>
            </div>

            <div className="form-grid">
              <div className="field">
                <label htmlFor="cancel-by">Canceled by</label>
                <select
                  className="select"
                  id="cancel-by"
                  value={canceledBy}
                  onChange={(event) =>
                    setCanceledBy(event.target.value as CanceledBy)
                  }
                >
                  <option value="student">Student</option>
                  <option value="teacher">Teacher</option>
                  <option value="centre">Centre</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="cancel-date-field">Original date</label>
                <input
                  className="input"
                  id="cancel-date-field"
                  value={existing?.date ?? date}
                  readOnly
                />
              </div>
              <div className="field field-wide">
                <label htmlFor="cancel-reason">Reason</label>
                <textarea
                  className="textarea"
                  id="cancel-reason"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Sebab pembatalan…"
                  required
                />
              </div>
            </div>
          </section>

          {existing ? (
            <section className="card card-pad form-card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Follow-up</h3>
                  <p className="card-subtitle">
                    Status dan nota susulan pembatalan.
                  </p>
                </div>
              </div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="cancel-status">Status</label>
                  <select
                    className="select"
                    id="cancel-status"
                    value={status}
                    onChange={(event) =>
                      setStatus(event.target.value as CancellationStatus)
                    }
                  >
                    <option value="pending">Pending</option>
                    <option value="rescheduled">Rescheduled</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="cancel-follow-up">Follow up at</label>
                  <input
                    className="input"
                    id="cancel-follow-up"
                    type="datetime-local"
                    value={followUpAt}
                    onChange={(event) => setFollowUpAt(event.target.value)}
                  />
                </div>
                <div className="field field-wide">
                  <label htmlFor="cancel-follow-remarks">Follow-up remarks</label>
                  <textarea
                    className="textarea"
                    id="cancel-follow-remarks"
                    value={followUpRemarks}
                    onChange={(event) =>
                      setFollowUpRemarks(event.target.value)
                    }
                  />
                </div>
              </div>
            </section>
          ) : null}
        </div>

        <aside className="span-4" aria-label="Cancellation summary">
          <div className="form-stack">
            <article className="card card-pad">
              <div className="student-summary-head">
                <span className="avatar">
                  {classInfo?.studentName
                    ?.split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((part) => part[0]?.toUpperCase() ?? '')
                    .join('') || 'ST'}
                </span>
                <span>
                  <span className="cell-person-name">
                    {classInfo?.studentName ?? 'Kelas'}
                  </span>
                  <span className="cell-person-meta">
                    {classInfo?.studentMode?.toUpperCase() ?? '—'} ·{' '}
                    {classInfo?.teacherCode ?? '—'}
                  </span>
                </span>
              </div>
              <div className="summary-list">
                <div className="summary-row">
                  <span>Teacher</span>
                  <strong>{classInfo?.teacherName ?? '—'}</strong>
                </div>
                <div className="summary-row">
                  <span>Module</span>
                  <strong>{classInfo?.moduleName ?? '—'}</strong>
                </div>
                <div className="summary-row">
                  <span>Date</span>
                  <strong>{existing?.date ?? date}</strong>
                </div>
                <div className="summary-row">
                  <span>Recorded as</span>
                  <strong>{existing ? existing.status : 'Cancellation'}</strong>
                </div>
              </div>
            </article>

            <section className="card card-pad form-card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Reschedule</h3>
                  <p className="card-subtitle">
                    Isi tarikh dan masa baru jika kelas dijadual semula.
                  </p>
                </div>
                <RefreshCw className="icon" aria-hidden="true" />
              </div>
              <div className="field">
                <label htmlFor="cancel-new-date">New date</label>
                <input
                  className="input"
                  id="cancel-new-date"
                  type="date"
                  value={newDate}
                  onChange={(event) => setNewDate(event.target.value)}
                />
              </div>
              <div className="field" style={{ marginTop: '12px' }}>
                <label htmlFor="cancel-new-time">New time</label>
                <input
                  className="input"
                  id="cancel-new-time"
                  type="time"
                  value={newTime}
                  onChange={(event) => setNewTime(event.target.value)}
                />
              </div>
              <p className="helper" style={{ marginTop: '10px' }}>
                Tarikh baru akan muncul dalam senarai kelas pada hari tersebut.
              </p>
            </section>

            <div className="form-actions">
              <Link className="btn btn-secondary" to="/lessons">
                Cancel
              </Link>
              <button
                className="btn btn-primary"
                type="submit"
                disabled={saving}
              >
                {saving ? (
                  <Loader2 className="icon" aria-hidden="true" />
                ) : (
                  <CalendarX2 className="icon" aria-hidden="true" />
                )}
                {saving
                  ? 'Menyimpan…'
                  : existing
                    ? 'Save cancellation'
                    : 'Record cancellation'}
              </button>
            </div>
          </div>
        </aside>
      </form>
    </>
  )
}
