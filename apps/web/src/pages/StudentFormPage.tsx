import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Save } from 'lucide-react'
import {
  createStudent,
  getStudent,
  getStudentOptions,
  updateStudent,
  type StudentDetail,
  type StudentInput,
  type StudentMode,
  type StudentOptions,
} from '../lib/students'

interface FormState {
  name: string
  email: string
  phone: string
  intake: string
  mode: string
  teacherUuid: string
  currentPackageCode: string
  defaultPackageCode: string
  occupation: string
  address: string
  state: string
  country: string
  dob: string
  gender: string
  maritalStatus: string
  joinReason: string
  goal: string
  prevExperience: string
  tag: string
}

const today = new Date().toISOString().slice(0, 10)

const emptyForm: FormState = {
  name: '',
  email: '',
  phone: '',
  intake: today,
  mode: '',
  teacherUuid: '',
  currentPackageCode: '',
  defaultPackageCode: '',
  occupation: '',
  address: '',
  state: '',
  country: '',
  dob: '',
  gender: '',
  maritalStatus: '',
  joinReason: '',
  goal: '',
  prevExperience: '',
  tag: '',
}

function formFromStudent(student: StudentDetail): FormState {
  return {
    name: student.name,
    email: student.email || '',
    phone: student.phone,
    intake: student.intake,
    mode: student.mode,
    teacherUuid: student.teacherUuid || '',
    currentPackageCode: student.currentPackage?.code || '',
    defaultPackageCode: student.defaultPackage?.code || '',
    occupation: student.userProfile?.occupation || '',
    address: student.userProfile?.address || '',
    state: student.userProfile?.state || '',
    country: student.userProfile?.country || '',
    dob: student.userProfile?.dob || '',
    gender: student.userProfile?.gender || '',
    maritalStatus: student.userProfile?.maritalStatus || '',
    joinReason: student.profile?.joinReason || '',
    goal: student.profile?.goal || '',
    prevExperience: student.profile?.prevExperience || '',
    tag: student.profile?.tag || '',
  }
}

