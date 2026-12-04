import { Link } from 'react-router-dom'

export function WelcomePage() {
  return (
    <div className="welcome-body">
      <main className="welcome-shell">
        <section className="welcome-card">
          <div className="welcome-mark">
            <img src="/cqms-icon.png" alt="CQMS" />
          </div>

          <h1 className="welcome-brand">CQMS</h1>
          <p className="welcome-sub">Celik Al-Quran</p>

          <p className="welcome-description">
            Selamat datang ke Celik Quran Management System (CQMS), sistem
            aplikasi pengurusan kelas mengaji oleh akademi celikquran.com
          </p>

          <div className="welcome-actions">
            <Link className="btn btn-primary" to="/login">
              Login Sekarang
              <span aria-hidden="true">→</span>
            </Link>
            <a className="btn btn-secondary" href="#registration">
              Saya Mahu Daftar
            </a>
          </div>

          <p className="welcome-footer">CQMS v3 · app.celikquran.com</p>
        </section>
      </main>
    </div>
  )
}
