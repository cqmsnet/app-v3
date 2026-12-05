import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import {
  createTicket,
  listTickets,
  type TicketDepartment,
  type TicketListResponse,
} from '../lib/tickets'

const statusBadge: Record<string, string> = {
  open: 'badge-warning',
  wip: 'badge-info',
  donefix: 'badge-success',
  nofix: 'badge-neutral',
  expired: 'badge-neutral',
}

export function TicketsPage() {
  const [data, setData] = useState<TicketListResponse | null>(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [department, setDepartment] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [description, setDescription] = useState('')
  const [newDepartment, setNewDepartment] = useState<TicketDepartment | ''>('')
  const [category, setCategory] = useState('')
  const [creating, setCreating] = useState(false)
  const loadRef = useRef(0)

  const load = async () => {
    const requestId = ++loadRef.current
    setLoading(true)
    setError(null)
    try {
      const result = await listTickets({
        q,
        status,
        department,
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
          : 'Tiket tidak dapat dimuatkan.',
      )
    } finally {
      if (requestId === loadRef.current) setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, status, department, page])

  const create = async () => {
    if (!description.trim()) return
    setCreating(true)
    setError(null)
    try {
      await createTicket({
        description,
        department: newDepartment || null,
        category: category || null,
      })
      setDescription('')
      setCategory('')
      setNewDepartment('')
      await load()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Tiket tidak dapat dicipta.',
      )
    } finally {
      setCreating(false)
    }
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">System</span>
          <h2>Help desk</h2>
          <p>Rekod isu operasi, tugasan dan sejarah penyelesaian.</p>
        </div>
        <div className="hero-actions">
          <span className="badge badge-info">Support tickets</span>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="card card-pad form-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Open ticket</h3>
            <p className="card-subtitle">Catat isu baharu untuk tindakan.</p>
          </div>
          <Plus className="icon" aria-hidden="true" />
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="ticket-department">Department</label>
            <select
              className="select"
              id="ticket-department"
              value={newDepartment}
              onChange={(event) =>
                setNewDepartment(event.target.value as TicketDepartment | '')
              }
            >
              <option value="">Unassigned</option>
              <option value="admin">Admin</option>
              <option value="sales">Sales</option>
              <option value="finance">Finance</option>
              <option value="tech">Tech</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="ticket-category">Category</label>
            <input
              className="input"
              id="ticket-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            />
          </div>
          <div className="field field-wide">
            <label htmlFor="ticket-description">Description</label>
            <textarea
              className="textarea"
              id="ticket-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
        </div>
        <button
          className="btn btn-primary"
          type="button"
          disabled={creating || !description.trim()}
          onClick={() => void create()}
          style={{ marginTop: '12px' }}
        >
          <Plus className="icon" aria-hidden="true" />
          Create ticket
        </button>
      </section>

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Ticket list</h3>
            <p className="card-subtitle">
              {loading
                ? 'Memuatkan…'
                : `${data?.pagination.total ?? 0} tiket ditemui`}
            </p>
          </div>
        </div>

        <div className="filter-bar">
          <div className="filter-field search-field">
            <label htmlFor="ticket-search">Search</label>
            <Search className="icon" aria-hidden="true" />
            <input
              className="input"
              id="ticket-search"
              type="search"
              placeholder="Description, category or requester…"
              value={q}
              onChange={(event) => {
                setQ(event.target.value)
                setPage(1)
              }}
            />
          </div>
          <div className="filter-field">
            <label htmlFor="ticket-status">Status</label>
            <select
              className="select"
              id="ticket-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All statuses</option>
              <option value="open">Open</option>
              <option value="wip">WIP</option>
              <option value="donefix">Done fix</option>
              <option value="nofix">No fix</option>
              <option value="expired">Expired</option>
            </select>
          </div>
          <div className="filter-field">
            <label htmlFor="ticket-filter-department">Department</label>
            <select
              className="select"
              id="ticket-filter-department"
              value={department}
              onChange={(event) => {
                setDepartment(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All departments</option>
              <option value="admin">Admin</option>
              <option value="sales">Sales</option>
              <option value="finance">Finance</option>
              <option value="tech">Tech</option>
            </select>
          </div>
          <button
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={() => {
              setQ('')
              setStatus('')
              setDepartment('')
              setPage(1)
            }}
          >
            Reset
          </button>
        </div>

        {loading ? (
          <div className="table-empty">
            <p>Memuatkan tiket…</p>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="table-empty">
            <p>Tiada tiket untuk penapis ini.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Opened</th>
                  <th>Requester</th>
                  <th>Department</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Assigned</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.uuid}>
                    <td className="num">{row.openDate}</td>
                    <td>{row.createdByName}</td>
                    <td>{row.department ?? '—'}</td>
                    <td>{row.category ?? '—'}</td>
                    <td>
                      <span
                        className={`badge ${
                          statusBadge[row.status] ?? 'badge-neutral'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td>{row.assignedToName ?? '—'}</td>
                    <td>
                      <Link
                        className="row-action"
                        to={`/ticket/${row.uuid}`}
                      >
                        View
                      </Link>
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
