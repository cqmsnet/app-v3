import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Check, Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { login as loginUser } from '../lib/api'

export function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  return (
    <div className="auth-body">
      <main className="auth-shell">
        <section className="auth-brand">
          <Link className="brand" to="/" aria-label="CQMS home">
            <span className="brand-mark">
              <img src="/cqms-icon.png" alt="CQMS" />
            </span>
            <span>
              <span className="brand-name">CQMS</span>
              <span className="brand-sub">Celik Al-Quran</span>
            </span>
          </Link>

          <div className="auth-copy">
            <span className="eyebrow">Sistem Pengurusan Kualiti Kelas</span>
            <h1>
              Setiap kelas.
              <br />
              <span>Setiap pelajar.</span>
              <br />
              Satu pandangan jelas.
            </h1>
            <p>
              Sistem operasi untuk Celik Al-Quran — pelajar, guru, pelajaran,
              kredit dan bayaran dalam satu ruang kerja yang tenang.
            </p>

            <div className="auth-features">
              <div className="auth-feature">
                <span className="check">
                  <Check className="icon" aria-hidden="true" />
                </span>
                <span>Skor pelajaran dan kehadiran dalam satu aliran</span>
              </div>
              <div className="auth-feature">
                <span className="check">
                  <Check className="icon" aria-hidden="true" />
                </span>
                <span>Keterlihatan kredit, invois dan bayaran</span>
              </div>
              <div className="auth-feature">
                <span className="check">
                  <Check className="icon" aria-hidden="true" />
                </span>
                <span>Akses yang jelas untuk setiap peranan</span>
              </div>
            </div>

            <p className="auth-quote">
              “Sistem terbaik tenggelam dalam kerja. Ia menjadikan langkah
              seterusnya jelas.”
            </p>
          </div>
        </section>

        <section className="auth-panel">
          <div className="auth-card">
            <span className="eyebrow">Selamat kembali</span>
            <h2>Masuk ke CQMS</h2>
            <p>Gunakan e-mel dan kata laluan anda untuk meneruskan.</p>

            <form
              className="auth-form"
              onSubmit={async (event) => {
                event.preventDefault()
                setError(null)
                setLoading(true)

                try {
                  await loginUser(email, password)
                  navigate('/dashboard')
                } catch (requestError) {
                  setError(
                    requestError instanceof Error
                      ? requestError.message
                      : 'Log masuk tidak berjaya.',
                  )
                } finally {
                  setLoading(false)
                }
              }}
            >
              <div className="field">
                <label htmlFor="email">Email address</label>
                <div className="input-wrap">
                  <Mail className="icon" aria-hidden="true" />
                  <input
                    className="input"
                    id="email"
                    name="email"
                    type="email"
                    placeholder="you@celikquran.com"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="password">Password</label>
                <div className="input-wrap">
                  <Lock className="icon" aria-hidden="true" />
                  <input
                    className="input has-toggle"
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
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

              <div className="checkbox-row">
                <label className="checkbox">
                  <input type="checkbox" name="remember" />
                  <span>Keep me signed in</span>
                </label>
                <a className="text-link" href="#forgot">
                  Forgot password?
                </a>
              </div>

              {error ? <p className="form-error">{error}</p> : null}

              <button
                className="btn btn-primary btn-block auth-submit"
                type="submit"
                disabled={loading}
                aria-busy={loading}
              >
                {loading ? 'Sedang masuk…' : 'Sign in'}
                {!loading ? (
                  <ArrowRight className="icon icon-sm" aria-hidden="true" />
                ) : null}
              </button>
            </form>

            <p className="auth-footer">
              Perlukan akses? Hubungi pentadbir CQMS.
              <br />
              app.celikquran.com
            </p>
          </div>
        </section>
      </main>
    </div>
  )
}
