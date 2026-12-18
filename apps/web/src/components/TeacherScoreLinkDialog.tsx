import { useEffect, useState } from 'react'
import {
  Check,
  Copy,
  Link2,
  Loader2,
  ShieldAlert,
  X,
} from 'lucide-react'
import {
  createTeacherScoreLink,
  getTeacherScoreLink,
  revokeTeacherScoreLink,
  type TeacherScoreLinkStatus,
} from '../lib/teachers'

interface TeacherScoreLinkDialogProps {
  teacher: { uuid: string; name: string; code: string }
  onClose: () => void
}

function formatDateTime(value: string | null) {
  if (!value) return 'Belum digunakan'
  return new Date(value).toLocaleString('ms-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function TeacherScoreLinkDialog({
  teacher,
  onClose,
}: TeacherScoreLinkDialogProps) {
  const [status, setStatus] = useState<TeacherScoreLinkStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    getTeacherScoreLink(teacher.uuid)
      .then((data) => {
        if (active) setStatus(data)
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Status pautan skor tidak dapat dimuatkan.',
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [teacher.uuid])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const generate = async () => {
    setSaving(true)
    setError(null)
    setCopied(false)
    try {
      const result = await createTeacherScoreLink(teacher.uuid)
      setUrl(result.url)
      const next = await getTeacherScoreLink(teacher.uuid)
      setStatus(next)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Pautan skor tidak dapat dijana.',
      )
    } finally {
      setSaving(false)
    }
  }

  const revoke = async () => {
    setSaving(true)
    setError(null)
    try {
      await revokeTeacherScoreLink(teacher.uuid)
      setUrl(null)
      const next = await getTeacherScoreLink(teacher.uuid)
      setStatus(next)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Pautan skor tidak dapat dibatalkan.',
      )
    } finally {
      setSaving(false)
    }
  }

  const copy = async () => {
    if (!url) return
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable')
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setError('Pautan tidak dapat disalin secara automatik. Sila salin manual.')
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={onClose}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="score-link-dialog-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h3 className="modal-title" id="score-link-dialog-title">
              Lesson score link
            </h3>
            <p className="card-subtitle">
              {teacher.name} &middot; {teacher.code}
            </p>
          </div>
          <button
            className="modal-close"
            type="button"
            aria-label="Close"
            onClick={onClose}
          >
            <X className="icon" aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body">
          <p className="helper" style={{ marginTop: 0 }}>
            Pautan ini membolehkan guru mengisi skor pelajaran pelajar tanpa
            log masuk. Kongsikan hanya dengan guru berkenaan.
          </p>

          {loading ? (
            <p className="muted">
              <Loader2 className="icon spin" aria-hidden="true" /> Memuatkan
              status pautan...
            </p>
          ) : (
            <>
              {url ? (
                <div className="field">
                  <label htmlFor="teacher-score-link-url">New link</label>
                  <div className="invite-link-row">
                    <code id="teacher-score-link-url">{url}</code>
                    <button
                      className="btn btn-secondary btn-sm"
                      type="button"
                      onClick={() => void copy()}
                    >
                      {copied ? (
                        <Check className="icon" aria-hidden="true" />
                      ) : (
                        <Copy className="icon" aria-hidden="true" />
                      )}
                      {copied ? 'Disalin' : 'Copy'}
                    </button>
                  </div>
                  <p className="helper">
                    Simpan pautan ini sekarang. Pautan lama tidak lagi sah jika
                    anda menjana pautan baharu.
                  </p>
                </div>
              ) : null}

              {status?.active ? (
                <div className="info-grid" style={{ marginTop: 14 }}>
                  <div className="info-item">
                    <span>Status</span>
                    <strong>Pautan aktif</strong>
                  </div>
                  <div className="info-item">
                    <span>Expires</span>
                    <strong>{formatDateTime(status.active.expiresAt)}</strong>
                  </div>
                  <div className="info-item">
                    <span>Last used</span>
                    <strong>{formatDateTime(status.active.lastUsedAt)}</strong>
                  </div>
                  <div className="info-item">
                    <span>Generated</span>
                    <strong>{formatDateTime(status.active.createdAt)}</strong>
                  </div>
                </div>
              ) : !url ? (
                <p className="muted" style={{ marginTop: 14 }}>
                  Tiada pautan aktif untuk guru ini.
                </p>
              ) : null}

              {status?.teacher.status !== 'active' ? (
                <p className="form-error" style={{ marginTop: 14 }}>
                  <ShieldAlert className="icon" aria-hidden="true" /> Hanya guru
                  aktif boleh menggunakan pautan skor.
                </p>
              ) : null}

              {error ? (
                <p className="form-error" style={{ marginTop: 14 }}>
                  {error}
                </p>
              ) : null}
            </>
          )}
        </div>

        <div className="modal-actions">
          {status?.active ? (
            <button
              className="btn btn-secondary"
              type="button"
              disabled={saving}
              onClick={() => void revoke()}
            >
              {saving ? (
                <Loader2 className="icon" aria-hidden="true" />
              ) : (
                <ShieldAlert className="icon" aria-hidden="true" />
              )}
              Revoke link
            </button>
          ) : null}
          <button
            className="btn btn-primary"
            type="button"
            disabled={saving || status?.teacher.status !== 'active'}
            onClick={() => void generate()}
          >
            {saving ? (
              <Loader2 className="icon" aria-hidden="true" />
            ) : (
              <Link2 className="icon" aria-hidden="true" />
            )}
            {status?.active ? 'Generate new link' : 'Generate link'}
          </button>
        </div>
      </div>
    </div>
  )
}
