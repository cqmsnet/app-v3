import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Megaphone, Send, ShieldOff } from 'lucide-react'
import {
  listBroadcasts,
  listConsents,
  previewBroadcast,
  sendBroadcast,
  upsertConsent,
  type BroadcastAudience,
  type BroadcastRow,
  type TemplateLocale,
} from '../lib/notifications'

export function BroadcastsPage() {
  const [broadcasts, setBroadcasts] = useState<BroadcastRow[]>([])
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [audience, setAudience] = useState<BroadcastAudience>('students')
  const [locale, setLocale] = useState<TemplateLocale>('ms')
  const [preview, setPreview] = useState<{
    recipientCount: number
    sample: Array<{ name: string; phone: string }>
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [consents, setConsents] = useState<
    Awaited<ReturnType<typeof listConsents>>
  >([])
  const [consentPhone, setConsentPhone] = useState('')
  const [consentNote, setConsentNote] = useState('')

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const [rows, consentRows] = await Promise.all([
        listBroadcasts(),
        listConsents(),
      ])
      setBroadcasts(rows)
      setConsents(consentRows)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Siaran tidak dapat dimuatkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const previewRecipients = async () => {
    setActing(true)
    setError(null)
    try {
      setPreview(await previewBroadcast(audience))
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Pratonton penerima gagal.',
      )
    } finally {
      setActing(false)
    }
  }

  const send = async () => {
    setActing(true)
    setError(null)
    setInfo(null)
    try {
      const result = await sendBroadcast({
        title,
        message,
        audience,
        locale,
      })
      setInfo(
        `Siaran dihantar ke queue: ${result.queued}/${result.recipientCount} penerima.`,
      )
      setTitle('')
      setMessage('')
      setPreview(null)
      await load()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Siaran tidak dapat dihantar.',
      )
    } finally {
      setActing(false)
    }
  }

  const optOut = async (phone: string, optOutBroadcast: boolean) => {
    setActing(true)
    setError(null)
    try {
      await upsertConsent({
        phone,
        optOutBroadcast,
        note: optOutBroadcast ? 'Opt out from broadcasts' : 'Opt in',
      })
      setConsentPhone('')
      setConsentNote('')
      await load()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Persetujuan tidak dapat disimpan.',
      )
    } finally {
      setActing(false)
    }
  }

  const addConsent = async () => {
    if (!consentPhone.trim()) return
    await optOut(consentPhone.trim(), true)
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">System</span>
          <h2>Broadcasts</h2>
          <p>Siaran WhatsApp dengan pratonton penerima dan opt-out.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/notifications">
            <ArrowLeft className="icon" aria-hidden="true" />
            Notifications
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}
      {info ? (
        <p className="helper" style={{ marginBottom: '12px' }}>
          {info}
        </p>
      ) : null}

      <section className="grid-12">
        <article className="card card-pad span-7">
          <div className="card-header">
            <div>
              <h3 className="card-title">New broadcast</h3>
              <p className="card-subtitle">
                Penerima opt-out dikecualikan secara automatik.
              </p>
            </div>
            <Megaphone className="icon" aria-hidden="true" />
          </div>

          <div className="field">
            <label htmlFor="broadcast-title">Title</label>
            <input
              className="input"
              id="broadcast-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <div className="field" style={{ marginTop: '10px' }}>
            <label htmlFor="broadcast-message">Message</label>
            <textarea
              className="textarea"
              id="broadcast-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
          </div>
          <div className="form-grid" style={{ marginTop: '10px' }}>
            <div className="field">
              <label htmlFor="broadcast-audience">Audience</label>
              <select
                className="select"
                id="broadcast-audience"
                value={audience}
                onChange={(event) => {
                  setAudience(event.target.value as BroadcastAudience)
                  setPreview(null)
                }}
              >
                <option value="students">Students</option>
                <option value="teachers">Teachers</option>
                <option value="all">All</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="broadcast-locale">Locale</label>
              <select
                className="select"
                id="broadcast-locale"
                value={locale}
                onChange={(event) =>
                  setLocale(event.target.value as TemplateLocale)
                }
              >
                <option value="ms">Bahasa Melayu</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>

          <div className="form-actions" style={{ marginTop: '12px' }}>
            <button
              className="btn btn-secondary"
              type="button"
              disabled={acting}
              onClick={() => void previewRecipients()}
            >
              Preview recipients
            </button>
            <button
              className="btn btn-primary"
              type="button"
              disabled={acting || !title || !message}
              onClick={() => void send()}
            >
              <Send className="icon" aria-hidden="true" />
              Send broadcast
            </button>
          </div>

          {preview ? (
            <div className="summary-list" style={{ marginTop: '14px' }}>
              <div className="summary-row">
                <span>Recipients</span>
                <strong>{preview.recipientCount}</strong>
              </div>
              {preview.sample.map((row) => (
                <div className="summary-row" key={row.phone}>
                  <span>{row.name}</span>
                  <strong>{row.phone}</strong>
                </div>
              ))}
            </div>
          ) : null}
        </article>

        <aside className="card card-pad span-5">
          <div className="card-header">
            <div>
              <h3 className="card-title">Broadcast consent</h3>
              <p className="card-subtitle">Sekat nombor daripada siaran.</p>
            </div>
            <ShieldOff className="icon" aria-hidden="true" />
          </div>
          <div className="field">
            <label htmlFor="consent-phone">Phone</label>
            <input
              className="input"
              id="consent-phone"
              value={consentPhone}
              onChange={(event) => setConsentPhone(event.target.value)}
              placeholder="60123..."
            />
          </div>
          <div className="field" style={{ marginTop: '10px' }}>
            <label htmlFor="consent-note">Note</label>
            <input
              className="input"
              id="consent-note"
              value={consentNote}
              onChange={(event) => setConsentNote(event.target.value)}
            />
          </div>
          <button
            className="btn btn-secondary"
            type="button"
            disabled={acting || !consentPhone}
            onClick={() => void addConsent()}
            style={{ marginTop: '10px' }}
          >
            Opt out number
          </button>

          <div className="summary-list" style={{ marginTop: '14px' }}>
            {consents.length === 0 ? (
              <p className="muted">Tiada rekod opt-out.</p>
            ) : (
              consents.slice(0, 10).map((row) => (
                <div className="summary-row" key={row.id}>
                  <span>{row.phone}</span>
                  <strong>
                    {row.optOutBroadcast ? 'Opted out' : 'Allowed'}
                  </strong>
                </div>
              ))
            )}
          </div>
        </aside>
      </section>

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Broadcast history</h3>
            <p className="card-subtitle">
              {loading ? 'Memuatkan…' : `${broadcasts.length} siaran`}
            </p>
          </div>
        </div>
        {loading ? (
          <div className="table-empty">
            <p>Memuatkan siaran…</p>
          </div>
        ) : broadcasts.length === 0 ? (
          <div className="table-empty">
            <p>Tiada siaran direkodkan.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Created</th>
                  <th>Title</th>
                  <th>Audience</th>
                  <th>Recipients</th>
                  <th>Sent</th>
                  <th>Failed</th>
                  <th>Pending</th>
                </tr>
              </thead>
              <tbody>
                {broadcasts.map((row) => (
                  <tr key={row.uuid}>
                    <td className="num">
                      {new Date(row.createdAt).toLocaleDateString('ms-MY')}
                    </td>
                    <td>{row.title}</td>
                    <td>{row.audience}</td>
                    <td className="num">{row.recipientCount}</td>
                    <td className="num">{row.sentCount}</td>
                    <td className="num">{row.failedCount}</td>
                    <td className="num">{row.pendingCount}</td>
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
