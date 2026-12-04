import { Link, useLocation } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

const titles: Record<string, string> = {
  students: 'Students',
  teachers: 'Teachers',
  classes: 'Classes',
  lessons: 'Lessons',
  'lesson-score': 'Lesson Score',
  invoices: 'Invoices',
  payments: 'Payments',
  payouts: 'Payouts',
  reports: 'Reports',
  users: 'Users & access',
  settings: 'Settings',
  help: 'Help desk',
}

export function PlaceholderPage() {
  const { pathname } = useLocation()
  const segment = pathname.split('/').filter(Boolean).at(-1) ?? ''
  const title = titles[segment] ?? 'Module'

  return (
    <>
      <section className="hero-row">
        <div>
          <span className="eyebrow">CQMS v3</span>
          <h2>{title}</h2>
          <p>Modul ini akan tersedia dalam fasa pembangunan seterusnya.</p>
        </div>
      </section>

      <section className="card card-pad">
        <div className="card-header">
          <div>
            <h3 className="card-title">Akan datang</h3>
            <p className="card-subtitle">
              Asas navigasi dan susun atur sudah sedia untuk modul ini.
            </p>
          </div>
          <span className="badge badge-neutral">Dirancang</span>
        </div>
        <Link className="btn btn-secondary" to="/dashboard">
          Kembali ke Dashboard
          <ArrowRight className="icon" aria-hidden="true" />
        </Link>
      </section>
    </>
  )
}
