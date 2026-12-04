import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Save } from 'lucide-react'
import {
  createClass,
  getClassOptions,
  type ClassInput,
  type ClassOptions,
} from '../lib/classes'

const today = new Date().toISOString().slice(0, 10)

export function ClassFormPage() {
  const navigate = useNavigate()
  const [options, setOptions] = useState<ClassOptions | null>(null)
  const [studentUuid, setStudentUuid] = useState('')
  const [teacherUuid, setTeacherUuid] = useState('')
  const [moduleId, setModuleId] = useState('')
  const [startedAt, setStartedAt] = useState(today)
  const [remarks, setRemarks] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    getClassOptions()
      .then((data) => {
        if (active) setOptions(data)
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Pilihan kelas tidak dapat dimuatkan.',
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError(null)

    const payload: ClassInput = {
      studentUuid,
      teacherUuid,
      moduleId: moduleId ? Number(moduleId) : null,
      startedAt,
      remarks: remarks || null,
    }

    try {
      const result = await createClass(payload)
      navigate(`/classes/${result.classUuid}`)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Kelas tidak dapat dicipta.',
      )
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <section className="card card-pad">
        <p className="muted">Memuatkan pilihan kelas…</p>
      </section>
    )
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Classes</span>
          <h2>Add class</h2>
          <p>Tetapkan pelajar, guru dan modul untuk kelas aktif.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/classes">
            <ArrowLeft className="icon" aria-hidden="true" />
            Back
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <form className="form-stack" onSubmit={handleSubmit}>
        <section className="card card-pad form-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Class assignment</h3>
              <p className="card-subtitle">
                Pelajar hanya boleh mempunyai satu kelas aktif.
              </p>
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="class-student">Student</label>
              <select
                className="select"
                id="class-student"
                value={studentUuid}
                onChange={(event) => setStudentUuid(event.target.value)}
                required
              >
                <option value="">Choose student</option>
                {options?.students.map((student) => (
                  <option key={student.uuid} value={student.uuid}>
                    {student.name} · {student.mode.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="class-teacher">Teacher</label>
              <select
                className="select"
                id="class-teacher"
                value={teacherUuid}
                onChange={(event) => setTeacherUuid(event.target.value)}
                required
              >
                <option value="">Choose teacher</option>
                {options?.teachers.map((teacher) => (
                  <option key={teacher.uuid} value={teacher.uuid}>
                    {teacher.code} · {teacher.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="class-module">Module</label>
              <select
                className="select"
                id="class-module"
                value={moduleId}
                onChange={(event) => setModuleId(event.target.value)}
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
              <label htmlFor="class-started">Start date</label>
              <input
                className="input"
                id="class-started"
                type="date"
                value={startedAt}
                onChange={(event) => setStartedAt(event.target.value)}
                required
              />
            </div>
            <div className="field field-wide">
              <label htmlFor="class-remarks">Remarks</label>
              <textarea
                className="textarea"
                id="class-remarks"
                value={remarks}
                onChange={(event) => setRemarks(event.target.value)}
              />
            </div>
          </div>
        </section>

        <div className="form-actions form-actions-sticky">
          <Link className="btn btn-secondary" to="/classes">
            Cancel
          </Link>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            <Save className="icon" aria-hidden="true" />
            {saving ? 'Menyimpan…' : 'Save class'}
          </button>
        </div>
      </form>
    </>
  )
}
