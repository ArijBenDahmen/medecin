import { useState } from 'react'
import { useApp, initialsOf, ROLES, SPECIALTIES } from '../store/AppStore'
import type { Cabinet, StaffUser } from '../store/AppStore'
import { ICONS, Icon } from '../components/Icon'
import './ParametresPage.css'

/* ------------------------------------------------------------------ */
/* Constantes                                                          */
/* ------------------------------------------------------------------ */

const SECTIONS = [
  { id: 's-cabinet', label: 'Cabinet' },
  { id: 's-users', label: 'Utilisateurs & rôles' },
  { id: 's-notifs', label: 'Notifications' },
  { id: 's-data', label: 'Sauvegarde & données' },
  { id: 's-logs', label: "Journal d'activité" }
]

const ROLE_TAG: Record<StaffUser['role'], string> = {
  Médecin: 'tag--blue',
  Secrétaire: 'tag--neutral',
  'Aide-médecin': 'tag--lime'
}

type CabinetForm = Cabinet

function initialsFor(name: string) {
  const parts = name.replace(/^Dr\.?\s+/i, '').split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '—'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return initialsOf(parts[0], parts[parts.length - 1])
}

/* ------------------------------------------------------------------ */
/* Modale de confirmation réutilisable                                 */
/* ------------------------------------------------------------------ */

