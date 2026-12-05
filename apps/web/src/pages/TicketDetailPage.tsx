import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, MessageSquare, Save, Send } from 'lucide-react'
import {
  addTicketMessage,
  getTicket,
  updateTicket,
  type TicketDepartment,
  type TicketDetail,
  type TicketStatus,
} from '../lib/tickets'

const statusBadge: Record<string, string> = {
  open: 'badge-warning',
  wip: 'badge-info',
  donefix: 'badge-success',
  nofix: 'badge-neutral',
  expired: 'badge-neutral',
}

export function TicketDetailPage() {
  const { uuid } = useParams<{ uuid: string }>()
  const [ticket, setTicket] = useState<TicketDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [acting, setActing] = useState(false)
  const [status, setStatus] = useState<TicketStatus>('open')
  const [department, setDepartment] = useState<TicketDepartment | ''>('')
  const [category, setCategory] = useState('')
  const [message, setMessage] = useState('')
  const [internal, setInternal] = useState(false)

  const load = async () => {
    if (!uuid) return
    setLoading(true)
    setError(null)
    try {
      const data = await getTicket(uuid)
      setTicket(data)
      setStatus(data.status)
      setDepartment(data.department ?? '')
      setCategory(data.category ?? '')
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Tiket tidak dapat dimuatkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uuid])

  const save = async () => {
    if (!ticket) return
    setActing(true)
    setError(null)
    try {
      await updateTicket(ticket.uuid, {
        status,
        department: department || null,
        category: category || null,
      })
      await load()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Tiket tidak dapat dikemas kini.',
      )
    } finally {
      setActing(false)
    }
  }

  const sendMessage = async () => {
    if (!ticket || !message.trim()) return
    setActing(true)
    setError(null)
    try {
      await addTicketMessage(ticket.uuid, { message, internal })
      setMessage('')
      setInternal(false)
      await load()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Mesej tidak dapat dihantar.',
      )
    } finally {
      setActing(false)
    }
  }

  if (loading) {
    return (
      <section className="card card-pad">
        <p className="muted">Memuatkan tiket…</p>
      </section>
    )
  }

  if (error || !ticket) {
    return (
      <section className="card card-pad">
        <p className="form-error">{error ?? 'Tiket tidak ditemui.'}</p>
        <Link className="btn btn-secondary" to="/tickets">
          <ArrowLeft className="icon" aria-hidden="true" />
          Back to help desk
        </Link>
      </section>
    )
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">System</span>
          <h2>Ticket</h2>
          <p>
            {ticket.createdByName} · {ticket.openDate} ·{' '}
            {ticket.department ?? 'Unassigned'}
          </p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/tickets">
            <ArrowLeft className="icon" aria-hidden="true" />
            Back to help desk
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="report-summary">
        <div className="report-summary-item">
          <span>Status</span>
          <strong>{ticket.status}</strong>
        </div>
        <div className="report-summary-item">
          <span>Elapsed days</span>
          <strong>{ticket.elapsedDays ?? 0}</strong>
        </div>
        <div className="report-summary-item">
          <span>Messages</span>
          <strong>{ticket.messages.length}</strong>
        </div>
        <div className="report-summary-item">
          <span>Assigned</span>
          <strong>{ticket.assignedToName ?? '—'}</strong>
        </div>
      </section>

      <section className="grid-12">
        <article className="card card-pad span-7">
          <div className="card-header">
            <div>
              <h3 className="card-title">Ticket details</h3>
              <p className="card-subtitle">Isu dan konteks</p>
            </div>
            <span
              className={`badge ${statusBadge[ticket.status] ?? 'badge-neutral'}`}
            >
              {ticket.status}
            </span>
          </div>
          <div className="info-grid">
            <div className="info-item">
              <span>Requester</span>
              <strong>{ticket.createdByName}</strong>
            </div>
            <div className="info-item">
              <span>Department</span>
              <strong>{ticket.department ?? '—'}</strong>
            </div>
            <div className="info-item">
              <span>Category</span>
              <strong>{ticket.category ?? '—'}</strong>
            </div>
            <div className="info-item">
              <span>Opened</span>
              <strong>{ticket.openDate}</strong>
            </div>
            <div className="info-item">
              <span>Closed</span>
              <strong>
                {ticket.closedAt
                  ? new Date(ticket.closedAt).toLocaleString('ms-MY')
                  : '—'}
              </strong>
            </div>
            <div className="info-item">
              <span>Closed by</span>
              <strong>{ticket.closedByName ?? '—'}</strong>
            </div>
            <div className="info-item info-item-wide">
              <span>Description</span>
              <strong>{ticket.description}</strong>
            </div>
          </div>

          <div className="table-wrap" style={{ marginTop: '16px' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Message</th>
                  <th>Internal</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {ticket.messages.length === 0 ? (
                  <tr>
                    <td colSpan={4}>Tiada mesej.</td>
                  </tr>
                ) : (
                  ticket.messages.map((row) => (
                    <tr key={row.uuid}>
                      <td>{row.userName}</td>
                      <td>{row.message}</td>
                      <td>
                        <span
                          className={`badge ${
                            row.internal ? 'badge-warning' : 'badge-neutral'
                          }`}
                        >
                          {row.internal ? 'Internal' : 'Public'}
                        </span>
                      </td>
                      <td className="num">
                        {new Date(row.createdAt).toLocaleString('ms-MY')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>

        <aside className="span-5">
          <div className="form-stack">
            <article className="card card-pad">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Ticket actions</h3>
                  <p className="card-subtitle">Kemas kini status dan tugasan.</p>
                </div>
                <Save className="icon" aria-hidden="true" />
              </div>
              <div className="field">
                <label htmlFor="ticket-detail-status">Status</label>
                <select
                  className="select"
                  id="ticket-detail-status"
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value as TicketStatus)
                  }
                >
                  <option value="open">Open</option>
                  <option value="wip">WIP</option>
                  <option value="donefix">Done fix</option>
                  <option value="nofix">No fix</option>
                  <option value="expired">Expired</option>
                </select>
              </div>
              <div className="field" style={{ marginTop: '10px' }}>
                <label htmlFor="ticket-detail-department">Department</label>
                <select
                  className="select"
                  id="ticket-detail-department"
                  value={department}
                  onChange={(event) =>
                    setDepartment(
                      event.target.value as TicketDepartment | '',
                    )
                  }
                >
                  <option value="">Unassigned</option>
                  <option value="admin">Admin</option>
                  <option value="sales">Sales</option>
                  <option value="finance">Finance</option>
                  <option value="tech">Tech</option>
                </select>
              </div>
              <div className="field" style={{ marginTop: '10px' }}>
                <label htmlFor="ticket-detail-category">Category</label>
                <input
                  className="input"
                  id="ticket-detail-category"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                />
              </div>
              <button
                className="btn btn-primary"
                type="button"
                disabled={acting}
                onClick={() => void save()}
                style={{ marginTop: '12px' }}
              >
                <Save className="icon" aria-hidden="true" />
                Save ticket
              </button>
            </article>

            <article className="card card-pad">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Add message</h3>
                  <p className="card-subtitle">Balas atau nota dalaman.</p>
                </div>
                <MessageSquare className="icon" aria-hidden="true" />
              </div>
              <div className="field">
                <label htmlFor="ticket-message">Message</label>
                <textarea
                  className="textarea"
                  id="ticket-message"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                />
              </div>
              <label className="check-item" style={{ marginTop: '10px' }}>
                <input
                  type="checkbox"
                  checked={internal}
                  onChange={(event) => setInternal(event.target.checked)}
                />
                <span>Internal note</span>
              </label>
              <button
                className="btn btn-primary"
                type="button"
                disabled={acting || !message.trim()}
                onClick={() => void sendMessage()}
                style={{ marginTop: '12px' }}
              >
                <Send className="icon" aria-hidden="true" />
                Send message
              </button>
            </article>
          </div>
        </aside>
      </section>
    </>
  )
}
