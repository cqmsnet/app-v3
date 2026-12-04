import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Coins, Plus, Search } from 'lucide-react'
import {
  formatSen,
  listPackages,
  type PackageListResponse,
} from '../lib/packages'

export function PackagesPage() {
  const [data, setData] = useState<PackageListResponse | null>(null)
  const [q, setQ] = useState('')
  const [mode, setMode] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await listPackages({ q, mode, status, page, perPage: 30 }))
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Pakej tidak dapat dimuatkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, mode, status, page])

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Finance</span>
          <h2>Packages</h2>
          <p>Urus pakej, harga dan kredit yang diberi kepada pelajar.</p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-primary" to="/packages/new">
            <Plus className="icon" aria-hidden="true" />
            Add package
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Package directory</h3>
            <p className="card-subtitle">
              {loading
                ? 'Memuatkan…'
                : `${data?.pagination.total ?? 0} pakej ditemui`}
            </p>
          </div>
          <span className="badge badge-neutral">
            <Coins className="icon" aria-hidden="true" />
            Credit packages
          </span>
        </div>

        <div className="filter-bar">
          <div className="filter-field search-field">
            <label htmlFor="package-search">Search</label>
            <Search className="icon" aria-hidden="true" />
            <input
              className="input"
              id="package-search"
              type="search"
              placeholder="Package code or name…"
              value={q}
              onChange={(event) => {
                setQ(event.target.value)
                setPage(1)
              }}
            />
          </div>

          <div className="filter-field">
            <label htmlFor="package-mode">Mode</label>
            <select
              className="select"
              id="package-mode"
              value={mode}
              onChange={(event) => {
                setMode(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All modes</option>
              <option value="kbo">KBO</option>
              <option value="kbi">KBI</option>
              <option value="kbb">KBB</option>
            </select>
          </div>

          <div className="filter-field">
            <label htmlFor="package-status">Status</label>
            <select
              className="select"
              id="package-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All statuses</option>
              <option value="active">Aktif</option>
              <option value="inactive">Tidak Aktif</option>
              <option value="archived">Arkib</option>
            </select>
          </div>

          <button
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={() => {
              setQ('')
              setMode('')
              setStatus('')
              setPage(1)
            }}
          >
            Reset
          </button>
        </div>

        {loading ? (
          <div className="table-empty">
            <p>Memuatkan pakej…</p>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="table-empty">
            <p>Tiada pakej sepadan dengan penapis ini.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Name</th>
                  <th>Mode</th>
                  <th>Price</th>
                  <th>Credit</th>
                  <th>Hours</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.code}>
                    <td>{row.code}</td>
                    <td>{row.name}</td>
                    <td>{row.mode.toUpperCase()}</td>
                    <td className="num">{formatSen(row.priceSen)}</td>
                    <td className="num">{row.credit}</td>
                    <td className="num">{row.creditHour}</td>
                    <td>
                      <span
                        className={`badge ${
                          row.status === 'active'
                            ? 'badge-success'
                            : row.status === 'inactive'
                              ? 'badge-warning'
                              : 'badge-neutral'
                        }`}
                      >
                        {row.status}
                      </span>
                      {row.isDefault ? (
                        <span className="cell-person-meta"> · default</span>
                      ) : null}
                    </td>
                    <td>
                      <Link
                        className="row-action"
                        to={`/packages/${encodeURIComponent(row.code)}/edit`}
                      >
                        Edit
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
