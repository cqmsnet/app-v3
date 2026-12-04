import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="welcome-body">
      <main className="welcome-shell">
        <section className="welcome-card">
          <span className="eyebrow">404</span>
          <h1 className="welcome-brand">Halaman tidak ditemui</h1>
          <p className="welcome-description">
            Alamat yang anda buka tidak wujud dalam CQMS v3.
          </p>
          <div className="welcome-actions">
            <Link className="btn btn-primary" to="/">
              Kembali ke halaman utama
            </Link>
          </div>
        </section>
      </main>
    </div>
  )
}
