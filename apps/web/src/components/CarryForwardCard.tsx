import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw, Search } from 'lucide-react'
import {
  getCarryForwardPreview,
  runCarryForward,
  type CarryForwardPreview,
} from '../lib/credits'
import { listStudents, type StudentListItem } from '../lib/students'

function currentMonth() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .slice(0, 7)
}

function nextMonth(month: string) {
  const [yearText, monthText] = month.split('-')
  const year = Number(yearText)
  const monthNumber = Number(monthText)
  if (!Number.isFinite(year) || !Number.isFinite(monthNumber)) return ''
  if (monthNumber === 12) return `${year + 1}-01`
  return `${year}-${String(monthNumber + 1).padStart(2, '0')}`
}

type SelectedStudent = { uuid: string; name: string }

export function CarryForwardCard({
  presetStudent,
  initialFromMonth,
  lockFromMonth = false,
  className = 'card card-pad span-6',
  onConfirmed,
}: {
  presetStudent?: SelectedStudent | null
  initialFromMonth?: string
  lockFromMonth?: boolean
  className?: string
  onConfirmed?: (message: string) => void
}) {
  const presetStudentUuid = presetStudent?.uuid ?? null
  const presetStudentName = presetStudent?.name ?? null
  const isPreset = Boolean(presetStudentUuid)

  const [selectedStudent, setSelectedStudent] =
    useState<SelectedStudent | null>(
      presetStudentUuid && presetStudentName
        ? { uuid: presetStudentUuid, name: presetStudentName }
        : null,
    )
  const [studentQuery, setStudentQuery] = useState('')
  const [searchResults, setSearchResults] = useState<StudentListItem[]>([])
  const [searching, setSearching] = useState(false)
  const [fromMonth, setFromMonth] = useState(
    initialFromMonth || currentMonth(),
  )
  const [preview, setPreview] = useState<CarryForwardPreview | null>(null)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [amount, setAmount] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!presetStudentUuid || !presetStudentName) return
    setSelectedStudent((current) =>
      current?.uuid === presetStudentUuid &&
      current?.name === presetStudentName
        ? current
        : { uuid: presetStudentUuid, name: presetStudentName },
    )
  }, [presetStudentUuid, presetStudentName])

  useEffect(() => {
    if (!initialFromMonth) return
    setFromMonth(initialFromMonth)
    setSuccessMessage(null)
    setError(null)
  }, [initialFromMonth])

  useEffect(() => {
    if (isPreset || !selectedStudent || studentQuery.trim().length < 2) {
      setSearchResults([])
      return
    }

    let active = true
    setSearching(true)
    listStudents({ q: studentQuery.trim(), perPage: 8 })
      .then((result) => {
        if (active) setSearchResults(result.items)
      })
      .catch(() => {
        if (active) setSearchResults([])
      })
      .finally(() => {
        if (active) setSearching(false)
      })

    return () => {
      active = false
    }
  }, [studentQuery, selectedStudent, isPreset])

  useEffect(() => {
    if (!selectedStudent || !fromMonth) {
      setPreview(null)
      return
    }

    let active = true
    setLoadingPreview(true)
    setError(null)
    setPreview(null)
    setAmount('')
    getCarryForwardPreview({
      studentUuid: selectedStudent.uuid,
      fromMonth,
    })
      .then((data) => {
        if (active) setPreview(data)
      })
      .catch((requestError) => {
        if (active) {
          setPreview(null)
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Pratonton carry-forward tidak dapat dimuatkan.',
          )
        }
      })
      .finally(() => {
        if (active) setLoadingPreview(false)
      })

    return () => {
      active = false
    }
  }, [selectedStudent, fromMonth])

  const chooseStudent = (student: StudentListItem) => {
    setSelectedStudent({ uuid: student.uuid, name: student.name })
    setStudentQuery('')
    setSearchResults([])
    setSuccessMessage(null)
    setError(null)
  }

  const submit = async () => {
    if (!selectedStudent || !preview) return
    const parsedAmount = Number(amount)
    if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
      setError('Masukkan jumlah kredit yang sah.')
      return
    }
    if (parsedAmount > preview.available) {
      setError(`Jumlah tidak boleh melebihi ${preview.available} kredit.`)
      return
    }

    setConfirming(true)
    setError(null)
    setSuccessMessage(null)
    try {
      const result = await runCarryForward({
        studentUuid: selectedStudent.uuid,
        fromMonth,
        amount: parsedAmount,
      })
      setSuccessMessage(result.message)
      onConfirmed?.(result.message)
      const refreshed = await getCarryForwardPreview({
        studentUuid: selectedStudent.uuid,
        fromMonth,
      })
      setPreview(refreshed)
      setAmount('')
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Carry-forward tidak dapat disahkan.',
      )
    } finally {
      setConfirming(false)
    }
  }

  const toMonth = preview?.toMonth ?? nextMonth(fromMonth)
  const parsedAmount = Number(amount)
  const canConfirm = Boolean(
    selectedStudent &&
      preview &&
      !preview.confirmed &&
      preview.available > 0 &&
      !loadingPreview &&
      !confirming &&
      Number.isInteger(parsedAmount) &&
      parsedAmount > 0 &&
      parsedAmount <= preview.available,
  )

  return (
    <article className={className}>
      <div className="card-header">
        <div>
          <h3 className="card-title">Carry forward</h3>
          <p className="card-subtitle">
            Pindahkan sebahagian atau semua baki ke bulan berikutnya. Baki
            yang tidak dipilih akan luput.
          </p>
        </div>
        <RefreshCw className="icon" aria-hidden="true" />
      </div>

      {!isPreset ? (
        <div className="field">
          <label htmlFor="carry-student-search">Student</label>
          {selectedStudent ? (
            <div
              style={{
                display: 'flex',
                gap: '8px',
                alignItems: 'center',
                flexWrap: 'wrap',
              }}
            >
              <strong>{selectedStudent.name}</strong>
              <button
                className="btn btn-secondary btn-sm"
                type="button"
                onClick={() => {
                  setSelectedStudent(null)
                  setPreview(null)
                  setSuccessMessage(null)
                  setError(null)
                  setAmount('')
                }}
              >
                Change
              </button>
              <Link
                className="row-action"
                to={`/credits?studentUuid=${selectedStudent.uuid}`}
              >
                Open credit
              </Link>
            </div>
          ) : (
            <>
              <div className="filter-field search-field">
                <Search className="icon" aria-hidden="true" />
                <input
                  className="input"
                  id="carry-student-search"
                  type="search"
                  placeholder="Student name, email or phone…"
                  value={studentQuery}
                  onChange={(event) => setStudentQuery(event.target.value)}
                />
              </div>
              {searching ? (
                <p className="helper">Mencari pelajar…</p>
              ) : searchResults.length > 0 ? (
                <div className="table-wrap" style={{ marginTop: '8px' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Status</th>
                        <th>Mode</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {searchResults.map((row) => (
                        <tr key={row.uuid}>
                          <td>{row.name}</td>
                          <td>{row.status}</td>
                          <td>{row.mode.toUpperCase()}</td>
                          <td>
                            <button
                              className="row-action"
                              type="button"
                              onClick={() => chooseStudent(row)}
                            >
                              Pilih
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : studentQuery.trim().length >= 2 ? (
                <p className="helper">Tiada pelajar dijumpai.</p>
              ) : (
                <p className="helper">
                  Taip sekurang-kurangnya dua aksara untuk mencari pelajar.
                </p>
              )}
            </>
          )}
        </div>
      ) : null}

      {selectedStudent ? (
        <>
          <div
            className="form-grid"
            style={{ marginTop: isPreset ? 0 : '12px' }}
          >
            <div className="field">
              <label htmlFor="carry-from-month">From month</label>
              <input
                className="input"
                id="carry-from-month"
                type="month"
                value={fromMonth}
                readOnly={lockFromMonth}
                aria-readonly={lockFromMonth}
                onChange={(event) => {
                  if (lockFromMonth) return
                  setFromMonth(event.target.value)
                  setSuccessMessage(null)
                  setError(null)
                }}
              />
            </div>
            <div className="field">
              <label htmlFor="carry-to-month">To month</label>
              <input
                className="input"
                id="carry-to-month"
                type="text"
                value={toMonth}
                readOnly
                aria-readonly="true"
              />
            </div>
          </div>

          {loadingPreview ? (
            <p className="helper" style={{ marginTop: '10px' }}>
              Menyemak baki kredit…
            </p>
          ) : preview ? (
            <>
              <div className="summary-list" style={{ marginTop: '10px' }}>
                <div className="summary-row">
                  <span>Student</span>
                  <strong>{preview.student.name}</strong>
                </div>
                <div className="summary-row">
                  <span>Unused credit ({preview.fromMonth})</span>
                  <strong>
                    {preview.confirmed ? 0 : preview.available}
                  </strong>
                </div>
                {preview.confirmed ? (
                  <div className="summary-row">
                    <span>Carried forward</span>
                    <strong>{preview.carried}</strong>
                  </div>
                ) : null}
              </div>

              {preview.confirmed ? (
                <p className="helper" style={{ marginTop: '10px' }}>
                  {preview.message}
                </p>
              ) : preview.available <= 0 ? (
                <p className="helper" style={{ marginTop: '10px' }}>
                  Tiada baki belum guna untuk bulan ini.
                </p>
              ) : (
                <>
                  <div className="field" style={{ marginTop: '10px' }}>
                    <label htmlFor="carry-amount">
                      Amount to carry forward
                    </label>
                    <input
                      className="input"
                      id="carry-amount"
                      type="number"
                      min="1"
                      max={preview.available}
                      step="1"
                      value={amount}
                      onChange={(event) => setAmount(event.target.value)}
                      placeholder={`Maksimum ${preview.available} kredit`}
                    />
                    <p className="helper">
                      Maksimum {preview.available} kredit. Baki{' '}
                      {preview.available} - jumlah ini akan luput.
                    </p>
                  </div>
                  <button
                    className="btn btn-primary"
                    type="button"
                    disabled={!canConfirm}
                    onClick={() => void submit()}
                    style={{ marginTop: '12px' }}
                  >
                    {confirming ? 'Mengesahkan…' : 'Confirm carry forward'}
                  </button>
                </>
              )}
            </>
          ) : null}
        </>
      ) : null}

      {error ? (
        <p className="form-error" style={{ marginTop: '10px' }}>
          {error}
        </p>
      ) : null}
      {successMessage && !preview?.confirmed ? (
        <p className="helper" style={{ marginTop: '10px' }}>
          {successMessage}
        </p>
      ) : null}
      <p className="helper" style={{ marginTop: '10px' }}>
        Nota: keputusan carry-forward yang telah disahkan tidak boleh diubah
        atau dibatalkan. Pelajar tidak aktif tidak boleh diproses.
      </p>
    </article>
  )
}
