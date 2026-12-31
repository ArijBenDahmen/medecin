import { useNavigate } from 'react-router-dom'
import { useApp, fmt } from '../store/AppStore'
import type { ApptStatus } from '../store/AppStore'
import './DashboardPage.css'

/* ------------------------------------------------------------------ */
/* Utilitaires de date                                                 */
/* ------------------------------------------------------------------ */

const MONTHS_LONG = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
const DAYS_LONG = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']

const pad = (n: number) => String(n).padStart(2, '0')

function isoOf(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/* « Vendredi 1er janvier 2027 » */
function fmtFull(d: Date) {
  const day = d.getDate() === 1 ? '1er' : String(d.getDate())
  return `${cap(DAYS_LONG[d.getDay()])} ${day} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`
}

/* « 12 nov. » */
function fmtShort(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '—'
  const [, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS_SHORT[m - 1]}`
}

const STATUS_META: Record<ApptStatus, { label: string; tone: 'done' | 'now' | 'ok' }> = {
  done: { label: 'Terminé', tone: 'done' },
  waiting: { label: 'En cours', tone: 'now' },
  confirmed: { label: 'Confirmé', tone: 'ok' },
  cancelled: { label: 'Annulé', tone: 'done' }
}

/* ------------------------------------------------------------------ */
/* Icônes                                                              */
/* ------------------------------------------------------------------ */

function Icon({ path, size = 18 }: { path: string; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  )
}

const P = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16.5 16.5 21 21',
  alert: 'M12 4.5 3 19h18L12 4.5ZM12 10v4M12 16.6v.1',
  doc: 'M7 3h7l4 4v14H7zM14 3v4h4',
  check: 'M20 6 9 17l-5-5',
  clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 8v4.5l3 1.8'
}

type Stat = { value: string; unit?: string; label: string; note: string; alert?: boolean }

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function DashboardPage() {
  const app = useApp()
  const navigate = useNavigate()

  const now = new Date()
  const today = isoOf(now)
  const doctorName = app.session?.name ?? app.staff[0]?.name ?? 'Docteur'

  /* Les rôles non médicaux (secrétariat) n'ouvrent pas la consultation : ils
     sont renvoyés vers le dossier patient. */
  const role = app.session?.role
  const canConsult = !role || role === 'Médecin' || role === 'Assistant'
  const openFor = (patientId: string, apptId: string) => {
    if (canConsult) navigate(`/consultations?patient=${patientId}&appt=${apptId}`)
    else navigate(`/patients/${patientId}`)
  }

  const todayAppts = app.appointments
    .filter((a) => a.date === today)
    .sort((a, b) => a.time.localeCompare(b.time))

  const doneCount = todayAppts.filter((a) => a.status === 'done').length
  const waitingAppts = todayAppts.filter((a) => a.status === 'waiting')
  const confirmedCount = todayAppts.filter((a) => a.status === 'confirmed').length

  const paymentsToday = app.invoices.filter((i) => i.date === today && i.paid > 0)
  const recettes = paymentsToday.reduce((sum, i) => sum + i.paid, 0)

  const unpaid = app.invoices
    .map((i) => ({ id: i.id, rest: app.invoiceTotal(i) - i.paid }))
    .filter((i) => i.rest > 0.0001)
  const impayes = unpaid.reduce((sum, i) => sum + i.rest, 0)

  const current = waitingAppts[0] ?? todayAppts.find((a) => a.status === 'confirmed')
  const currentPatient = current ? app.patientById(current.patientId) : undefined
  const lastConsult = currentPatient
    ? app.consultations
        .filter((c) => c.patientId === currentPatient.id)
        .sort((a, b) => b.date.localeCompare(a.date))[0]
    : undefined

  const stats: Stat[] = [
    {
      value: String(todayAppts.length),
      label: "Rendez-vous aujourd'hui",
      note: `${doneCount} terminés · ${waitingAppts.length} en attente`
    },
    {
      value: fmt(recettes),
      unit: 'TND',
      label: 'Recettes du jour',
      note: `${paymentsToday.length} encaissement${paymentsToday.length > 1 ? 's' : ''}`
    },
    {
      value: String(waitingAppts.length),
      label: "En salle d'attente",
      note: current ? `Prochain : ${current.time}` : 'Aucun patient'
    },
    {
      value: fmt(impayes),
      unit: 'TND',
      label: 'Impayés',
      note: `${unpaid.length} facture${unpaid.length > 1 ? 's' : ''}`,
      alert: impayes > 0
    }
  ]

  const vitals = [
    { label: 'Tension', value: lastConsult?.vitals.tension || '—' },
    { label: 'Poids', value: lastConsult?.vitals.poids || '—' },
    { label: 'Température', value: lastConsult?.vitals.temp || '—' },
    { label: 'Dernière visite', value: currentPatient ? fmtShort(currentPatient.lastVisit) : '—' }
  ]

  const todos = [
    confirmedCount ? `${confirmedCount} rendez-vous à confirmer aujourd'hui` : '',
    unpaid.length ? `${unpaid.length} facture${unpaid.length > 1 ? 's' : ''} impayée${unpaid.length > 1 ? 's' : ''} à relancer` : '',
    waitingAppts.length ? `${waitingAppts.length} patient${waitingAppts.length > 1 ? 's' : ''} en salle d'attente` : ''
  ].filter(Boolean)

  const recentDocs = [...app.documents].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3)

  const subtitle = todayAppts.length
    ? `${todayAppts.length} rendez-vous aujourd'hui et ${waitingAppts.length} patient${waitingAppts.length > 1 ? 's' : ''} en salle d'attente.`
    : "Aucun rendez-vous prévu aujourd'hui."

  const tlCols = Math.max(todayAppts.length, 1)
  const tlGrid = {
    gridTemplateColumns: `repeat(${tlCols}, minmax(130px, 1fr))`,
    minWidth: `${Math.max(640, tlCols * 130)}px`
  }

  return (
    <div className="container">
      {/* En-tête */}
      <header className="dash__head">
        <div className="dash__intro">
          <p className="eyebrow eyebrow--blue">{fmtFull(now)}</p>
          <h1 className="display">
            Bonjour,
            <br />
            {doctorName}.
          </h1>
          <p className="muted dash__sub">{subtitle}</p>
        </div>

        <div className="dash__actions">
          <label className="search">
            <Icon path={P.search} />
            <input
              type="search"
              placeholder="Rechercher un patient…"
              onKeyDown={(e) => {
                if (e.key === 'Enter') navigate('/patients')
              }}
            />
          </label>
          <button className="btn btn--ghost" onClick={() => navigate('/patients')}>
            Nouveau patient
          </button>
          <button className="btn btn--primary" onClick={() => navigate('/rendez-vous')}>
            Nouveau rendez-vous
          </button>
        </div>
      </header>

      {/* Bandeau de chiffres */}
      <section className="stats">
        {stats.map((s) => (
          <div key={s.label} className="stat">
            <span className={'stat__value' + (s.alert ? ' stat__value--alert' : '')}>
              {s.value}
              {s.unit && <small>{s.unit}</small>}
            </span>
            <span className="stat__label">{s.label}</span>
            <span className="stat__note">{s.note}</span>
          </div>
        ))}
      </section>

      {/* Grille principale */}
      <div className="dash__grid">
        {/* Patient en cours */}
        <section className="card hero">
          {current && currentPatient ? (
            <>
              <div className="hero__head">
                <div className="hero__avatar">
                  {currentPatient.initials}
                  <span className="hero__pulse" />
                </div>
                <div className="hero__id">
                  <p className="eyebrow eyebrow--blue">
                    {current.status === 'waiting' ? 'Patient en cours' : 'Prochain patient'}
                  </p>
                  <h2 className="hero__name">
                    {currentPatient.first} {currentPatient.last}
                  </h2>
                  <p className="muted hero__meta">
                    {currentPatient.age} ans · {current.motif} · RDV à {current.time}
                  </p>
                </div>
                <span className="hero__timer">
                  <Icon path={P.clock} size={16} />
                  {current.time}
                </span>
              </div>

              <div className="hero__tags">
                {currentPatient.allergies && currentPatient.allergies !== 'Aucune' ? (
                  <span className="tag tag--coral">
                    <Icon path={P.alert} size={14} />
                    Allergie : {currentPatient.allergies}
                  </span>
                ) : (
                  <span className="tag tag--lime">Aucune allergie connue</span>
                )}
                {currentPatient.mutuelle && currentPatient.mutuelle !== 'Aucune' && (
                  <span className="tag tag--neutral">{currentPatient.mutuelle}</span>
                )}
                <span className="tag tag--blue">{current.praticien || 'Praticien non défini'}</span>
              </div>

              <div className="hero__vitals">
                {vitals.map((v) => (
                  <div key={v.label} className="vital">
                    <span className="vital__label">{v.label}</span>
                    <span className="vital__value">{v.value}</span>
                  </div>
                ))}
              </div>

              <div className="hero__actions">
                {canConsult && (
                  <button
                    className="btn btn--primary"
                    onClick={() => navigate(`/consultations?patient=${currentPatient.id}&appt=${current.id}`)}
                  >
                    Ouvrir la consultation
                  </button>
                )}
                <button
                  className={'btn ' + (canConsult ? 'btn--ghost' : 'btn--primary')}
                  onClick={() => navigate(`/patients/${currentPatient.id}`)}
                >
                  Dossier
                </button>
                <button className="btn btn--ghost" onClick={() => navigate('/facturation')}>
                  Encaisser
                </button>
              </div>
            </>
          ) : (
            <div className="empty">
              <span className="empty__icon">
                <Icon path={P.clock} size={26} />
              </span>
              <span className="empty__title">Aucun patient en cours</span>
              <span className="empty__text">
                Les patients attendus aujourd'hui apparaîtront ici.
              </span>
              <button className="btn btn--primary" onClick={() => navigate('/rendez-vous')}>
                Prendre un rendez-vous
              </button>
            </div>
          )}
        </section>

        {/* Salle d'attente */}
        <section className="card wait">
          <header className="card__head">
            <div>
              <p className="eyebrow">Salle d'attente</p>
              <h3 className="h3">
                {waitingAppts.length} patient{waitingAppts.length > 1 ? 's' : ''}
              </h3>
            </div>
            {waitingAppts.length > 0 && <span className="tag tag--blue">En attente</span>}
          </header>

          {waitingAppts.length > 0 ? (
            <ul className="wait__list">
              {waitingAppts.map((a) => {
                const p = app.patientById(a.patientId)
                return (
                  <li key={a.id}>
                    <button
                      className="wait__item"
                      onClick={() => openFor(a.patientId, a.id)}
                    >
                      <span className="avatar avatar--blue">{p?.initials ?? '??'}</span>
                      <div className="wait__who">
                        <span className="wait__name">{p ? `${p.first} ${p.last}` : 'Patient inconnu'}</span>
                        <span className="muted wait__note">
                          {a.motif} · RDV {a.time}
                        </span>
                      </div>
                      <span className="tag tag--blue">Ouvrir</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="empty">
              <span className="empty__title">Personne en salle d'attente</span>
              <span className="empty__text">Les patients arrivés s'afficheront ici.</span>
            </div>
          )}
        </section>

        {/* Agenda du jour */}
        <section className="card timeline">
          <header className="card__head">
            <div>
              <p className="eyebrow">Agenda</p>
              <h3 className="h3">Déroulé de la journée</h3>
            </div>
            {todayAppts.length > 0 && (
              <span className="muted tl__range">
                {todayAppts[0].time} → {todayAppts[todayAppts.length - 1].time}
              </span>
            )}
          </header>

          {todayAppts.length > 0 ? (
            <div className="tl">
              <div className="tl__scale" style={tlGrid}>
                {todayAppts.map((a) => (
                  <span key={a.id} className="tl__time">
                    {a.time}
                  </span>
                ))}
              </div>

              <div className="tl__line" style={tlGrid}>
                {todayAppts.map((a) => (
                  <span key={a.id} className={'tl__dot tl__dot--' + STATUS_META[a.status].tone} />
                ))}
              </div>

              <div className="tl__cards" style={tlGrid}>
                {todayAppts.map((a) => {
                  const meta = STATUS_META[a.status]
                  const p = app.patientById(a.patientId)
                  return (
                    <button
                      key={a.id}
                      className={'tl__card tl__card--' + meta.tone}
                      onClick={() => openFor(a.patientId, a.id)}
                      title={canConsult ? 'Ouvrir la consultation' : 'Ouvrir le dossier patient'}
                    >
                      <div className="tl__who">
                        <span className="tl__avatar">{p?.initials ?? '??'}</span>
                        <span className={'tl__status tl__status--' + meta.tone}>{meta.label}</span>
                      </div>
                      <span className="tl__name">{p ? `${p.first} ${p.last}` : 'Patient inconnu'}</span>
                      <span className="tl__type">{a.motif}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : (
            <div className="empty">
              <span className="empty__icon">
                <Icon path={P.clock} size={26} />
              </span>
              <span className="empty__title">Aucun rendez-vous aujourd'hui</span>
              <span className="empty__text">
                Le déroulé de la journée s'affichera ici dès le premier rendez-vous.
              </span>
              <button className="btn btn--soft btn--sm" onClick={() => navigate('/rendez-vous')}>
                Nouveau rendez-vous
              </button>
            </div>
          )}
        </section>

        {/* Paiements du jour */}
        <section className="card pay">
          <header className="card__head">
            <div>
              <p className="eyebrow">Paiements du jour</p>
              <h3 className="h3">{fmt(recettes)} TND</h3>
            </div>
            {paymentsToday.length > 0 && (
              <span className="tag tag--lime">
                {paymentsToday.length} encaissement{paymentsToday.length > 1 ? 's' : ''}
              </span>
            )}
          </header>

          {paymentsToday.length > 0 ? (
            <ul className="pay__list">
              {paymentsToday.map((i) => {
                const p = app.patientById(i.patientId)
                return (
                  <li key={i.id} className="pay__row">
                    <span className="avatar avatar--sm avatar--lime">{p?.initials ?? '??'}</span>
                    <div className="pay__who">
                      <span className="pay__name">{p ? `${p.first} ${p.last}` : 'Patient inconnu'}</span>
                      <span className="muted pay__mode">{i.method ?? i.number}</span>
                    </div>
                    <span className="pay__amount">{fmt(i.paid)} TND</span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="empty">
              <span className="empty__title">Aucun encaissement aujourd'hui</span>
              <span className="empty__text">Les paiements du jour apparaîtront ici.</span>
            </div>
          )}

          <div className="pay__foot">
            <span className={'tag ' + (impayes > 0 ? 'tag--coral' : 'tag--neutral')}>
              {fmt(impayes)} TND impayés
            </span>
            <button className="btn btn--soft btn--sm" onClick={() => navigate('/facturation')}>
              Voir la facturation
            </button>
          </div>
        </section>

        {/* À faire */}
        <section className="card todo">
          <header className="card__head">
            <div>
              <p className="eyebrow">À faire</p>
              <h3 className="h3">Rappels du jour</h3>
            </div>
          </header>

          {todos.length > 0 ? (
            <ul className="todo__list">
              {todos.map((text) => (
                <li key={text} className="todo__item">
                  <span className="todo__box">
                    <Icon path={P.check} size={13} />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty">
              <span className="empty__title">Rien à signaler</span>
              <span className="empty__text">Vous êtes à jour. Les tâches du jour apparaîtront ici.</span>
            </div>
          )}
        </section>

        {/* Documents */}
        <section className="card docs">
          <header className="card__head">
            <div>
              <p className="eyebrow">Documents</p>
              <h3 className="h3">Récents</h3>
            </div>
          </header>

          {recentDocs.length > 0 ? (
            <ul className="pay__list">
              {recentDocs.map((d) => {
                const p = app.patientById(d.patientId)
                return (
                  <li key={d.id} className="pay__row">
                    <span className="avatar avatar--sm avatar--blue">
                      <Icon path={P.doc} size={15} />
                    </span>
                    <div className="pay__who">
                      <span className="pay__name">{d.name}</span>
                      <span className="muted pay__mode">
                        {p ? `${p.first} ${p.last}` : 'Patient inconnu'} · {fmtShort(d.date)}
                      </span>
                    </div>
                    <span className="muted pay__mode">{d.size}</span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="empty">
              <span className="empty__icon">
                <Icon path={P.doc} size={26} />
              </span>
              <span className="empty__title">Aucun document</span>
              <span className="empty__text">
                Les radiographies et comptes rendus importés apparaîtront ici.
              </span>
              <button className="btn btn--soft btn--sm" onClick={() => navigate('/documents')}>
                Importer un document
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
