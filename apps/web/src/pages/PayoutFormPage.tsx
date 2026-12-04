import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react'
import {
  createPayout,
  getPayout,
  updatePayout,
  type PayoutItemInput,
} from '../lib/payouts'
import { listTeachers, type TeacherListItem } from '../lib/teachers'

function currentMonth() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .slice(0, 7)
}

export function PayoutFormPage() {
  const { uuid } = useParams<{ uuid: string }>()
  const navigate = useNavigate()
  const editing = Boolean(uuid)
  const [teachers, setTeachers] = useState<TeacherListItem[]>([])
  const [loading, setLoading] = useState(editing)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [teacherUuid, setTeacherUuid] = useState('')
  const [periodMonth, setPeriodMonth] = useState(currentMonth())
  const [amount, setAmount] = useState('')
  const [remarks, setRemarks] = useState('')
  const [items, setItems] = useState<PayoutItemInput[]>([])

  useEffect(() => {
    listTeachers({ status: 'active', perPage: 100 })
      .then((result) => {
        setTeachers(result.items)
        if (!editing) {
          setTeacherUuid((current) => current || result.items[0]?.uuid || '')
        }
      })
      .catch(() => setTeachers([]))
  }, [editing])

  useEffect(() => {
    if (!uuid) return
    let active = true
    setLoading(true)
    getPayout(uuid)
      .then((row) => {
        if (!active) return
        setTeacherUuid(row.teacherUuid)
        setPeriodMonth(row.periodMonth)
        setAmount(String(row.amountSen / 100))
        setRemarks(row.remarks ?? '')
        setItems(
          row.items.map((item) => ({
            label: item.label,
            amountSen: item.amountSen,
            note: item.note,
          })),
        )
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Payout tidak dapat dimuatkan.',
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

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const amountNumber = Number(amount)
    if (!Number.isFinite(amountNumber) || amountNumber <= 0) {
      setError('Jumlah payout tidak sah.')
      return
    }

    setSaving(true)
    setError(null)
    try {
      const payload = {
        amountSen: Math.round(amountNumber * 100),
        remarks: remarks || null,
        items: items.filter((item) => item.label.trim()),
      }

      if (editing && uuid) {
        await updatePayout(uuid, payload)
        navigate(`/payouts/${uuid}`)
      } else {
        const result = await createPayout({
          teacherUuid,
          periodMonth,
          ...payload,
        })
        navigate(`/payouts/${result.payoutUuid}`)
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Payout tidak dapat disimpan.',
      )
      setSaving(false)
    }
  }

  const addItem = () => {
    setItems((current) => [...current, { label: '', amountSen: 0, note: null }])
  }

  const updateItem = (
    index: number,
    patch: Partial<PayoutItemInput>,
  ) => {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    )
  }

  const removeItem = (index: number) => {
    setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))
  }

  if (loading) {
    return (
      <section className="card card-pad">
        <p className="muted">Memuatkan payout…</p>
      </section>
    )
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Finance</span>
          <h2>{editing ? 'Edit payout' : 'Add payout'}</h2>
          <p>Rekod jumlah manual, bulan dan pecahan pilihan.</p>
        </div>
        <div className="hero-actions">
          <Link
            className="btn btn-secondary"
            to={editing && uuid ? `/payouts/${uuid}` : '/payouts'}
          >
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
              <h3 className="card-title">Payout details</h3>
              <p className="card-subtitle">
                Jumlah adalah keputusan manual, bukan pengiraan sistem.
              </p>
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="payout-teacher">Teacher</label>
              <select
                className="select"
                id="payout-teacher"
                value={teacherUuid}
                disabled={editing}
                onChange={(event) => setTeacherUuid(event.target.value)}
                required
              >
                <option value="">Choose teacher</option>
                {teachers.map((teacher) => (
                  <option key={teacher.uuid} value={teacher.uuid}>
                    {teacher.code} · {teacher.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="payout-month">Month</label>
              <input
                className="input"
                id="payout-month"
                type="month"
                value={periodMonth}
                disabled={editing}
                onChange={(event) => setPeriodMonth(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="payout-amount">Amount (RM)</label>
              <input
                className="input"
                id="payout-amount"
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                required
              />
            </div>
            <div className="field field-wide">
              <label htmlFor="payout-remarks">Remarks</label>
              <textarea
                className="textarea"
                id="payout-remarks"
                value={remarks}
                onChange={(event) => setRemarks(event.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="card card-pad form-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Payout items</h3>
              <p className="card-subtitle">
                Pecahan pilihan untuk rujukan pelulus.
              </p>
            </div>
            <button
              className="btn btn-secondary btn-sm"
              type="button"
              onClick={addItem}
            >
              <Plus className="icon" aria-hidden="true" />
              Add item
            </button>
          </div>

          {items.length === 0 ? (
            <p className="muted">Tiada pecahan. Jumlah utama digunakan.</p>
          ) : (
            <div className="form-stack">
              {items.map((item, index) => (
                <div className="form-grid" key={index}>
                  <div className="field">
                    <label htmlFor={`item-label-${index}`}>Label</label>
                    <input
                      className="input"
                      id={`item-label-${index}`}
                      value={item.label}
                      onChange={(event) =>
                        updateItem(index, { label: event.target.value })
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`item-amount-${index}`}>Amount (RM)</label>
                    <input
                      className="input"
                      id={`item-amount-${index}`}
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.amountSen / 100}
                      onChange={(event) =>
                        updateItem(index, {
                          amountSen: Math.round(
                            Number(event.target.value || 0) * 100,
                          ),
                        })
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`item-note-${index}`}>Note</label>
                    <input
                      className="input"
                      id={`item-note-${index}`}
                      value={item.note ?? ''}
                      onChange={(event) =>
                        updateItem(index, { note: event.target.value || null })
                      }
                    />
                  </div>
                  <div className="field" style={{ alignSelf: 'end' }}>
                    <button
                      className="btn btn-secondary btn-sm"
                      type="button"
                      onClick={() => removeItem(index)}
                    >
                      <Trash2 className="icon" aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="form-actions form-actions-sticky">
          <Link
            className="btn btn-secondary"
            to={editing && uuid ? `/payouts/${uuid}` : '/payouts'}
          >
            Cancel
          </Link>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            <Save className="icon" aria-hidden="true" />
            {saving ? 'Menyimpan…' : 'Save payout'}
          </button>
        </div>
      </form>
    </>
  )
}
