import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { ArrowLeft, Save } from 'lucide-react'
import type { SessionData } from '../lib/api'
import {
  createTeacher,
  getTeacher,
  updateTeacher,
  type TeacherDetail,
  type TeacherInput,
  type TeacherStatus,
  type TeacherTerm,
  type TeacherType,
} from '../lib/teachers'

interface FormState {
  name: string
  email: string
  phone: string
  code: string
  type: TeacherType
  status: TeacherStatus
  joinedAt: string
  legacyPayGrade: string
  occupation: string
  address: string
  state: string
  country: string
  dob: string
  gender: string
  maritalStatus: string
  bankNo: string
  bankName: string
  teacherGrade: string
  teacherEducation: string
  teacherDescription: string
  terma: TeacherTerm
  startMonth: string
  probationMonth: string
}

const today = new Date().toISOString().slice(0, 10)
const currentMonth = new Date().toISOString().slice(0, 7)

const emptyForm: FormState = {
  name: '',
  email: '',
  phone: '',
  code: '',
  type: 'teacher',
  status: 'active',
  joinedAt: today,
  legacyPayGrade: '',
  occupation: '',
  address: '',
  state: '',
  country: '',
  dob: '',
  gender: '',
  maritalStatus: '',
  bankNo: '',
  bankName: '',
  teacherGrade: '',
  teacherEducation: '',
  teacherDescription: '',
  terma: 'probation',
  startMonth: currentMonth,
  probationMonth: '',
}

function formFromTeacher(teacher: TeacherDetail): FormState {
  const currentTerm = teacher.terms[0]

  return {
    name: teacher.name,
    email: teacher.email || '',
    phone: teacher.phone,
    code: teacher.code,
    type: teacher.type,
    status: teacher.status,
    joinedAt: teacher.joinedAt,
    legacyPayGrade: teacher.legacyPayGrade || '',
    occupation: teacher.userProfile?.occupation || '',
    address: teacher.userProfile?.address || '',
    state: teacher.userProfile?.state || '',
    country: teacher.userProfile?.country || '',
    dob: teacher.userProfile?.dob || '',
    gender: teacher.userProfile?.gender || '',
    maritalStatus: teacher.userProfile?.maritalStatus || '',
    bankNo: teacher.profile?.bankNo || '',
    bankName: teacher.profile?.bankName || '',
    teacherGrade: teacher.profile?.teacherGrade || '',
    teacherEducation: teacher.profile?.teacherEducation || '',
    teacherDescription: teacher.profile?.teacherDescription || '',
    terma: currentTerm?.terma || 'probation',
    startMonth: currentTerm?.startMonth || currentMonth,
    probationMonth: currentTerm?.probationMonth
      ? String(currentTerm.probationMonth)
      : '',
  }
}

