import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Lock,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react'
import {
  getTeacher,
  updateTeacherSlot,
  type Day,
  type TeacherDetail,
} from '../lib/teachers'
import {
  assignClassSchedule,
  unassignClassSchedule,
} from '../lib/schedules'

const days: Array<{ id: Day; label: string }> = [
  { id: 'monday', label: 'Mon' },
  { id: 'tuesday', label: 'Tue' },
  { id: 'wednesday', label: 'Wed' },
  { id: 'thursday', label: 'Thu' },
  { id: 'friday', label: 'Fri' },
  { id: 'saturday', label: 'Sat' },
  { id: 'sunday', label: 'Sun' },
]

const dayLabels: Record<Day, string> = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
  sunday: 'Sunday',
}

function buildTimes() {
  const times: string[] = []
  let hour = 7
  let minute = 0

  while (hour < 23) {
    times.push(
      `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    )
    minute += 30
    if (minute === 60) {
      minute = 0
      hour += 1
    }
  }

  return times
}

const times = buildTimes()

function addThirtyMinutes(time: string) {
  const [hour, minute] = time.split(':').map(Number)
  const total = (hour ?? 0) * 60 + (minute ?? 0) + 30
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(
    total % 60,
  ).padStart(2, '0')}`
}

export function TeacherSchedulePage() {
  const { uuid } = useParams<{ uuid: string }>()
  const [teacher, setTeacher] = useState<TeacherDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [savingSlot, setSavingSlot] = useState<string | null>(null)
  const [selectedSlot, setSelectedSlot] = useState<{
    day: Day
    time: string
  } | null>(null)
  const [selectedStudent, setSelectedStudent] = useState('')
  const [savingAssignment, setSavingAssignment] = useState(false)

  const load = async (silent = false) => {
    if (!uuid) return
    if (!silent) setLoading(true)
    try {
      const data = await getTeacher(uuid)
      setTeacher(data)
      setError(null)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Jadual guru tidak dapat dimuatkan.',
      )
    } finally {
      if (!silent) setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uuid])

  if (loading) {
    return (
      <section className="card card-pad">
        <p className="muted">Memuatkan jadual guru…</p>
      </section>
    )
  }

  if (error || !teacher) {
    return (
      <section className="card card-pad">
        <p className="form-error">{error ?? 'Guru tidak ditemui.'}</p>
        <Link className="btn btn-secondary" to="/teachers">
          <ArrowLeft className="icon" aria-hidden="true" />
          Back to teachers
        </Link>
      </section>
    )
  }

  const studentNames = new Map(
    teacher.students.map((student) => [student.id, student.name]),
  )
  const availableStudents = teacher.students.filter(
    (student) => student.status === 'active',
  )
  const slotMap = new Map(
    teacher.schedule.slots.map((slot) => [`${slot.day}:${slot.startTime}`, slot]),
  )
  const classMap = new Map(
    teacher.schedule.classSchedules.map((slot) => [
      `${slot.day}:${slot.startTime}`,
      slot,
    ]),
  )

  const selectedKey = selectedSlot
    ? `${selectedSlot.day}:${selectedSlot.time}`
    : null
  const selectedClass = selectedKey ? classMap.get(selectedKey) : undefined
  const selectedTeacherSlot = selectedKey
    ? slotMap.get(selectedKey)
    : undefined
  const selectedBlocked = selectedTeacherSlot?.status === 'blocked'

  const selectSlot = (day: Day, time: string) => {
    setSelectedSlot({ day, time })
    setSelectedStudent(classMap.get(`${day}:${time}`)?.studentUuid ?? '')
    setError(null)
  }

  const toggleSlot = async () => {
    if (!uuid || !selectedSlot) return
    const key = `${selectedSlot.day}:${selectedSlot.time}`
    const nextStatus = selectedBlocked ? 'available' : 'blocked'
    setSavingSlot(key)

    try {
      await updateTeacherSlot(
        uuid,
        selectedSlot.day,
        selectedSlot.time,
        nextStatus,
      )
      await load(true)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Slot tidak dapat dikemas kini.',
      )
    } finally {
      setSavingSlot(null)
    }
  }

  const assignStudent = async () => {
    if (!selectedSlot || !selectedStudent) return
    setSavingAssignment(true)

    try {
      await assignClassSchedule({
        teacherUuid: teacher.uuid,
        studentUuid: selectedStudent,
        day: selectedSlot.day,
        startTime: selectedSlot.time,
      })
      await load(true)
      setSelectedStudent('')
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Pelajar tidak dapat dijadualkan.',
      )
    } finally {
      setSavingAssignment(false)
    }
  }

  const removeAssignment = async () => {
    if (!selectedClass) return
    setSavingAssignment(true)

    try {
      await unassignClassSchedule(selectedClass.uuid)
      await load(true)
      setSelectedStudent('')
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Jadual kelas tidak dapat dibuang.',
      )
    } finally {
      setSavingAssignment(false)
    }
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Teachers</span>
          <h2>Teacher schedule</h2>
          <p>
            {teacher.name} · {teacher.code}. Pilih slot untuk menugaskan pelajar
            atau menyekat masa.
          </p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to={`/teachers/${teacher.uuid}`}>
            <ArrowLeft className="icon" aria-hidden="true" />
            Back to teacher
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="card card-pad schedule-assignment">
        <div className="card-header">
          <div>
            <h3 className="card-title">Class assignment</h3>
            <p className="card-subtitle">
              {selectedSlot
                ? `Slot dipilih: ${dayLabels[selectedSlot.day]} ${
                    selectedSlot.time
                  }`
                : 'Klik slot 30 minit pada jadual untuk mula.'}
            </p>
          </div>
          {selectedSlot ? (
            <span
              className={`badge ${
                selectedClass
                  ? 'badge-info'
                  : selectedBlocked
                    ? 'badge-warning'
                    : 'badge-success'
              }`}
            >
              {selectedClass
                ? 'Booked'
                : selectedBlocked
                  ? 'Blocked'
                  : 'Available'}
            </span>
          ) : null}
        </div>

        {!selectedSlot ? (
          <p className="muted">
            Pilih slot yang tersedia untuk menugaskan pelajar, atau pilih slot
            yang disekat untuk membukanya semula.
          </p>
        ) : selectedClass ? (
          <div className="schedule-action-row">
            <div className="info-item">
              <span>Student</span>
              <strong>{selectedClass.studentName}</strong>
            </div>
            <div className="info-item">
              <span>Slot</span>
              <strong>
                {dayLabels[selectedClass.day]} {selectedClass.startTime}–
                {selectedClass.endTime}
              </strong>
            </div>
            <div className="schedule-action-buttons">
              <Link
                className="btn btn-secondary"
                to={`/classes/${selectedClass.classUuid}`}
              >
                View class
              </Link>
              <button
                className="btn btn-primary"
                type="button"
                disabled={savingAssignment}
                onClick={() => void removeAssignment()}
              >
                <Trash2 className="icon" aria-hidden="true" />
                {savingAssignment ? 'Membuang…' : 'Remove assignment'}
              </button>
            </div>
          </div>
        ) : (
          <div className="schedule-action-row">
            <div className="field schedule-student-field">
              <label htmlFor="schedule-student">Student</label>
              <select
                className="select"
                id="schedule-student"
                value={selectedStudent}
                disabled={selectedBlocked}
                onChange={(event) => setSelectedStudent(event.target.value)}
              >
                <option value="">Choose student</option>
                {availableStudents.map((student) => (
                  <option key={student.uuid} value={student.uuid}>
                    {student.name} · {student.mode.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
            <div className="info-item">
              <span>Slot</span>
              <strong>
                {dayLabels[selectedSlot.day]} {selectedSlot.time}–
                {addThirtyMinutes(selectedSlot.time)}
              </strong>
            </div>
            <div className="schedule-action-buttons">
              <button
                className="btn btn-primary"
                type="button"
                disabled={
                  !selectedStudent || selectedBlocked || savingAssignment
                }
                onClick={() => void assignStudent()}
              >
                <Check className="icon" aria-hidden="true" />
                {savingAssignment ? 'Menjadualkan…' : 'Assign student'}
              </button>
              <button
                className="btn btn-secondary"
                type="button"
                disabled={savingSlot !== null}
                onClick={() => void toggleSlot()}
              >
                {selectedBlocked ? (
                  <Unlock className="icon" aria-hidden="true" />
                ) : (
                  <Lock className="icon" aria-hidden="true" />
                )}
                {selectedBlocked ? 'Unblock slot' : 'Block slot'}
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="card card-pad">
        <div className="card-header">
          <div>
            <h3 className="card-title">Weekly availability</h3>
            <p className="card-subtitle">
              30-minute slots · 07:00–23:00 · Monday–Sunday
            </p>
          </div>
          <span className="badge badge-info">
            <CalendarDays className="icon" aria-hidden="true" />
            {teacher.schedule.classSchedules.length} booked
          </span>
        </div>

        <div className="schedule-legend">
          <span><span className="legend-dot muted" />Available</span>
          <span><span className="legend-dot gold" />Blocked</span>
          <span><span className="legend-dot primary" />Booked</span>
        </div>

        <div className="schedule-board">
          <div className="schedule-grid-inner">
            <div className="schedule-head">
              <div className="schedule-time-head">Time</div>
              {days.map((day) => (
                <div className="schedule-day" key={day.id}>
                  {day.label}
                </div>
              ))}
            </div>

            {times.map((time) => (
              <div className="schedule-row" key={time}>
                <div className="schedule-time">{time}</div>
                {days.map((day) => {
                  const key = `${day.id}:${time}`
                  const booked = classMap.get(key)
                  const slot = slotMap.get(key)
                  const blocked = slot?.status === 'blocked'
                  const selected = selectedKey === key
                  const saving = savingSlot === key

                  return (
                    <button
                      className={`schedule-slot${blocked ? ' is-blocked' : ''}${
                        booked ? ' is-booked' : ''
                      }${selected ? ' is-selected' : ''}`}
                      key={key}
                      type="button"
                      disabled={saving}
                      onClick={() => selectSlot(day.id, time)}
                      title={
                        booked
                          ? `${
                              booked.studentName ??
                              studentNames.get(booked.studentId) ??
                              `Student #${booked.studentId}`
                            } — click to manage`
                          : blocked
                            ? 'Blocked — click to select'
                            : 'Available — click to assign'
                      }
                    >
                      {booked ? (
                        <>
                          <Users className="icon" aria-hidden="true" />
                          <span>
                            {booked.studentName ??
                              studentNames.get(booked.studentId) ??
                              `Student #${booked.studentId}`}
                          </span>
                        </>
                      ) : blocked ? (
                        <Lock className="icon" aria-hidden="true" />
                      ) : (
                        <Unlock className="icon" aria-hidden="true" />
                      )}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
