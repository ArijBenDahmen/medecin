import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ICONS, Icon } from './Icon'
import { useApp } from '../store/AppStore'
import type { StaffUser } from '../store/AppStore'
import { useT } from '../i18n'
import './AppShell.css'

/* Menu principal : Tableau de bord, Rendez-vous et Patients pour tous les
   rôles ; Paramètres réservé au médecin (création et réglages du cabinet). */
type NavItem = { key: string; to: string; roles?: StaffUser['role'][] }

const NAV: NavItem[] = [
  { key: 'nav.dashboard', to: '/' },
  { key: 'nav.appointments', to: '/rendez-vous' },
  { key: 'nav.patients', to: '/patients' },
  { key: 'nav.settings', to: '/parametres', roles: ['Médecin'] }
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

  /* Chaque entrée n'apparaît que pour les rôles autorisés. */
  const items = NAV.filter((item) => !item.roles || (role && item.roles.includes(role)))

  return (
    <div className={'shell ' + accent}>
      <div className="pillbar">
        <div className="pillbar__inner">
          <NavLink to="/" className="pillbar__brand">
            {brand}
          </NavLink>

          <nav className="pillbar__nav">
            {items.map((item) => (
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
