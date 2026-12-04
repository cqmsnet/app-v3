import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bell,
  ClipboardList,
  Megaphone,
  RefreshCw,
  Search,
} from 'lucide-react'
import {
  listNotifications,
  processNotifications,
  retryNotification,
  type NotificationListResponse,
} from '../lib/notifications'

const statusBadge: Record<string, string> = {
  pending: 'badge-warning',
  sent: 'badge-success',
  failed: 'badge-danger',
  cancelled: 'badge-neutral',
}

export function NotificationsPage() {
  const [data, setData] = useState<NotificationListResponse | null>(null)
  const [status, setStatus] = useState('')
  const [channel, setChannel] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [acting, setActing] = useState(false)
  const loadRef = useRef(0)

  const load = async () => {
    const requestId = ++loadRef.current
    setLoading(true)
    setError(null)
    try {
      const result = await listNotifications({
        status,
        channel,
        q,
        page,
        perPage: 30,
      })
      if (requestId !== loadRef.current) return
      setData(result)
    } catch (requestError) {
      if (requestId !== loadRef.current) return
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Notifikasi tidak dapat dimuatkan.',
      )
    } finally {
      if (requestId === loadRef.current) setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, channel, q, page])

  const processQueue = async () => {
    setActing(true)
    setError(null)
    setMessage(null)
    try {
      const result = await processNotifications()
      setMessage(`${result.processed} notifikasi diproses.`)
      await load()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Queue tidak dapat diproses.',
      )
    } finally {
      setActing(false)
    }
  }

  const retry = async (uuid: string) => {
    setActing(true)
    setError(null)
    try {
      await retryNotification(uuid)
      await load()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Notifikasi tidak dapat dicuba semula.',
      )
    } finally {
      setActing(false)
    }
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">System</span>
          <h2>Notifications</h2>
          <p>Log penghantaran, retry dan status provider WhatsApp.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/notifications/templates">
            <ClipboardList className="icon" aria-hidden="true" />
            Templates
          </Link>
          <Link className="btn btn-secondary" to="/notifications/broadcasts">
            <Megaphone className="icon" aria-hidden="true" />
            Broadcasts
          </Link>
          <button
            className="btn btn-primary"
            type="button"
            disabled={acting}
            onClick={() => void processQueue()}
          >
            <RefreshCw className="icon" aria-hidden="true" />
            Process queue
          </button>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}
      {message ? (
        <p className="helper" style={{ marginBottom: '12px' }}>
          {message}
        </p>
      ) : null}

      <section className="report-summary">
        <div className="report-summary-item">
          <span>Pending</span>
          <strong>{data?.statusCounts.pending ?? '—'}</strong>
        </div>
        <div className="report-summary-item">
          <span>Sent</span>
          <strong>{data?.statusCounts.sent ?? '—'}</strong>
        </div>
        <div className="report-summary-item">
          <span>Failed</span>
          <strong>{data?.statusCounts.failed ?? '—'}</strong>
        </div>
        <div className="report-summary-item">
          <span>Cancelled</span>
          <strong>{data?.statusCounts.cancelled ?? '—'}</strong>
        </div>
      </section>

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Delivery log</h3>
            <p className="card-subtitle">
              {loading
                ? 'Memuatkan…'
                : `${data?.pagination.total ?? 0} notifikasi ditemui`}
            </p>
          </div>
          <span className="badge badge-info">
            <Bell className="icon" aria-hidden="true" />
            WhatsApp
          </span>
        </div>

        <div className="filter-bar">
          <div className="filter-field search-field">
            <label htmlFor="notification-search">Search</label>
            <Search className="icon" aria-hidden="true" />
            <input
              className="input"
              id="notification-search"
              type="search"
              placeholder="Recipient or template…"
              value={q}
              onChange={(event) => {
                setQ(event.target.value)
                setPage(1)
              }}
            />
          </div>
          <div className="filter-field">
            <label htmlFor="notification-status">Status</label>
            <select
              className="select"
              id="notification-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="sent">Sent</option>
              <option value="failed">Failed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <div className="filter-field">
            <label htmlFor="notification-channel">Channel</label>
            <select
              className="select"
              id="notification-channel"
              value={channel}
              onChange={(event) => {
                setChannel(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All channels</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="email">Email</option>
              <option value="in_app">In-app</option>
            </select>
          </div>
          <button
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={() => {
              setQ('')
              setStatus('')
              setChannel('')
              setPage(1)
            }}
          >
            Reset
          </button>
        </div>

        {loading ? (
          <div className="table-empty">
            <p>Memuatkan notifikasi…</p>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="table-empty">
            <p>Tiada notifikasi untuk penapis ini.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Created</th>
                  <th>Recipient</th>
                  <th>Template</th>
                  <th>Status</th>
                  <th>Attempts</th>
                  <th>Error</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.uuid}>
                    <td className="num">
                      {new Date(row.createdAt).toLocaleString('ms-MY')}
                    </td>
                    <td>{row.recipient}</td>
                    <td>{row.templateKey}</td>
                    <td>
                      <span
                        className={`badge ${
                          statusBadge[row.status] ?? 'badge-neutral'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="num">{row.attempts}</td>
                    <td>{row.error ?? '—'}</td>
                    <td>
                      {row.status === 'failed' ? (
                        <button
                          className="row-action"
                          type="button"
                          disabled={acting}
                          onClick={() => void retry(row.uuid)}
                        >
                          Retry
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.items.length > 0 ? (
          <div className="pagination">
            <p>
              Halaman {page} daripada {data.pagination.totalPages}
            </p>
            <div className="page-buttons">
              <button
                className="page-btn"
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                ←
              </button>
              <button
                className="page-btn"
                type="button"
                disabled={page >= data.pagination.totalPages}
                onClick={() =>
                  setPage((current) =>
                    Math.min(data.pagination.totalPages, current + 1),
                  )
                }
              >
                →
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </>
  )
}