function ConfirmModal({
  title,
  text,
  confirmLabel,
  onCancel,
  onConfirm
}: {
  title: string
  text: string
  confirmLabel: string
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <div className="modal" role="dialog" aria-modal="true" onClick={onCancel}>
      <div className="modal__panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal__head">
          <div className="modal__title">{title}</div>
          <button className="icon-btn" aria-label="Fermer" onClick={onCancel}>
            <Icon path={ICONS.close} />
          </button>
        </div>
        <p className="muted settings__modal-text">{text}</p>
        <div className="modal__foot">
          <button className="btn btn--ghost" onClick={onCancel}>
            Annuler
          </button>
          <button className="btn btn--danger" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function ParametresPage() {
  const app = useApp()

  const [active, setActive] = useState('s-cabinet')

  /* Le profil du cabinet vit dans le store : il est alimenté par la connexion
     puis complété ici, et il est réutilisé par l'en-tête et la page de connexion. */
  const [cabinet, setCabinet] = useState<CabinetForm>(() => ({ ...app.cabinet }))
  const [cabinetError, setCabinetError] = useState('')

  const [addOpen, setAddOpen] = useState(false)
  const [uName, setUName] = useState('')
  const [uEmail, setUEmail] = useState('')
  const [uPassword, setUPassword] = useState('')
  const [uRole, setURole] = useState<StaffUser['role']>('Secrétaire')
  const [uError, setUError] = useState('')

  const [toDelete, setToDelete] = useState<StaffUser | null>(null)
  const [resetOpen, setResetOpen] = useState(false)

  const [notifs, setNotifs] = useState({ sms: true, mail: true, impayes: true, backup: false })
  const [delai, setDelai] = useState('24 h avant')

  const update = (patch: Partial<CabinetForm>) => setCabinet((c) => ({ ...c, ...patch }))

  const goTo = (id: string) => {
    setActive(id)
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const saveAll = () => {
    app.notify('Paramètres enregistrés', 'Vos préférences ont été sauvegardées.')
    app.addLog('Paramètres généraux enregistrés')
  }

  const saveCabinet = () => {
    if (!cabinet.nom.trim() || !cabinet.praticien.trim()) {
      setCabinetError('Le nom du cabinet et le praticien sont obligatoires.')
      return
    }
    setCabinetError('')
    app.saveCabinet({ ...cabinet })
  }

  const openAdd = () => {
    setUName('')
    setUEmail('')
    setUPassword('')
    setURole('Secrétaire')
    setUError('')
    setAddOpen(true)
  }

  const addUser = () => {
    const email = uEmail.trim()
    if (!uName.trim() || !email) {
      setUError('Veuillez renseigner le nom et l’adresse e-mail.')
      return
    }
    if (!uPassword.trim()) {
      setUError('Définissez un mot de passe : c’est celui du compte du membre.')
      return
    }
    if (app.staff.some((u) => u.email.trim().toLowerCase() === email.toLowerCase())) {
      setUError('Un compte utilise déjà cette adresse e-mail.')
      return
    }
    app.addStaff({ name: uName.trim(), email, password: uPassword, role: uRole })
    setAddOpen(false)
  }

  const toggleNotif = (key: keyof typeof notifs, title: string) => {
    const next = !notifs[key]
    setNotifs((n) => ({ ...n, [key]: next }))
    app.notify(
      next ? `${title} activé` : `${title} désactivé`,
      next ? 'Cette notification a été activée.' : 'Cette notification a été désactivée.',
      next ? 'success' : 'error'
    )
  }

  const backupNow = () => {
    app.notify('Sauvegarde terminée', 'Vos données ont été sauvegardées à l’instant.')
    app.addLog('Sauvegarde manuelle effectuée')
  }

  return (
    <div className="container">
      <header className="page-head">
        <div>
          <p className="eyebrow">Configuration</p>
          <h1 className="display">Paramètres</h1>
          <p className="muted page-head__sub">Profil du cabinet, équipe, notifications et données.</p>
        </div>
        <div className="page-head__actions">
          <button
            className="btn btn--ghost"
            onClick={() => app.notify('Centre d’aide', 'Consultez le guide du cabinet pour configurer votre espace.')}
          >
            Aide
          </button>
          <button className="btn btn--primary" onClick={saveAll}>
            Enregistrer tout
          </button>
        </div>
      </header>

      <div className="settings">
        {/* Navigation interne */}
        <nav className="settings__nav" aria-label="Sections des paramètres">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              className={'settings__nav-item' + (active === s.id ? ' settings__nav-item--active' : '')}
              onClick={() => goTo(s.id)}
            >
              {s.label}
            </button>
          ))}
        </nav>

        <div className="settings__content">
          {/* 1 — Cabinet */}
          <section className="card card--pad" id="s-cabinet">
            <header className="card__head">
              <div>
                <p className="eyebrow eyebrow--blue">Cabinet</p>
                <h3 className="h3">Profil du cabinet</h3>
                <p className="muted settings__note">
                  Ces informations proviennent de la connexion et peuvent être modifiées ici.
                </p>
              </div>
            </header>

            {cabinetError && (
              <div className="alert alert--error mb-16" role="alert">
                <Icon path={ICONS.alert} size={18} />
                {cabinetError}
              </div>
            )}

            <div className="settings__grid">
              <label className="field">
                <span className="label">Nom du cabinet</span>
                <input className="input" value={cabinet.nom} onChange={(e) => update({ nom: e.target.value })} />
              </label>

              <label className="field">
                <span className="label">Spécialité</span>
                <select className="input" value={cabinet.specialite} onChange={(e) => update({ specialite: e.target.value })}>
                  {SPECIALTIES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span className="label">Praticien</span>
                <input
                  className="input"
                  list="praticiens-equipe"
                  placeholder="Nom du praticien"
                  value={cabinet.praticien}
                  onChange={(e) => update({ praticien: e.target.value })}
                />
                <datalist id="praticiens-equipe">
                  {app.staff
                    .filter((u) => u.role === 'Médecin')
                    .map((u) => (
                      <option key={u.id} value={u.name} />
                    ))}
                </datalist>
              </label>

              <label className="field">
                <span className="label">Téléphone</span>
                <input className="input" value={cabinet.tel} onChange={(e) => update({ tel: e.target.value })} />
              </label>

              <label className="field">
                <span className="label">Email</span>
                <input className="input" type="email" value={cabinet.email} onChange={(e) => update({ email: e.target.value })} />
              </label>

              <label className="field">
                <span className="label">Matricule fiscal</span>
                <input className="input" value={cabinet.matricule} onChange={(e) => update({ matricule: e.target.value })} />
              </label>

              <label className="field span-2">
                <span className="label">Adresse</span>
                <input className="input" value={cabinet.adresse} onChange={(e) => update({ adresse: e.target.value })} />
              </label>

              <label className="field">
                <span className="label">Devise</span>
                <input className="input" value="TND — Dinar tunisien" readOnly />
              </label>

              <label className="field">
                <span className="label">Horaires d'ouverture</span>
                <input className="input" value={cabinet.horaires} onChange={(e) => update({ horaires: e.target.value })} />
              </label>
            </div>

            <div className="settings__foot">
              <button className="btn btn--primary" onClick={saveCabinet}>
                Enregistrer le profil
              </button>
            </div>
          </section>

          {/* 2 — Utilisateurs & rôles */}
          <section className="card card--pad" id="s-users">
            <header className="card__head">
              <div>
                <p className="eyebrow eyebrow--blue">Équipe</p>
                <h3 className="h3">Utilisateurs & rôles</h3>
                <p className="muted settings__note">
                  Chaque membre a son propre compte : un e-mail, un mot de passe et un rôle. Il se
                  connecte ensuite avec ses identifiants, dans l'onglet « Membre de l'équipe » de la
                  page de connexion.
                </p>
              </div>
              <button className="btn btn--primary btn--sm" onClick={openAdd}>
                <Icon path={ICONS.plus} size={15} />
                Ajouter un utilisateur
              </button>
            </header>

            {app.staff.length === 0 ? (
              <div className="empty">
                <span className="empty__icon">
                  <Icon path={ICONS.users} size={26} />
                </span>
                <span className="empty__title">Aucun utilisateur</span>
                <span className="empty__text">Ajoutez les membres de votre équipe pour leur donner accès.</span>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Utilisateur</th>
                      <th>E-mail</th>
                      <th>Rôle</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {app.staff.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <div className="cell-user">
                            <span className="avatar avatar--sm avatar--blue">{initialsFor(u.name)}</span>
                            <span className="cell-user__name">{u.name}</span>
                          </div>
                        </td>
                        <td className="muted">{u.email}</td>
                        <td>
                          <span className={'tag ' + ROLE_TAG[u.role]}>{u.role}</span>
                        </td>
                        <td className="text-right">
                          <button className="icon-btn" aria-label={`Retirer ${u.name}`} onClick={() => setToDelete(u)}>
                            <Icon path={ICONS.trash} size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="muted settings__hint">
              Le praticien est enregistré automatiquement comme compte « Médecin » à la création du
              cabinet. Le médecin et l'aide-médecin ont le même accès complet ; la secrétaire gère les
              patients, les rendez-vous et les paiements.
            </p>
          </section>

          {/* 3 — Notifications */}
          <section className="card card--pad" id="s-notifs">
            <header className="card__head">
              <div>
                <p className="eyebrow eyebrow--blue">Notifications</p>
                <h3 className="h3">Alertes & rappels</h3>
              </div>
            </header>

            <div className="switch-row">
              <div>
                <div className="switch-row__title">Rappels SMS</div>
                <div className="switch-row__text">Envoyer un rappel 24 h avant chaque rendez-vous.</div>
              </div>
              <button
                className={'switch' + (notifs.sms ? ' switch--on' : '')}
                aria-pressed={notifs.sms}
                aria-label="Rappels SMS"
                onClick={() => toggleNotif('sms', 'Rappels SMS')}
              />
            </div>

            <div className="switch-row">
              <div>
                <div className="switch-row__title">Rappels par e-mail</div>
                <div className="switch-row__text">Confirmation et rappel par courriel.</div>
              </div>
              <button
                className={'switch' + (notifs.mail ? ' switch--on' : '')}
                aria-pressed={notifs.mail}
                aria-label="Rappels par e-mail"
                onClick={() => toggleNotif('mail', 'Rappels par e-mail')}
              />
            </div>

            <div className="switch-row">
              <div>
                <div className="switch-row__title">Alertes impayés</div>
                <div className="switch-row__text">M'avertir lorsqu'une facture dépasse son échéance.</div>
              </div>
              <button
                className={'switch' + (notifs.impayes ? ' switch--on' : '')}
                aria-pressed={notifs.impayes}
                aria-label="Alertes impayés"
                onClick={() => toggleNotif('impayes', 'Alertes impayés')}
              />
            </div>

            <div className="switch-row">
              <div>
                <div className="switch-row__title">Sauvegarde automatique</div>
                <div className="switch-row__text">Sauvegarde quotidienne des données du cabinet.</div>
              </div>
              <button
                className={'switch' + (notifs.backup ? ' switch--on' : '')}
                aria-pressed={notifs.backup}
                aria-label="Sauvegarde automatique"
                onClick={() => toggleNotif('backup', 'Sauvegarde automatique')}
              />
            </div>

            <label className="field settings__delay">
              <span className="label">Délai de rappel</span>
              <select
                className="input"
                value={delai}
                onChange={(e) => {
                  setDelai(e.target.value)
                  app.notify('Délai de rappel', `Rappels envoyés ${e.target.value}.`)
                }}
              >
                <option value="24 h avant">24 h avant</option>
                <option value="48 h avant">48 h avant</option>
                <option value="1 semaine avant">1 semaine avant</option>
              </select>
            </label>
          </section>

          {/* 4 — Sauvegarde & données */}
          <section className="card card--pad" id="s-data">
            <header className="card__head">
              <div>
                <p className="eyebrow eyebrow--blue">Sauvegarde & données</p>
                <h3 className="h3">Sécurité des données</h3>
              </div>
            </header>

            <div className="settings__data-grid">
              <div>
                <h4 className="settings__sub">Sauvegarde</h4>
                <div className="kv">
                  <span className="kv__k">Dernière sauvegarde</span>
                  <span className="kv__v">Hier à 23:00</span>
                </div>
                <div className="kv">
                  <span className="kv__k">Taille</span>
                  <span className="kv__v">48,2 Mo</span>
                </div>
                <div className="kv">
                  <span className="kv__k">Emplacement</span>
                  <span className="kv__v">Cloud sécurisé · Tunis</span>
                </div>
                <div className="kv">
                  <span className="kv__k">Dossiers</span>
                  <span className="kv__v">
                    {app.patients.length} patients · {app.invoices.length} factures
                  </span>
                </div>
                <button className="btn btn--primary mt-16" onClick={backupNow}>
                  <Icon path={ICONS.save} size={16} />
                  Sauvegarder maintenant
                </button>
              </div>

              <div className="settings__danger">
                <h4 className="settings__sub">Zone sensible</h4>
                <p className="muted">
                  La réinitialisation efface l'ensemble des patients, rendez-vous, consultations et factures.
                  Cette action est irréversible.
                </p>
                <button className="btn btn--danger mt-16" onClick={() => setResetOpen(true)}>
                  Réinitialiser les données
                </button>
              </div>
            </div>
          </section>

          {/* 5 — Journal d'activité */}
          <section className="card card--pad" id="s-logs">
            <header className="card__head">
              <div>
                <p className="eyebrow eyebrow--blue">Activité</p>
                <h3 className="h3">Journal d'activité</h3>
              </div>
              <span className="tag tag--neutral">{app.logs.length} entrées</span>
            </header>

            {app.logs.length === 0 ? (
              <div className="empty">
                <span className="empty__icon">
                  <Icon path={ICONS.activity} size={26} />
                </span>
                <span className="empty__title">Aucune activité récente</span>
                <span className="empty__text">Les actions effectuées dans le cabinet apparaîtront ici.</span>
              </div>
            ) : (
              <div className="settings__logs">
                {app.logs.map((l) => (
                  <div key={l.id} className="settings__log">
                    <span className="settings__log-icon">
                      <Icon path={ICONS.clock} size={16} />
                    </span>
                    <div className="settings__log-body">
                      <div className="settings__log-action">{l.action}</div>
                      <div className="settings__log-meta">
                        {l.who} · {l.date}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Modale — ajout d'utilisateur */}
      {addOpen && (
        <div className="modal" role="dialog" aria-modal="true" onClick={() => setAddOpen(false)}>
          <div className="modal__panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal__head">
              <div className="modal__title">Ajouter un utilisateur</div>
              <button className="icon-btn" aria-label="Fermer" onClick={() => setAddOpen(false)}>
                <Icon path={ICONS.close} />
              </button>
            </div>

            {uError && (
              <div className="alert alert--error mb-16" role="alert">
                <Icon path={ICONS.alert} size={18} />
                {uError}
              </div>
            )}

            <div className="modal__grid">
              <label className="field span-2">
                <span className="label">Nom complet</span>
                <input className="input" value={uName} onChange={(e) => setUName(e.target.value)} placeholder="Nom et prénom" />
              </label>

              <label className="field span-2">
                <span className="label">Adresse e-mail</span>
                <input className="input" type="email" value={uEmail} onChange={(e) => setUEmail(e.target.value)} placeholder="prenom.nom@cabinet.tn" />
              </label>

              <label className="field span-2">
                <span className="label">Mot de passe du compte</span>
                <input
                  className="input"
                  type="text"
                  value={uPassword}
                  onChange={(e) => setUPassword(e.target.value)}
                  placeholder="Le membre s'en servira pour se connecter"
                />
              </label>

              <label className="field span-2">
                <span className="label">Rôle</span>
                <select className="input" value={uRole} onChange={(e) => setURole(e.target.value as StaffUser['role'])}>
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="modal__foot">
              <button className="btn btn--ghost" onClick={() => setAddOpen(false)}>
                Annuler
              </button>
              <button className="btn btn--primary" onClick={addUser}>
                Ajouter
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modale — suppression d'utilisateur */}
      {toDelete && (
        <ConfirmModal
          title="Retirer cet utilisateur ?"
          text={`L'accès de ${toDelete.name} au cabinet sera révoqué. Vous pourrez l'ajouter à nouveau à tout moment.`}
          confirmLabel="Retirer l'utilisateur"
          onCancel={() => setToDelete(null)}
          onConfirm={() => {
            app.removeStaff(toDelete.id)
            setToDelete(null)
          }}
        />
      )}

      {/* Modale — réinitialisation */}
      {resetOpen && (
        <ConfirmModal
          title="Réinitialiser les données ?"
          text="Toutes les données du cabinet (patients, rendez-vous, consultations, factures) seront définitivement effacées. Cette action est irréversible."
          confirmLabel="Réinitialiser"
          onCancel={() => setResetOpen(false)}
          onConfirm={() => {
            app.resetAll()
            setResetOpen(false)
          }}
        />
      )}
    </div>
  )
}
