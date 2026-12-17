import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react'
import { acceptInvite } from '../lib/api'

export function AcceptInvitePage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (password.length < 12) {
      setError('Kata laluan mesti sekurang-kurangnya 12 aksara.')
      return
    }

    if (password !== confirm) {
      setError('Kata laluan dan pengesahan tidak sepadan.')
      return
    }

    setLoading(true)
    setError(null)

    try {
      await acceptInvite(token, password)
      setDone(true)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Kata laluan tidak dapat ditetapkan.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="welcome-body">
      <main className="welcome-shell">
        <section className="welcome-card">
          <div className="welcome-mark">
            <img src="/cqms-icon.png" alt="CQMS" />
          </div>
          <h1 className="welcome-brand">CQMS</h1>
          <p className="welcome-sub">Celik Al-Quran</p>

          {done ? (
            <>
              <div className="invite-success-icon">
                <CheckCircle2 className="icon" aria-hidden="true" />
              </div>
              <p className="welcome-description">
                Kata laluan anda telah ditetapkan. Anda boleh log masuk sekarang.
              </p>
              <div className="welcome-actions">
                <Link className="btn btn-primary" to="/login">
                  Login Sekarang
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="welcome-description">
                Tetapkan kata laluan untuk akaun CQMS anda.
              </p>

              {!token ? (
                <p className="form-error">
                  Pautan jemputan tidak lengkap. Sila minta pautan baharu.
                </p>
              ) : (
                <form className="auth-form" onSubmit={handleSubmit}>
                  <div className="field">
                    <label htmlFor="invite-password">New password</label>
                    <div className="input-wrap">
                      <Lock className="icon" aria-hidden="true" />
                      <input
                        className="input has-toggle"
                        id="invite-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete="new-password"
                        required
                      />
                      <button
                        className="password-toggle"
                        type="button"
                        onClick={() => setShowPassword((visible) => !visible)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? (
                          <EyeOff className="icon icon-sm" aria-hidden="true" />
                        ) : (
                          <Eye className="icon icon-sm" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="invite-confirm">Confirm password</label>
                    <div className="input-wrap">
                      <Lock className="icon" aria-hidden="true" />
                      <input
                        className="input"
                        id="invite-confirm"
                        type={showPassword ? 'text' : 'password'}
                        value={confirm}
                        onChange={(event) => setConfirm(event.target.value)}
                        autoComplete="new-password"
                        required
                      />
                    </div>
                  </div>

                  {error ? <p className="form-error">{error}</p> : null}

                  <button
                    className="btn btn-primary btn-block auth-submit"
                    type="submit"
                    disabled={loading}
                  >
                    {loading ? 'Menyimpan…' : 'Set password'}
                  </button>
                </form>
              )}
            </>
          )}

          <p className="welcome-footer">
            <Link className="text-link" to="/tutorials/guru">
              Panduan Guru CQMS
            </Link>{' '}
            · CQMS v3 · app.celikquran.com
          </p>
        </section>
      </main>
    </div>
  )
}
