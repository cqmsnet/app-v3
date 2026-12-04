import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Edit3, History } from 'lucide-react'
import { getLessonDetail, type LessonDetail } from '../lib/lessons'

const statusLabels: Record<string, string> = {
  pending: 'Menunggu',
  approved: 'Diluluskan',
  rejected: 'Ditolak',
}

const statusBadge: Record<string, string> = {
  pending: 'badge-warning',
  approved: 'badge-success',
  rejected: 'badge-neutral',
}

function readChecklist(raw: string | null) {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return Object.entries(parsed).map(([key, value]) => ({
        key,
        value: String(value),
      }))
    }
  } catch {
    return []
  }
  return []
}

export function LessonDetailPage() {
  const { uuid } = useParams<{ uuid: string }>()
  const [lesson, setLesson] = useState<LessonDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!uuid) return
    let active = true
    setLoading(true)
    getLessonDetail(uuid)
      .then((data) => {
        if (active) setLesson(data)
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Pelajaran tidak dapat dimuatkan.',
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [uuid])

  if (loading) {
    return (
      <section className="card card-pad">
        <p className="muted">Memuatkan pelajaran…</p>
      </section>
    )
  }

  if (error || !lesson) {
    return (
      <section className="card card-pad">
        <p className="form-error">{error ?? 'Pelajaran tidak ditemui.'}</p>
        <Link className="btn btn-secondary" to="/lesson-history">
          <ArrowLeft className="icon" aria-hidden="true" />
          Back to lesson history
        </Link>
      </section>
    )
  }

  const checklist = readChecklist(lesson.checklist)

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Lessons</span>
          <h2>{lesson.studentName}</h2>
          <p>
            {lesson.date} · {lesson.teacherCode} ·{' '}
            {lesson.moduleName ?? 'No module'}
          </p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/lesson-history">
            <ArrowLeft className="icon" aria-hidden="true" />
            Back to history
          </Link>
          <Link
            className="btn btn-primary"
            to={`/lesson-score?classUuid=${lesson.classUuid}&date=${lesson.date}`}
          >
            <Edit3 className="icon" aria-hidden="true" />
            Edit score
          </Link>
        </div>
      </section>

      <section className="grid-12">
        <article className="card card-pad span-7">
          <div className="card-header">
            <div>
              <h3 className="card-title">Lesson details</h3>
              <p className="card-subtitle">Rekod skor dan kemajuan</p>
            </div>
            <span
              className={`badge ${
                lesson.attended ? 'badge-success' : 'badge-warning'
              }`}
            >
              {lesson.attended ? 'Hadir' : 'Tidak Hadir'}
            </span>
          </div>
          <div className="info-grid">
            <div className="info-item">
              <span>Student</span>
              <strong>{lesson.studentName}</strong>
            </div>
            <div className="info-item">
              <span>Teacher</span>
              <strong>
                {lesson.teacherCode} · {lesson.teacherName}
              </strong>
            </div>
            <div className="info-item">
              <span>Date</span>
              <strong>{lesson.date}</strong>
            </div>
            <div className="info-item">
              <span>Time</span>
              <strong>
                {lesson.timeStart ?? '—'}
                {lesson.timeEnd ? `–${lesson.timeEnd}` : ''}
              </strong>
            </div>
            <div className="info-item">
              <span>Module</span>
              <strong>{lesson.moduleName ?? '—'}</strong>
            </div>
            <div className="info-item">
              <span>Chapter</span>
              <strong>{lesson.chapter ?? '—'}</strong>
            </div>
            <div className="info-item">
              <span>Page</span>
              <strong>
                {lesson.pageFrom ?? '—'}
                {lesson.pageTo != null ? `–${lesson.pageTo}` : ''}
              </strong>
            </div>
            <div className="info-item">
              <span>Grade</span>
              <strong>{lesson.grade ?? '—'}</strong>
            </div>
            <div className="info-item">
              <span>Credit</span>
              <strong>{lesson.credit}</strong>
            </div>
            <div className="info-item">
              <span>Credit hour</span>
              <strong>{lesson.creditHour}</strong>
            </div>
            <div className="info-item info-item-wide">
              <span>Remarks</span>
              <strong>{lesson.remarks ?? '—'}</strong>
            </div>
            {lesson.absentReason ? (
              <div className="info-item info-item-wide">
                <span>Absent reason</span>
                <strong>{lesson.absentReason}</strong>
              </div>
            ) : null}
            {lesson.correctionReason ? (
              <div className="info-item info-item-wide">
                <span>Correction reason</span>
                <strong>{lesson.correctionReason}</strong>
              </div>
            ) : null}
          </div>
        </article>

        <article className="card card-pad span-5">
          <div className="card-header">
            <div>
              <h3 className="card-title">Checklist</h3>
              <p className="card-subtitle">Keputusan semakan kemahiran</p>
            </div>
          </div>
          {checklist.length === 0 ? (
            <p className="muted">Tiada checklist direkodkan.</p>
          ) : (
            <div className="checklist">
              {checklist.map((item) => (
                <div className="check-item" key={item.key}>
                  <span>{item.key}</span>
                  <strong>{item.value}</strong>
                </div>
              ))}
            </div>
          )}

          <div className="summary-list" style={{ marginTop: '16px' }}>
            <div className="summary-row">
              <span>Created by</span>
              <strong>{lesson.createdByName ?? '—'}</strong>
            </div>
            <div className="summary-row">
              <span>Created at</span>
              <strong>{lesson.createdAt}</strong>
            </div>
            {lesson.correctedAt ? (
              <div className="summary-row">
                <span>Corrected at</span>
                <strong>{lesson.correctedAt}</strong>
              </div>
            ) : null}
            <div className="summary-row">
              <span>Class</span>
              <strong>
                <Link to={`/classes/${lesson.classUuid}`}>View class</Link>
              </strong>
            </div>
          </div>
        </article>
      </section>

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Corrections</h3>
            <p className="card-subtitle">Sejarah permohonan pembetulan</p>
          </div>
          <span className="badge badge-neutral">
            <History className="icon" aria-hidden="true" />
            {lesson.corrections.length} rekod
          </span>
        </div>

        {lesson.corrections.length === 0 ? (
          <div className="table-empty">
            <p>Tiada permohonan pembetulan untuk pelajaran ini.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Created</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Decision note</th>
                  <th>Decided at</th>
                </tr>
              </thead>
              <tbody>
                {lesson.corrections.map((row) => (
                  <tr key={row.uuid}>
                    <td className="num">{row.createdAt}</td>
                    <td>{row.reason}</td>
                    <td>
                      <span
                        className={`badge ${
                          statusBadge[row.status] ?? 'badge-neutral'
                        }`}
                      >
                        {statusLabels[row.status] ?? row.status}
                      </span>
                    </td>
                    <td>{row.decisionNote ?? '—'}</td>
                    <td className="num">{row.decidedAt ?? '—'}</td>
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
