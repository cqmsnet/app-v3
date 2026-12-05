import { useEffect, useState } from 'react'
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  ChevronDown,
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
  Search,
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
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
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
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [session, setSession] = useState<SessionData | null | undefined>(
    undefined,
  )

  const navItems = navSections.flatMap((section) =>
    section.items.map((item) => ({
      ...item,
      section: section.label,
    })),
  )
  const currentNav =
    navItems
      .filter(
        (item) =>
          location.pathname === item.to ||
          location.pathname.startsWith(`${item.to}/`),
      )
      .sort((a, b) => b.to.length - a.to.length)[0] ?? {
      label: 'Dashboard',
      to: '/dashboard',
      section: 'Workspace',
    }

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
            <span className="eyebrow">CQMS</span>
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
            {navSections.map((section) => (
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
            <p className="preview-label">CQMS v3</p>
            <p className="sidebar-version">Foundation build · 0.1.0</p>
          </div>
        </aside>

        <div className="main">
          <header className="topbar">
            <button
              className="icon-btn mobile-menu"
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

            <div className="topbar-title">
              <div className="breadcrumb">
                <span>{currentNav.section}</span>
                <span className="sep">/</span>
                <span>{currentNav.label}</span>
              </div>
              <h1>{currentNav.label}</h1>
            </div>

            <div className="topbar-actions">
              <div className="search-pill" role="search">
                <Search className="icon" aria-hidden="true" />
                <span>Search students, invoices…</span>
                <kbd>⌘ K</kbd>
              </div>
              <button
                className="icon-btn has-dot"
                type="button"
                aria-label="Notifications"
              >
                <Bell className="icon" aria-hidden="true" />
              </button>
              <button className="profile-btn" type="button" aria-label="Account menu">
                <span className="avatar gold">{initials || 'CQ'}</span>
                <span className="profile-copy">
                  <strong>{session.user.name}</strong>
                  <span>{session.roleLabel}</span>
                </span>
                <ChevronDown className="icon" aria-hidden="true" />
              </button>
              <button
                className="icon-btn"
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
          </header>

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
