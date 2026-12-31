import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ICONS, Icon } from './Icon'
import { initialsOf, useApp } from '../store/AppStore'
import type { StaffUser } from '../store/AppStore'
import './AppShell.css'

/* Chaque page indique les rôles autorisés. Sans restriction = tout le monde.
   Le rôle provient de l'équipe du cabinet (Paramètres → Utilisateurs & rôles). */
type NavItem = { label: string; to: string; roles?: StaffUser['role'][] }

const NAV: NavItem[] = [
  { label: 'Tableau de bord', to: '/' },
  { label: 'Rendez-vous', to: '/rendez-vous' },
  { label: 'Patients', to: '/patients' },
  { label: 'Consultations', to: '/consultations', roles: ['Médecin', 'Assistant'] },
  { label: 'Facturation', to: '/facturation' },
  { label: 'Documents', to: '/documents', roles: ['Médecin', 'Assistant'] },
  { label: 'Paramètres', to: '/parametres', roles: ['Médecin'] }
]

export default function AppShell() {
  const app = useApp()
  const navigate = useNavigate()
  const location = useLocation()

  /* Identité issue de la connexion */
  const name = app.session?.name ?? 'Utilisateur'
  const role = app.session?.role
  const parts = name.replace(/^(dr|dre|prof)\.?\s+/i, '').split(/\s+/).filter(Boolean)
  const initials =
    parts.length > 1 ? initialsOf(parts[0], parts[parts.length - 1]) : name.slice(0, 2).toUpperCase()

  const nav = NAV.filter((item) => !item.roles || !role || item.roles.includes(role))

  const signOut = () => {
    app.logout()
    navigate('/login')
  }

  /* Un rôle sans accès est renvoyé vers le tableau de bord. */
  const current = NAV.find((item) => item.to === location.pathname)
  if (role && current?.roles && !current.roles.includes(role)) {
    return <Navigate to="/" replace />
  }

  const brand = app.cabinet.nom.trim()

  return (
    <div className="shell">
      <div className="pillbar">
        <div className="pillbar__inner">
          <NavLink to="/" className="pillbar__brand" aria-label={`${brand || 'Cabinet Santé'} — accueil`}>
            <span className="pillbar__logo">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </span>
            {brand ? (
              <span className="pillbar__wordmark">{brand}</span>
            ) : (
              <span className="pillbar__wordmark">
                Cabinet<em>Santé</em>
              </span>
            )}
          </NavLink>

          <nav className="pillbar__nav">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  'pillbar__link' + (isActive ? ' pillbar__link--active' : '')
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="pillbar__right">
            <span className="pillbar__role" title={name}>
              {role ?? 'Médecin'}
            </span>
            <span className="avatar avatar--sm avatar--blue" title={name}>
              {initials}
            </span>
            <button className="pillbar__signout" onClick={signOut} aria-label="Se déconnecter" title="Se déconnecter">
              <Icon path={ICONS.logout} size={17} />
            </button>
          </div>
        </div>
      </div>

      <main className="shell__main">
        <Outlet />
      </main>
    </div>
  )
}
