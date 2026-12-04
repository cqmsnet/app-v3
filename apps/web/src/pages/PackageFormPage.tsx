import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Save } from 'lucide-react'
import {
  createPackage,
  getPackage,
  updatePackage,
  type PackageInput,
  type PackageMode,
  type PackageStatus,
} from '../lib/packages'

export function PackageFormPage() {
  const { code } = useParams<{ code: string }>()
  const navigate = useNavigate()
  const editing = Boolean(code)
  const [loading, setLoading] = useState(editing)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [packageCode, setPackageCode] = useState('')
  const [name, setName] = useState('')
  const [mode, setMode] = useState<PackageMode>('kbo')
  const [price, setPrice] = useState('0')
  const [credit, setCredit] = useState('0')
  const [creditHour, setCreditHour] = useState('0')
  const [firstMonthOnly, setFirstMonthOnly] = useState(false)
  const [isDefault, setIsDefault] = useState(false)
  const [status, setStatus] = useState<PackageStatus>('active')
  const [sort, setSort] = useState('0')

  useEffect(() => {
    if (!code) return
    let active = true
    setLoading(true)
    getPackage(code)
      .then((row) => {
        if (!active) return
        setPackageCode(row.code)
        setName(row.name)
        setMode(row.mode)
        setPrice(String(row.priceSen / 100))
        setCredit(String(row.credit))
        setCreditHour(String(row.creditHour))
        setFirstMonthOnly(row.firstMonthOnly)
        setIsDefault(row.isDefault)
        setStatus(row.status)
        setSort(String(row.sort))
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Pakej tidak dapat dimuatkan.',
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [code])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError(null)

    const priceNumber = Number(price)
    const creditNumber = Number(credit)
    const creditHourNumber = Number(creditHour)
    const sortNumber = Number(sort)

    if (
      !Number.isFinite(priceNumber) ||
      !Number.isFinite(creditNumber) ||
      !Number.isFinite(creditHourNumber) ||
      !Number.isFinite(sortNumber)
    ) {
      setError('Nilai pakej mesti nombor yang sah.')
      setSaving(false)
      return
    }

    const payload: PackageInput = {
      code: packageCode,
      name,
      mode,
      priceSen: Math.round(priceNumber * 100),
      credit: creditNumber,
      creditHour: creditHourNumber,
      firstMonthOnly,
      isDefault,
      status,
      sort: sortNumber,
    }

    try {
      if (editing && code) {
        const { code: _ignored, ...updatePayload } = payload
        await updatePackage(code, updatePayload)
      } else {
        await createPackage(payload)
      }
      navigate('/packages')
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Pakej tidak dapat disimpan.',
      )
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <section className="card card-pad">
        <p className="muted">Memuatkan pakej…</p>
      </section>
    )
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Finance</span>
          <h2>{editing ? 'Edit package' : 'Add package'}</h2>
          <p>Tetapkan harga, kredit dan status pakej.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/packages">
            <ArrowLeft className="icon" aria-hidden="true" />
            Back
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <form className="form-stack" onSubmit={submit}>
        <section className="card card-pad form-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Package details</h3>
              <p className="card-subtitle">
                Kod pakej kekal dan digunakan oleh integrasi.
              </p>
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="package-code">Code</label>
              <input
                className="input"
                id="package-code"
                value={packageCode}
                onChange={(event) => setPackageCode(event.target.value)}
                readOnly={editing}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="package-name">Name</label>
              <input
                className="input"
                id="package-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="package-mode">Mode</label>
              <select
                className="select"
                id="package-mode"
                value={mode}
                onChange={(event) => setMode(event.target.value as PackageMode)}
              >
                <option value="kbo">KBO</option>
                <option value="kbi">KBI</option>
                <option value="kbb">KBB</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="package-price">Price (RM)</label>
              <input
                className="input"
                id="package-price"
                type="number"
                min="0"
                step="0.01"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="package-credit">Credit</label>
              <input
                className="input"
                id="package-credit"
                type="number"
                min="0"
                step="1"
                value={credit}
                onChange={(event) => setCredit(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="package-credit-hour">Credit hour</label>
              <input
                className="input"
                id="package-credit-hour"
                type="number"
                min="0"
                step="0.5"
                value={creditHour}
                onChange={(event) => setCreditHour(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="package-status">Status</label>
              <select
                className="select"
                id="package-status"
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as PackageStatus)
                }
              >
                <option value="active">Aktif</option>
                <option value="inactive">Tidak Aktif</option>
                <option value="archived">Arkib</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="package-sort">Sort</label>
              <input
                className="input"
                id="package-sort"
                type="number"
                step="1"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
              />
            </div>
            <label className="check-item field-wide">
              <input
                type="checkbox"
                checked={firstMonthOnly}
                onChange={(event) => setFirstMonthOnly(event.target.checked)}
              />
              <span>First month only</span>
            </label>
            <label className="check-item field-wide">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(event) => setIsDefault(event.target.checked)}
              />
              <span>Default package</span>
            </label>
          </div>
        </section>

        <div className="form-actions form-actions-sticky">
          <Link className="btn btn-secondary" to="/packages">
            Cancel
          </Link>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            <Save className="icon" aria-hidden="true" />
            {saving ? 'Menyimpan…' : 'Save package'}
          </button>
        </div>
      </form>
    </>
  )
}