export function TeacherFormPage() {
  const { uuid } = useParams<{ uuid: string }>()
  const navigate = useNavigate()
  const session = useOutletContext<SessionData>()
  const isSuperAdmin = session.roles.includes('super_admin')
  const isEdit = Boolean(uuid)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!uuid) return
    let active = true

    getTeacher(uuid)
      .then((teacher) => {
        if (active) setForm(formFromTeacher(teacher))
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Profil guru tidak dapat dimuatkan.',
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

    const payload: TeacherInput = {
      name: form.name.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim(),
      code: form.code.trim(),
      type: form.type,
      status: form.status,
      joinedAt: form.joinedAt,
      legacyPayGrade: form.legacyPayGrade || null,
      occupation: form.occupation || null,
      address: form.address || null,
      state: form.state || null,
      country: form.country || null,
      dob: form.dob || null,
      gender: form.gender
        ? (form.gender as 'male' | 'female')
        : null,
      maritalStatus: form.maritalStatus
        ? (form.maritalStatus as
            | 'single'
            | 'married'
            | 'divorced'
            | 'widowed')
        : null,
      bankNo: form.bankNo || null,
      bankName: form.bankName || null,
      teacherGrade: form.teacherGrade || null,
      teacherEducation: form.teacherEducation || null,
      teacherDescription: form.teacherDescription || null,
      terma: form.terma,
      startMonth: form.startMonth,
      probationMonth: form.probationMonth
        ? Number(form.probationMonth)
        : null,
    }

    try {
      if (uuid) {
        await updateTeacher(uuid, payload)
        navigate(`/teachers/${uuid}`)
      } else {
        const result = await createTeacher(payload)
        navigate(`/teachers/${result.teacherUuid}`)
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Guru tidak dapat disimpan.',
      )
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <section className="card card-pad">
        <p className="muted">Memuatkan butiran guru…</p>
      </section>
    )
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Teachers</span>
          <h2>{isEdit ? 'Edit teacher' : 'Add teacher'}</h2>
          <p>
            {isEdit
              ? 'Kemas kini profil, status dan terma pengajaran guru.'
              : 'Daftarkan guru dan akaun pengguna dalam satu langkah.'}
          </p>
        </div>
        <div className="hero-actions">
          <Link
            className="btn btn-secondary"
            to={uuid ? `/teachers/${uuid}` : '/teachers'}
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
                Maklumat utama yang digunakan untuk carian dan pengenalan.
              </p>
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="teacher-name">Full name</label>
              <input
                className="input"
                id="teacher-name"
                value={form.name}
                onChange={(event) => setField('name', event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="teacher-code">Teacher code</label>
              <input
                className="input"
                id="teacher-code"
                value={form.code}
                onChange={(event) => setField('code', event.target.value)}
                disabled={isEdit && !isSuperAdmin}
                required
              />
              {isEdit && !isSuperAdmin ? (
                <p className="helper">
                  Hanya Super Admin boleh mengubah kod guru.
                </p>
              ) : null}
            </div>
            <div className="field">
              <label htmlFor="teacher-email">Email</label>
              <input
                className="input"
                id="teacher-email"
                type="email"
                value={form.email}
                onChange={(event) => setField('email', event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="teacher-phone">Phone</label>
              <input
                className="input"
                id="teacher-phone"
                value={form.phone}
                onChange={(event) => setField('phone', event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="teacher-type">Type</label>
              <select
                className="select"
                id="teacher-type"
                value={form.type}
                onChange={(event) =>
                  setField('type', event.target.value as TeacherType)
                }
              >
                <option value="teacher">Guru</option>
                <option value="supervisor">Penyelia</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="teacher-status">Status</label>
              <select
                className="select"
                id="teacher-status"
                value={form.status}
                onChange={(event) =>
                  setField('status', event.target.value as TeacherStatus)
                }
              >
                <option value="active">Aktif</option>
                <option value="inactive">Tidak Aktif</option>
                <option value="probation">Probation</option>
                <option value="terminated">Berhenti</option>
              </select>
            </div>
          </div>
        </section>

        <section className="card card-pad form-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Profile</h3>
              <p className="card-subtitle">
                Maklumat peribadi dan hubungan.
              </p>
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="teacher-occupation">Occupation</label>
              <input
                className="input"
                id="teacher-occupation"
                value={form.occupation}
                onChange={(event) => setField('occupation', event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="teacher-gender">Gender</label>
              <select
                className="select"
                id="teacher-gender"
                value={form.gender}
                onChange={(event) => setField('gender', event.target.value)}
              >
                <option value="">—</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="teacher-dob">Date of birth</label>
              <input
                className="input"
                id="teacher-dob"
                type="date"
                value={form.dob}
                onChange={(event) => setField('dob', event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="teacher-marital">Marital status</label>
              <select
                className="select"
                id="teacher-marital"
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
              <label htmlFor="teacher-state">State</label>
              <input
                className="input"
                id="teacher-state"
                value={form.state}
                onChange={(event) => setField('state', event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="teacher-country">Country</label>
              <input
                className="input"
                id="teacher-country"
                value={form.country}
                onChange={(event) => setField('country', event.target.value)}
              />
            </div>
            <div className="field field-wide">
              <label htmlFor="teacher-address">Address</label>
              <textarea
                className="textarea"
                id="teacher-address"
                value={form.address}
                onChange={(event) => setField('address', event.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="card card-pad form-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Employment</h3>
              <p className="card-subtitle">
                Tarikh mula, terma dan gred legasi.
              </p>
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="teacher-joined">Joined date</label>
              <input
                className="input"
                id="teacher-joined"
                type="date"
                value={form.joinedAt}
                onChange={(event) => setField('joinedAt', event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="teacher-term">Payout term</label>
              <select
                className="select"
                id="teacher-term"
                value={form.terma}
                onChange={(event) =>
                  setField('terma', event.target.value as TeacherTerm)
                }
              >
                <option value="probation">Probation</option>
                <option value="fulltime">Full Time</option>
                <option value="parttime">Part Time</option>
                <option value="supervisor">Penyelia</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="teacher-term-start">Term start month</label>
              <input
                className="input"
                id="teacher-term-start"
                type="month"
                value={form.startMonth}
                onChange={(event) => setField('startMonth', event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="teacher-probation">Probation month</label>
              <input
                className="input"
                id="teacher-probation"
                type="number"
                min="1"
                max="5"
                value={form.probationMonth}
                onChange={(event) =>
                  setField('probationMonth', event.target.value)
                }
              />
            </div>
            <div className="field">
              <label htmlFor="teacher-pay-grade">Legacy pay grade</label>
              <select
                className="select"
                id="teacher-pay-grade"
                value={form.legacyPayGrade}
                onChange={(event) =>
                  setField('legacyPayGrade', event.target.value)
                }
              >
                <option value="">—</option>
                <option value="ft">FT</option>
                <option value="pt">PT</option>
                <option value="ftp">FTP</option>
              </select>
            </div>
          </div>
        </section>

        <section className="card card-pad form-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Bank details</h3>
              <p className="card-subtitle">
                Maklumat bank untuk rujukan pembayaran manual.
              </p>
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="teacher-bank-name">Bank name</label>
              <input
                className="input"
                id="teacher-bank-name"
                value={form.bankName}
                onChange={(event) => setField('bankName', event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="teacher-bank-no">Bank account</label>
              <input
                className="input"
                id="teacher-bank-no"
                value={form.bankNo}
                onChange={(event) => setField('bankNo', event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="teacher-grade">Teacher grade</label>
              <input
                className="input"
                id="teacher-grade"
                value={form.teacherGrade}
                onChange={(event) =>
                  setField('teacherGrade', event.target.value)
                }
              />
            </div>
            <div className="field">
              <label htmlFor="teacher-education">Education</label>
              <input
                className="input"
                id="teacher-education"
                value={form.teacherEducation}
                onChange={(event) =>
                  setField('teacherEducation', event.target.value)
                }
              />
            </div>
            <div className="field field-wide">
              <label htmlFor="teacher-description">Description</label>
              <textarea
                className="textarea"
                id="teacher-description"
                value={form.teacherDescription}
                onChange={(event) =>
                  setField('teacherDescription', event.target.value)
                }
              />
            </div>
          </div>
        </section>

        <div className="form-actions form-actions-sticky">
          <Link
            className="btn btn-secondary"
            to={uuid ? `/teachers/${uuid}` : '/teachers'}
          >
            Cancel
          </Link>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            <Save className="icon" aria-hidden="true" />
            {saving ? 'Menyimpan…' : 'Save teacher'}
          </button>
        </div>
      </form>
    </>
  )
}
