import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  ClipboardCheck,
  RefreshCw,
  X,
} from 'lucide-react'
import {
  approveCorrection,
  listCorrections,
  rejectCorrection,
  type CorrectionRow,
} from '../lib/corrections'

const statusLabels: Record<string, string> = {
  pending: 'Menunggu',
  approved: 'Diluluskan',
  rejected: 'Ditolak',
}

const statusBadge: Record<string, string> = {
  pending: 'badge-warning',
  approved: 'badge-success',
  rejected: 'badge-neutral',
}

function proposedSummary(raw: string) {
  try {
    const data = JSON.parse(raw) as Record<string, unknown>
    const parts: string[] = []
    if (data.grade) parts.push(`Grade ${String(data.grade)}`)
    if (data.pageFrom != null || data.pageTo != null) {
      parts.push(`Page ${data.pageFrom ?? '—'}–${data.pageTo ?? '—'}`)
    }
    if (data.credit != null) parts.push(`Credit ${String(data.credit)}`)
    if (data.remarks) parts.push(`Remarks: ${String(data.remarks)}`)
    return parts.length > 0 ? parts.join(' · ') : 'Tiada perubahan teks'
  } catch {
    return 'Cadangan tidak dapat dibaca'
  }
}

export function CorrectionsPage() {
  const [items, setItems] = useState<CorrectionRow[]>([])
  const [status, setStatus] = useState('pending')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [acting, setActing] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await listCorrections({ status, page, perPage: 30 })
      setItems(result.items)
      setTotal(result.pagination.total)
      setTotalPages(result.pagination.totalPages)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Permohonan pembetulan tidak dapat dimuatkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, page])

  const decide = async (row: CorrectionRow, approve: boolean) => {
    setActing(row.uuid)
    try {
      if (approve) {
        await approveCorrection(row.uuid)
      } else {
        await rejectCorrection(row.uuid)
      }
      await load()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Keputusan tidak dapat disimpan.',
      )
    } finally {
      setActing(null)
    }
  }

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">Lessons</span>
          <h2>Corrections</h2>
          <p>Semak dan putuskan permohonan pembetulan skor pelajaran.</p>
        </div>
        <div className="hero-actions">
          <button
            className="btn btn-secondary"
            type="button"
            disabled={loading}
            onClick={() => void load()}
          >
            <RefreshCw className="icon" aria-hidden="true" />
            Refresh
          </button>
          <Link className="btn btn-secondary" to="/lessons">
            <ArrowLeft className="icon" aria-hidden="true" />
            Back to lessons
          </Link>
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="card table-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Correction requests</h3>
            <p className="card-subtitle">
              {loading ? 'Memuatkan…' : `${total} permohonan ditemui`}
            </p>
          </div>
          <span className="badge badge-info">
            <ClipboardCheck className="icon" aria-hidden="true" />
            {items.filter((row) => row.status === 'pending').length} menunggu
          </span>
        </div>

        <div className="filter-bar">
          <div className="filter-field">
            <label htmlFor="correction-status">Status</label>
            <select
              className="select"
              id="correction-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
            >
              <option value="pending">Menunggu</option>
              <option value="approved">Diluluskan</option>
              <option value="rejected">Ditolak</option>
              <option value="">Semua status</option>
            </select>
          </div>
          <button
            className="btn btn-secondary btn-sm"
            type="button"
            onClick={() => {
              setStatus('pending')
              setPage(1)
            }}
          >
            Reset
          </button>
        </div>

        {loading ? (
          <div className="table-empty">
            <p>Memuatkan permohonan…</p>
          </div>
        ) : items.length === 0 ? (
          <div className="table-empty">
            <p>Tiada permohonan pembetulan.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Lesson date</th>
                  <th>Student</th>
                  <th>Teacher</th>
                  <th>Reason</th>
                  <th>Proposed</th>
                  <th>Requested by</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.uuid}>
                    <td className="num">{row.lessonDate}</td>
                    <td>{row.studentName}</td>
                    <td>{row.teacherCode}</td>
                    <td>{row.reason}</td>
                    <td>{proposedSummary(row.proposed)}</td>
                    <td>{row.requestedByName ?? '—'}</td>
                    <td>
                      <span
                        className={`badge ${
                          statusBadge[row.status] ?? 'badge-neutral'
                        }`}
                      >
                        {statusLabels[row.status] ?? row.status}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <Link
                          className="row-action"
                          to={`/lessons/${row.lessonUuid}`}
                        >
                          View lesson
                        </Link>
                        {row.status === 'pending' ? (
                          <>
                            <button
                              className="row-action"
                              type="button"
                              disabled={acting === row.uuid}
                              onClick={() => void decide(row, true)}
                            >
                              <Check className="icon" aria-hidden="true" />
                              Approve
                            </button>
                            <button
                              className="row-action"
                              type="button"
                              disabled={acting === row.uuid}
                              onClick={() => void decide(row, false)}
                            >
                              <X className="icon" aria-hidden="true" />
                              Reject
                            </button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && items.length > 0 ? (
          <div className="pagination">
            <p>
              Halaman {page} daripada {totalPages}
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
                disabled={page >= totalPages}
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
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