export function StudentFormPage() {
  const { uuid } = useParams<{ uuid: string }>()
  const navigate = useNavigate()
  const isEdit = Boolean(uuid)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [options, setOptions] = useState<StudentOptions | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    Promise.all([getStudentOptions(), uuid ? getStudent(uuid) : Promise.resolve(null)])
      .then(([optionData, student]) => {
        if (!active) return
        setOptions(optionData)
        if (student) setForm(formFromStudent(student))
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Maklumat pelajar tidak dapat dimuatkan.',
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

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError(null)

    const payload: StudentInput = {
      name: form.name.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim(),
      intake: form.intake,
      mode: form.mode ? (form.mode as StudentMode) : undefined,
      teacherUuid: form.teacherUuid || null,
      currentPackageCode: form.currentPackageCode || null,
      defaultPackageCode: form.defaultPackageCode || null,
      occupation: form.occupation || null,
      address: form.address || null,
      state: form.state || null,
      country: form.country || null,
      dob: form.dob || null,
      gender: form.gender ? (form.gender as 'male' | 'female') : null,
      maritalStatus: form.maritalStatus
        ? (form.maritalStatus as
            | 'single'
            | 'married'
            | 'divorced'
            | 'widowed')
        : null,
      joinReason: form.joinReason || null,
      goal: form.goal || null,
      prevExperience: form.prevExperience || null,
      tag: form.tag || null,
    }

    try {
      if (uuid) {
        await updateStudent(uuid, payload)
        navigate(`/student/${uuid}`)
      } else {
        const result = await createStudent(payload)
        navigate(`/student/${result.studentUuid}`)
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Pelajar tidak dapat disimpan.',
      )
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <section className="card card-pad">
        <p className="muted">Memuatkan butiran pelajar…</p>
      </section>
    )
  }

  const teacherOptions = [...(options?.teachers ?? [])].sort((left, right) =>
    left.name.localeCompare(right.name, 'ms', { sensitivity: 'base' }),
  )

  return (
    <>
      <section className="hero-row">
        <div>
          <h2>{isEdit ? 'Edit student' : 'Add student'}</h2>
          <p>
            {isEdit
              ? 'Kemas kini profil, guru dan pakej pelajar.'
              : 'Daftarkan pelajar, guru dan pakej permulaan.'}
          </p>
        </div>
        <div className="hero-actions">
          <Link
            className="btn btn-secondary"
            to={uuid ? `/student/${uuid}` : '/students'}
          >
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
              <h3 className="card-title">Basic information</h3>
              <p className="card-subtitle">
                Maklumat utama pelajar dan hubungan.
              </p>
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="student-name">Full name</label>
              <input
                className="input"
                id="student-name"
                value={form.name}
                onChange={(event) => setField('name', event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="student-email">Email</label>
              <input
                className="input"
                id="student-email"
                type="email"
                value={form.email}
                onChange={(event) => setField('email', event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="student-phone">Phone</label>
              <input
                className="input"
                id="student-phone"
                value={form.phone}
                onChange={(event) => setField('phone', event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="student-intake">Intake date</label>
              <input
                className="input"
                id="student-intake"
                type="date"
                value={form.intake}
                onChange={(event) => setField('intake', event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="student-teacher">Teacher</label>
              <select
                className="select"
                id="student-teacher"
                value={form.teacherUuid}
                onChange={(event) => setField('teacherUuid', event.target.value)}
              >
                <option value="">—</option>
                {teacherOptions.map((teacher) => (
                  <option key={teacher.uuid} value={teacher.uuid}>
                    {teacher.name} · {teacher.code}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="student-mode">Mode</label>
              <select
                className="select"
                id="student-mode"
                value={form.mode}
                onChange={(event) => setField('mode', event.target.value)}
              >
                <option value="">From package</option>
                <option value="kbo">KBO</option>
                <option value="kbi">KBI</option>
                <option value="kbb">KBB</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="student-package">Current package</label>
              <select
                className="select"
                id="student-package"
                value={form.currentPackageCode}
                onChange={(event) =>
                  setField('currentPackageCode', event.target.value)
                }
              >
                <option value="">—</option>
                {options?.packages.map((pkg) => (
                  <option key={pkg.id} value={pkg.code}>
                    {pkg.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="student-default-package">Default package</label>
              <select
                className="select"
                id="student-default-package"
                value={form.defaultPackageCode}
                onChange={(event) =>
                  setField('defaultPackageCode', event.target.value)
                }
              >
                <option value="">Same as current</option>
                {options?.packages.map((pkg) => (
                  <option key={pkg.id} value={pkg.code}>
                    {pkg.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <section className="card card-pad form-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Profile</h3>
              <p className="card-subtitle">
                Maklumat peribadi dan latar belakang.
              </p>
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="student-occupation">Occupation</label>
              <input
                className="input"
                id="student-occupation"
                value={form.occupation}
                onChange={(event) => setField('occupation', event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="student-gender">Gender</label>
              <select
                className="select"
                id="student-gender"
                value={form.gender}
                onChange={(event) => setField('gender', event.target.value)}
              >
                <option value="">—</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="student-dob">Date of birth</label>
              <input
                className="input"
                id="student-dob"
                type="date"
                value={form.dob}
                onChange={(event) => setField('dob', event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="student-marital">Marital status</label>
              <select
                className="select"
                id="student-marital"
                value={form.maritalStatus}
                onChange={(event) =>
                  setField('maritalStatus', event.target.value)
                }
              >
                <option value="">—</option>
                <option value="single">Single</option>
                <option value="married">Married</option>
                <option value="divorced">Divorced</option>
                <option value="widowed">Widowed</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="student-state">State</label>
              <input
                className="input"
                id="student-state"
                value={form.state}
                onChange={(event) => setField('state', event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="student-country">Country</label>
              <input
                className="input"
                id="student-country"
                value={form.country}
                onChange={(event) => setField('country', event.target.value)}
              />
            </div>
            <div className="field field-wide">
              <label htmlFor="student-address">Address</label>
              <textarea
                className="textarea"
                id="student-address"
                value={form.address}
                onChange={(event) => setField('address', event.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="card card-pad form-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Learning background</h3>
              <p className="card-subtitle">
                Sebab menyertai, matlamat dan pengalaman sebelum ini.
              </p>
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="student-join-reason">Join reason</label>
              <input
                className="input"
                id="student-join-reason"
                value={form.joinReason}
                onChange={(event) => setField('joinReason', event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="student-tag">Tag</label>
              <input
                className="input"
                id="student-tag"
                value={form.tag}
                onChange={(event) => setField('tag', event.target.value)}
              />
            </div>
            <div className="field field-wide">
              <label htmlFor="student-goal">Goal</label>
              <textarea
                className="textarea"
                id="student-goal"
                value={form.goal}
                onChange={(event) => setField('goal', event.target.value)}
              />
            </div>
            <div className="field field-wide">
              <label htmlFor="student-prev-experience">Previous experience</label>
              <textarea
                className="textarea"
                id="student-prev-experience"
                value={form.prevExperience}
                onChange={(event) =>
                  setField('prevExperience', event.target.value)
                }
              />
            </div>
          </div>
        </section>

        <div className="form-actions form-actions-sticky">
          <Link
            className="btn btn-secondary"
            to={uuid ? `/student/${uuid}` : '/students'}
          >
            Cancel
          </Link>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            <Save className="icon" aria-hidden="true" />
            {saving ? 'Menyimpan…' : 'Save student'}
          </button>
        </div>
      </form>
    </>
  )
}
