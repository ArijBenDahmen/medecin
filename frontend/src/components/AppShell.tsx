import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ICONS, Icon } from './Icon'
import { useApp } from '../store/AppStore'
import type { StaffUser } from '../store/AppStore'
import { useT } from '../i18n'
import './AppShell.css'

/* Menu principal, identique pour tous les rôles (Tableau de bord,
   Rendez-vous, Patients). Les paramètres restent accessibles au médecin
   depuis la pastille du rôle, en haut à droite. */
type NavItem = { key: string; to: string; roles?: StaffUser['role'][] }

const NAV: NavItem[] = [
  { key: 'nav.dashboard', to: '/' },
  { key: 'nav.appointments', to: '/rendez-vous' },
  { key: 'nav.patients', to: '/patients' }
]

export default function AppShell() {
  const app = useApp()
  const t = useT()
  const navigate = useNavigate()
  const location = useLocation()

  const role = app.session?.role
  const brand = app.cabinet.nom.trim() || 'Cabinet Santé'
  const canManage = role === 'Médecin'

  /* La couleur d'accent suit le rôle connecté. */
  const accent =
    role === 'Secrétaire'
      ? 'shell--secretaire'
      : role === 'Aide-médecin'
        ? 'shell--aide'
        : 'shell--medecin'

  const signOut = () => {
    app.logout()
    navigate('/login')
  }

  /* Les paramètres sont réservés au médecin. */
  if (role && location.pathname === '/parametres' && !canManage) {
    return <Navigate to="/" replace />
  }

  return (
    <div className={'shell ' + accent}>
      <div className="pillbar">
        <div className="pillbar__inner">
          <NavLink to="/" className="pillbar__brand">
            {brand}
          </NavLink>

          <nav className="pillbar__nav">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  'pillbar__link' + (isActive ? ' pillbar__link--active' : '')
                }
              >
                {t(item.key)}
              </NavLink>
            ))}
          </nav>

          <div className="pillbar__right">
            <div className="pillbar__account">
              <button
                type="button"
                className={'pillbar__lang-btn' + (app.lang === 'fr' ? ' is-on' : '')}
                onClick={() => app.setLang('fr')}
                aria-pressed={app.lang === 'fr'}
              >
                FR
              </button>
              <span className="pillbar__sep">/</span>
              <button
                type="button"
                className={'pillbar__lang-btn' + (app.lang === 'en' ? ' is-on' : '')}
                onClick={() => app.setLang('en')}
                aria-pressed={app.lang === 'en'}
              >
                EN
              </button>
              <span className="pillbar__sep">·</span>
              {canManage ? (
                <button
                  type="button"
                  className="pillbar__role pillbar__role--link"
                  onClick={() => navigate('/parametres')}
                  title={t('nav.settings')}
                >
                  {role}
                </button>
              ) : (
                <span className="pillbar__role">{role ?? 'Médecin'}</span>
              )}
            </div>

            <button
              className="pillbar__signout"
              onClick={signOut}
              aria-label={t('shell.logout')}
              title={t('shell.logout')}
            >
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
