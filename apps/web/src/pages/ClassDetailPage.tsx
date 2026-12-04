import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRightLeft, CalendarDays, StopCircle } from 'lucide-react'
import {
  endClass,
  getClass,
  getClassOptions,
  transferClass,
  type ClassDetail,
  type ClassOptions,
  type ClassStatus,
} from '../lib/classes'

const statusLabels: Record<ClassStatus, string> = {
  active: 'Aktif',
  inactive: 'Tidak Aktif',
  rescheduled: 'Dijadual Semula',
  removed: 'Tamat',
}

const statusClasses: Record<ClassStatus, string> = {
  active: 'badge-success',
  inactive: 'badge-warning',
  rescheduled: 'badge-info',
  removed: 'badge-neutral',
}

const today = new Date().toISOString().slice(0, 10)

export function ClassDetailPage() {
  const { uuid } = useParams<{ uuid: string }>()
  const navigate = useNavigate()
  const [detail, setDetail] = useState<ClassDetail | null>(null)
  const [options, setOptions] = useState<ClassOptions | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [newTeacher, setNewTeacher] = useState('')
  const [newModule, setNewModule] = useState('')
  const [transferDate, setTransferDate] = useState(today)
  const [transferRemarks, setTransferRemarks] = useState('')
  const [transferring, setTransferring] = useState(false)
  const [endReason, setEndReason] = useState('')
  const [ending, setEnding] = useState(false)

  const load = async () => {
    if (!uuid) return
    setLoading(true)
    try {
      const [classDetail, classOptions] = await Promise.all([
        getClass(uuid),
        getClassOptions(),
      ])
      setDetail(classDetail)
      setOptions(classOptions)
      setNewModule(classDetail.moduleId ? String(classDetail.moduleId) : '')
      setError(null)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Kelas tidak dapat dimuatkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uuid])

  if (loading) {
    return (
      <section className="card card-pad">
        <p className="muted">Memuatkan kelas…</p>
      </section>
    )
  }

  if (error || !detail) {
    return (
      <section className="card card-pad">
        <p className="form-error">{error ?? 'Kelas tidak ditemui.'}</p>
        <Link className="btn btn-secondary" to="/classes">
          <ArrowLeft className="icon" aria-hidden="true" />
          Back to classes
        </Link>
      </section>
    )
  }

  const isActive = detail.status === 'active'

  return (
    <>
      <section className="teacher-header">
        <div className="teacher-identity">
          <span className="teacher-avatar">
            {detail.studentName
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((part) => part[0]?.toUpperCase() ?? '')
              .join('') || 'CL'}
          </span>
          <div>
            <span className="eyebrow">Class profile</span>
            <h2>{detail.studentName}</h2>
            <div className="teacher-meta">
              <span className={`badge ${statusClasses[detail.status]}`}>
                {statusLabels[detail.status]}
              </span>
              <span className="dot" />
              <span>{detail.teacherCode}</span>
              <span className="dot" />
              <span>{detail.moduleName || 'No module'}</span>
              <span className="dot" />
              <span>Started {detail.startedAt}</span>
            </div>
          </div>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/classes">
            <ArrowLeft className="icon" aria-hidden="true" />
            Back
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="grid-12">
        <article className="card card-pad span-7">
          <div className="card-header">
            <div>
              <h3 className="card-title">Class details</h3>
              <p className="card-subtitle">Student, teacher and module</p>
            </div>
          </div>
          <div className="info-grid">
            <div className="info-item">
              <span>Student</span>
              <strong>{detail.studentName}</strong>
            </div>
            <div className="info-item">
              <span>Teacher</span>
              <strong>{detail.teacherCode} · {detail.teacherName}</strong>
            </div>
            <div className="info-item">
              <span>Module</span>
              <strong>{detail.moduleName || '—'}</strong>
            </div>
            <div className="info-item">
              <span>Chapter</span>
              <strong>{detail.chapter || '—'}</strong>
            </div>
            <div className="info-item">
              <span>Started</span>
              <strong>{detail.startedAt}</strong>
            </div>
            <div className="info-item">
              <span>Ended</span>
              <strong>{detail.endedAt || '—'}</strong>
            </div>
            <div className="info-item info-item-wide">
              <span>Remarks</span>
              <strong>{detail.remarks || '—'}</strong>
            </div>
          </div>
        </article>

        <article className="card card-pad span-5">
          <div className="card-header">
            <div>
              <h3 className="card-title">Class actions</h3>
              <p className="card-subtitle">
                Pindah guru atau tamatkan kelas aktif.
              </p>
            </div>
          </div>

          {isActive ? (
            <div className="form-stack">
              <div className="field">
                <label htmlFor="transfer-teacher">Transfer to teacher</label>
                <select
                  className="select"
                  id="transfer-teacher"
                  value={newTeacher}
                  onChange={(event) => setNewTeacher(event.target.value)}
                >
                  <option value="">Choose teacher</option>
                  {options?.teachers
                    .filter((teacher) => teacher.uuid !== detail.teacherUuid)
                    .map((teacher) => (
                      <option key={teacher.uuid} value={teacher.uuid}>
                        {teacher.code} · {teacher.name}
                      </option>
                    ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="transfer-module">Module</label>
                <select
                  className="select"
                  id="transfer-module"
                  value={newModule}
                  onChange={(event) => setNewModule(event.target.value)}
                >
                  <option value="">No module</option>
                  {options?.modules.map((module) => (
                    <option key={module.id} value={module.id}>
                      {module.name} · {module.chapter}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="transfer-date">Start date</label>
                <input
                  className="input"
                  id="transfer-date"
                  type="date"
                  value={transferDate}
                  onChange={(event) => setTransferDate(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="transfer-remarks">Remarks</label>
                <input
                  className="input"
                  id="transfer-remarks"
                  value={transferRemarks}
                  onChange={(event) => setTransferRemarks(event.target.value)}
                />
              </div>
              <button
                className="btn btn-primary"
                type="button"
                disabled={!newTeacher || transferring}
                onClick={async () => {
                  if (!uuid || !newTeacher) return
                  setTransferring(true)
                  try {
                    const result = await transferClass(uuid, {
                      teacherUuid: newTeacher,
                      moduleId: newModule ? Number(newModule) : null,
                      startedAt: transferDate,
                      remarks: transferRemarks || null,
                    })
                    navigate(`/classes/${result.classUuid}`)
                  } catch (requestError) {
                    setError(
                      requestError instanceof Error
                        ? requestError.message
                        : 'Kelas tidak dapat dipindahkan.',
                    )
                  } finally {
                    setTransferring(false)
                  }
                }}
              >
                <ArrowRightLeft className="icon" aria-hidden="true" />
                {transferring ? 'Memindahkan…' : 'Transfer class'}
              </button>

              <div className="field" style={{ marginTop: '10px' }}>
                <label htmlFor="end-reason">End class reason</label>
                <input
                  className="input"
                  id="end-reason"
                  value={endReason}
                  onChange={(event) => setEndReason(event.target.value)}
                />
              </div>
              <button
                className="btn btn-secondary"
                type="button"
                disabled={!endReason || ending}
                onClick={async () => {
                  if (!uuid || !endReason) return
                  setEnding(true)
                  try {
                    await endClass(uuid, { reason: endReason })
                    setEndReason('')
                    await load()
                  } catch (requestError) {
                    setError(
                      requestError instanceof Error
                        ? requestError.message
                        : 'Kelas tidak dapat ditamatkan.',
                    )
                  } finally {
                    setEnding(false)
                  }
                }}
              >
                <StopCircle className="icon" aria-hidden="true" />
                {ending ? 'Menamatkan…' : 'End class'}
              </button>
            </div>
          ) : (
            <p className="card-subtitle">
              Kelas ini tidak aktif. Tiada tindakan tersedia.
            </p>
          )}
        </article>
      </section>

      <section className="grid-12 dashboard-lower">
        <article className="card table-card span-7">
          <div className="card-header">
            <div>
              <h3 className="card-title">Class history</h3>
              <p className="card-subtitle">Semua kelas untuk pelajar ini</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Started</th>
                  <th>Teacher</th>
                  <th>Module</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {detail.studentClasses.map((row) => (
                  <tr key={row.uuid}>
                    <td className="num">{row.startedAt}</td>
                    <td>{row.teacherCode}</td>
                    <td>{row.moduleName || '—'}</td>
                    <td>
                      <span className={`badge ${statusClasses[row.status]}`}>
                        {statusLabels[row.status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="card table-card span-5">
          <div className="card-header">
            <div>
              <h3 className="card-title">Recent lessons</h3>
              <p className="card-subtitle">Kelas ini</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Grade</th>
                  <th>Credit</th>
                </tr>
              </thead>
              <tbody>
                {detail.lessons.map((lesson) => (
                  <tr key={lesson.uuid}>
                    <td className="num">{lesson.date}</td>
                    <td>{lesson.grade || '—'}</td>
                    <td className="num">{lesson.credit}</td>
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
            <h3 className="card-title">Weekly schedule</h3>
            <p className="card-subtitle">
              {detail.classSchedules.length} slot mingguan untuk kelas ini
            </p>
          </div>
          <Link
            className="btn btn-secondary btn-sm"
            to={`/teachers/${detail.teacherUuid}/schedule`}
          >
            Manage schedule
          </Link>
        </div>

        {detail.classSchedules.length === 0 ? (
          <div className="table-empty">
            <p>Kelas ini belum mempunyai slot mingguan.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Time</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {detail.classSchedules.map((slot) => (
                  <tr key={slot.uuid}>
                    <td className="day-capitalize">{slot.day}</td>
                    <td className="num">
                      {slot.startTime}–{slot.endTime}
                    </td>
                    <td>
                      <span className="badge badge-success">
                        {slot.status}
                      </span>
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
