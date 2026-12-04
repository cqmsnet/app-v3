import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ClipboardList, Save } from 'lucide-react'
import {
  createTemplate,
  listTemplates,
  updateTemplate,
  type NotificationTemplateRow,
  type TemplateLocale,
} from '../lib/notifications'

export function NotificationTemplatesPage() {
  const [items, setItems] = useState<NotificationTemplateRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [editing, setEditing] = useState<NotificationTemplateRow | null>(null)
  const [editBody, setEditBody] = useState('')
  const [editStatus, setEditStatus] = useState<'active' | 'inactive'>('active')

  const [key, setKey] = useState('')
  const [channel, setChannel] = useState('whatsapp')
  const [locale, setLocale] = useState<TemplateLocale>('ms')
  const [body, setBody] = useState('')
  const [variables, setVariables] = useState('')
  const [status, setStatus] = useState<'active' | 'inactive'>('active')

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await listTemplates({ perPage: 100 })
      setItems(result.items)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Templat tidak dapat dimuatkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const create = async () => {
    setError(null)
    setMessage(null)
    try {
      await createTemplate({
        key,
        channel: channel as 'whatsapp',
        locale,
        body,
        variables: variables || null,
        status,
      })
      setKey('')
      setBody('')
      setVariables('')
      setMessage('Templat dicipta.')
      await load()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Templat tidak dapat dicipta.',
      )
    }
  }

  const saveEdit = async () => {
    if (!editing) return
    setError(null)
    try {
      await updateTemplate(editing.id, {
        body: editBody,
        status: editStatus,
      })
      setEditing(null)
      setMessage('Templat dikemas kini.')
      await load()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Templat tidak dapat dikemas kini.',
      )
    }
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">System</span>
          <h2>Notification templates</h2>
          <p>Urus templat mesej WhatsApp mengikut locale.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/notifications">
            <ArrowLeft className="icon" aria-hidden="true" />
            Notifications
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}
      {message ? (
        <p className="helper" style={{ marginBottom: '12px' }}>
          {message}
        </p>
      ) : null}

      <section className="card card-pad form-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Add template</h3>
            <p className="card-subtitle">
              Placeholder menggunakan format {`{{variable}}`}.
            </p>
          </div>
          <ClipboardList className="icon" aria-hidden="true" />
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="template-key">Key</label>
            <input
              className="input"
              id="template-key"
              value={key}
              onChange={(event) => setKey(event.target.value)}
              placeholder="invoice.issued"
            />
          </div>
          <div className="field">
            <label htmlFor="template-channel">Channel</label>
            <select
              className="select"
              id="template-channel"
              value={channel}
              onChange={(event) => setChannel(event.target.value)}
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="email">Email</option>
              <option value="in_app">In-app</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="template-locale">Locale</label>
            <select
              className="select"
              id="template-locale"
              value={locale}
              onChange={(event) =>
                setLocale(event.target.value as TemplateLocale)
              }
            >
              <option value="ms">Bahasa Melayu</option>
              <option value="en">English</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="template-status">Status</label>
            <select
              className="select"
              id="template-status"
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as 'active' | 'inactive')
              }
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="field field-wide">
            <label htmlFor="template-body">Body</label>
            <textarea
              className="textarea"
              id="template-body"
              value={body}
              onChange={(event) => setBody(event.target.value)}
            />
          </div>
          <div className="field field-wide">
            <label htmlFor="template-variables">Variables</label>
            <input
              className="input"
              id="template-variables"
              value={variables}
              onChange={(event) => setVariables(event.target.value)}
              placeholder='["name","amount"]'
            />
          </div>
        </div>
        <button
          className="btn btn-primary"
          type="button"
          disabled={!key || !body}
          onClick={() => void create()}
          style={{ marginTop: '12px' }}
        >
          <Save className="icon" aria-hidden="true" />
          Save template
        </button>
      </section>

      {editing ? (
        <section className="card card-pad form-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Edit {editing.key}</h3>
              <p className="card-subtitle">
                {editing.channel} · {editing.locale}
              </p>
            </div>
          </div>
          <div className="field">
            <label htmlFor="template-edit-body">Body</label>
            <textarea
              className="textarea"
              id="template-edit-body"
              value={editBody}
              onChange={(event) => setEditBody(event.target.value)}
            />
          </div>
          <div className="field" style={{ marginTop: '10px' }}>
            <label htmlFor="template-edit-status">Status</label>
            <select
              className="select"
              id="template-edit-status"
              value={editStatus}
              onChange={(event) =>
                setEditStatus(event.target.value as 'active' | 'inactive')
              }
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="form-actions">
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => setEditing(null)}
            >
              Cancel
            </button>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => void saveEdit()}
            >
              Save changes
            </button>
          </div>
        </section>
      ) : null}

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Template catalogue</h3>
            <p className="card-subtitle">
              {loading ? 'Memuatkan…' : `${items.length} templat`}
            </p>
          </div>
        </div>
        {loading ? (
          <div className="table-empty">
            <p>Memuatkan templat…</p>
          </div>
        ) : items.length === 0 ? (
          <div className="table-empty">
            <p>Tiada templat.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Key</th>
                  <th>Channel</th>
                  <th>Locale</th>
                  <th>Status</th>
                  <th>Body</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.id}>
                    <td>{row.key}</td>
                    <td>{row.channel}</td>
                    <td>{row.locale}</td>
                    <td>
                      <span
                        className={`badge ${
                          row.status === 'active'
                            ? 'badge-success'
                            : 'badge-neutral'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td>{row.body.slice(0, 100)}</td>
                    <td>
                      <button
                        className="row-action"
                        type="button"
                        onClick={() => {
                          setEditing(row)
                          setEditBody(row.body)
                          setEditStatus(row.status)
                        }}
                      >
                        Edit
                      </button>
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
