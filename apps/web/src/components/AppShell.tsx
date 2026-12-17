import { useEffect, useState } from 'react'
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CreditCard,
  Coins,
  FileText,
  HelpCircle,
  History,
  Home,
  LogOut,
  Menu,
  Package,
  Receipt,
  ReceiptText,
  Scale,
  Settings,
  ShieldCheck,
  ClipboardCheck,
  ClipboardList,
  Megaphone,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  getSession,
  logout as logoutRequest,
  type SessionData,
} from '../lib/api'

const navSections = [
  {
    label: 'Workspace',
    items: [
      { label: 'Dashboard', to: '/dashboard', icon: Home },
      { label: 'Students', to: '/students', icon: Users },
      { label: 'Teachers', to: '/teachers', icon: UserCheck },
      { label: 'Classes', to: '/classes', icon: Calendar },
      { label: 'Lessons', to: '/lessons', icon: BookOpen },
      { label: 'Lesson history', to: '/lessons/history', icon: History },
      { label: 'Corrections', to: '/corrections', icon: ClipboardCheck },
      { label: 'Lesson score', to: '/lesson/score', icon: FileText },
    ],
  },
  {
    label: 'Finance',
    items: [
      { label: 'Invoices', to: '/invoices', icon: Receipt },
      { label: 'Payments', to: '/payments', icon: CreditCard },
      {
        label: 'Payment reconciliation',
        to: '/payments/reconciliation',
        icon: ArrowLeftRight,
      },
      { label: 'Receipts', to: '/receipts', icon: ReceiptText },
      { label: 'Payouts', to: '/payouts', icon: Wallet },
      { label: 'Payout reports', to: '/payouts/reports', icon: BarChart3 },
      { label: 'My payouts', to: '/my-payouts', icon: Wallet },
      { label: 'Packages', to: '/packages', icon: Package },
      { label: 'Credits', to: '/credits', icon: Coins },
      {
        label: 'Credit reconciliation',
        to: '/credits/reconciliation',
        icon: Scale,
      },
      {
        label: 'Finance reports',
        to: '/reports/finance',
        icon: BarChart3,
      },
    ],
  },
  {
    label: 'System',
    items: [
      { label: 'Reports', to: '/reports', icon: BarChart3 },
      {
        label: 'Operational reports',
        to: '/reports/operations',
        icon: BarChart3,
      },
      {
        label: 'Operations health',
        to: '/reports/operations-health',
        icon: ShieldCheck,
      },
      { label: 'Notifications', to: '/notifications', icon: Bell },
      {
        label: 'Notification templates',
        to: '/notifications/templates',
        icon: ClipboardList,
      },
      {
        label: 'Broadcasts',
        to: '/notifications/broadcasts',
        icon: Megaphone,
      },
      { label: 'Users & access', to: '/users', icon: ShieldCheck },
      { label: 'Settings', to: '/settings', icon: Settings },
      { label: 'Help desk', to: '/tickets', icon: HelpCircle },
    ],
  },
] as const

export function AppShell() {
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [session, setSession] = useState<SessionData | null | undefined>(
    undefined,
  )

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    let active = true

    getSession()
      .then((data) => {
        if (active) setSession(data)
      })
      .catch(() => {
        if (active) setSession(null)
      })

    return () => {
      active = false
    }
  }, [])

  if (session === undefined) {
    return (
      <div className="welcome-body">
        <main className="welcome-shell">
          <section className="welcome-card">
            <h1 className="welcome-brand">Memuatkan…</h1>
            <p className="welcome-description">Menyediakan ruang kerja anda.</p>
          </section>
        </main>
      </div>
    )
  }

  if (session === null) {
    return <Navigate to="/login" replace />
  }

  const initials = session.user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  const isAdmin =
    session.roles.includes('super_admin') ||
    session.roles.includes('operations_admin')
  const isSupervisor = session.roles.includes('supervisor')
  const supervisorPaths = new Set([
    '/dashboard',
    '/students',
    '/teachers',
    '/classes',
    '/lessons',
    '/lessons/history',
    '/corrections',
    '/lesson/score',
    '/credits',
    '/credits/reconciliation',
    '/my-payouts',
  ])
  const visibleNavSections = navSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (isAdmin) return true
        if (isSupervisor) return supervisorPaths.has(item.to)
        return item.to === '/dashboard' || item.to === '/my-payouts'
      }),
    }))
    .filter((section) => section.items.length > 0)

  return (
    <div className={`app-body${menuOpen ? ' sidebar-open' : ''}`}>
      <div className="app-shell">
        <aside className="sidebar" data-sidebar>
          <NavLink className="brand" to="/" aria-label="CQMS home">
            <span className="brand-mark">
              <img src="/cqms-icon.png" alt="CQMS" />
            </span>
            <span>
              <span className="brand-name">CQMS</span>
              <span className="brand-sub">Celik Al-Quran</span>
            </span>
          </NavLink>

          <nav className="nav" aria-label="Main navigation">
            {visibleNavSections.map((section) => (
              <div key={section.label}>
                <p className="nav-label">{section.label}</p>
                {section.items.map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `nav-item${isActive ? ' active' : ''}`
                      }
                      onClick={() => setMenuOpen(false)}
                    >
                      <Icon className="icon" aria-hidden="true" />
                      <span>{item.label}</span>
                    </NavLink>
                  )
                })}
              </div>
            ))}
          </nav>

          <div className="sidebar-footer">
            <div className="sidebar-user">
              <span className="avatar gold">{initials || 'CQ'}</span>
              <div className="sidebar-user-copy">
                <strong>{session.user.name}</strong>
                <span>{session.roleLabel}</span>
              </div>
              <button
                className="sidebar-logout"
                type="button"
                aria-label="Log out"
                onClick={async () => {
                  await logoutRequest().catch(() => null)
                  navigate('/login')
                }}
              >
                <LogOut className="icon" aria-hidden="true" />
              </button>
            </div>
          </div>
        </aside>

        <div className="main">
          <button
            className="mobile-menu-fab"
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? (
              <X className="icon" aria-hidden="true" />
            ) : (
              <Menu className="icon" aria-hidden="true" />
            )}
          </button>

          <main className="content">
            <Outlet context={session} />
          </main>
        </div>
      </div>

      <div
        className="mobile-overlay"
        data-overlay
        onClick={() => setMenuOpen(false)}
        role="presentation"
      />
    </div>
  )
}
