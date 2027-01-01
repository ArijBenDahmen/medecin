import { useNavigate } from 'react-router-dom'
import { useApp, fmt } from '../store/AppStore'
import type { ApptStatus } from '../store/AppStore'
import { ArtAide, ArtMedecin, ArtSecretaire } from '../components/ClinicArt'
import './DashboardPage.css'

/* ------------------------------------------------------------------ */
/* Utilitaires                                                         */
/* ------------------------------------------------------------------ */

const pad = (n: number) => String(n).padStart(2, '0')

function isoOf(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const STATUS_LABEL: Record<ApptStatus, string> = {
  done: 'Terminé',
  waiting: 'En salle',
  confirmed: 'Confirmé',
  cancelled: 'Annulé'
}

/* Hauteurs de la forme d'onde de la note vocale. */
const WAVE = [8, 14, 22, 11, 18, 26, 13, 7, 19, 24, 12, 6, 16, 21, 9, 14, 23, 10, 15, 8]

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
  alert: 'M12 4.5 3 19h18L12 4.5ZM12 10v4M12 16.6v.1',
  mic: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5 11a7 7 0 0 0 14 0M12 18v3'
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function DashboardPage() {
  const app = useApp()
  const navigate = useNavigate()

  const now = new Date()
  const today = isoOf(now)

  /* Le contenu suit le rôle connecté : la secrétaire ne voit jamais de
     donnée médicale, le médecin et l'aide-médecin voient tout. */
  const role = app.session?.role ?? 'Médecin'
  const isAide = role === 'Aide-médecin'
  const isSecretary = role === 'Secrétaire'

  const fullName = app.session?.name ?? app.staff[0]?.name ?? 'Docteur'
  const firstName = fullName.replace(/^(dr|dre|prof)\.?\s+/i, '').split(/\s+/)[0] || fullName

  const nameOf = (id: string) => app.patientName(id)

  const todayAppts = app.appointments
    .filter((a) => a.date === today)
    .sort((a, b) => a.time.localeCompare(b.time))

  const waitingAppts = todayAppts.filter((a) => a.status === 'waiting')
  const expectedAppts = todayAppts.filter((a) => a.status === 'confirmed')
  const current = waitingAppts[0] ?? expectedAppts[0]
  const currentPatient = current ? app.patientById(current.patientId) : undefined

  const lastConsult = currentPatient
    ? app.consultations
        .filter((c) => c.patientId === currentPatient.id)
        .sort((a, b) => b.date.localeCompare(a.date))[0]
    : undefined

  const hasAllergy = Boolean(
    currentPatient && currentPatient.allergies && currentPatient.allergies !== 'Aucune'
  )

  const paymentsToday = app.invoices.filter((i) => i.date === today && i.paid > 0)
  const recettes = paymentsToday.reduce((sum, i) => sum + i.paid, 0)

  const openInvoices = app.invoices
    .map((i) => ({ id: i.id, patientId: i.patientId, rest: app.invoiceTotal(i) - i.paid }))
    .filter((i) => i.rest > 0.0001)

  const minutesSince = (time: string) => {
    const [h, m] = time.split(':').map(Number)
    const t = new Date()
    t.setHours(h || 0, m || 0, 0, 0)
    return Math.max(0, Math.round((Date.now() - t.getTime()) / 60000))
  }

  return (
    <div className="container dash">
      {isAide ? (
        /* ---------------- Aide-médecin — remplacement ---------------- */
        <>
          <div className="dashart">
            <ArtAide />
          </div>

          <section className="replace">
            <div>
              <p className="replace__eyebrow">Mode remplacement</p>
              <h2 className="replace__title">Vous remplacez le médecin aujourd'hui</h2>
            </div>
            <button
              className="replace__btn"
              onClick={() =>
                navigate(current ? `/patients/${current.patientId}` : '/rendez-vous')
              }
            >
              Voir le prochain patient →
            </button>
          </section>

          <div className="dash-2col dash-2col--aide">
            <section className="notes">
              <h3 className="notes__title">Consignes du médecin</h3>
              {todayAppts.length > 0 ? (
                todayAppts.slice(0, 3).map((a) => {
                  const p = app.patientById(a.patientId)
                  const c = p
                    ? app.consultations
                        .filter((x) => x.patientId === p.id)
                        .sort((x, y) => y.date.localeCompare(x.date))[0]
                    : undefined
                  const note =
                    c && c.notes.trim()
                      ? c.notes.trim()
                      : p && p.allergies && p.allergies !== 'Aucune'
                        ? `Allergie : ${p.allergies}.`
                        : 'Aucune consigne particulière.'
                  return (
                    <div key={a.id} className="notes__row">
                      <span className="notes__name">{p ? `${p.first} ${p.last}` : 'Patient inconnu'}</span>
                      <span className="notes__text">{note}</span>
                    </div>
                  )
                })
              ) : (
                <p className="notes__empty">Aucune consigne pour aujourd'hui.</p>
              )}
            </section>

            <section className="towatch">
              <h3 className="towatch__title">Patients à voir</h3>
              {todayAppts.length > 0 ? (
                <ul className="towatch__list">
                  {todayAppts.map((a) => (
                    <li key={a.id}>
                      <button
                        className="towatch__row"
                        onClick={() => navigate(`/patients/${a.patientId}`)}
                      >
                        <span className="towatch__time">{a.time}</span>
                        <span className="towatch__who">
                          <span className="towatch__name">{nameOf(a.patientId)}</span>
                          <span className="towatch__sub">
                            {STATUS_LABEL[a.status]} · {a.motif}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="towatch__empty">Aucun patient à voir aujourd'hui.</p>
              )}
            </section>
          </div>
        </>
      ) : isSecretary ? (
        /* ---------------- Secrétaire — accueil ---------------- */
        <>
          <div className="dashart">
            <ArtSecretaire />
          </div>

          <h1 className="sec__hello">
            Bonjour {firstName}, <em>qui arrive ?</em>
          </h1>

          <div className="quick">
            <button className="quick__card quick__card--coral" onClick={() => navigate('/rendez-vous')}>
              <span className="quick__title">+ Rendez-vous</span>
              <span className="quick__sub">Réserver un créneau</span>
            </button>
            <button className="quick__card quick__card--amber" onClick={() => navigate('/patients')}>
              <span className="quick__title">+ Patient</span>
              <span className="quick__sub">Créer une fiche</span>
            </button>
            <button className="quick__card quick__card--dark" onClick={() => navigate('/patients')}>
              <span className="quick__title">Rechercher</span>
              <span className="quick__sub">Nom ou téléphone</span>
            </button>
          </div>

          <div className="cols">
            <section className="col col--grey">
              <h3 className="col__title">Attendu</h3>
              {expectedAppts.length > 0 ? (
                expectedAppts.map((a) => (
                  <div key={a.id} className="col__card">
                    <span className="col__name">{nameOf(a.patientId)}</span>
                    <span className="col__meta">{a.time}</span>
                    <button className="col__btn" onClick={() => app.setApptStatus(a.id, 'waiting')}>
                      Marquer arrivé
                    </button>
                  </div>
                ))
              ) : (
                <p className="col__empty">Personne en attente d'arrivée.</p>
              )}
            </section>

            <section className="col col--amber">
              <h3 className="col__title">Salle d'attente</h3>
              {waitingAppts.length > 0 ? (
                waitingAppts.map((a) => (
                  <div key={a.id} className="col__card">
                    <span className="col__name">{nameOf(a.patientId)}</span>
                    <span className="col__meta">Depuis {minutesSince(a.time)} min</span>
                    <button className="col__btn" onClick={() => app.setApptStatus(a.id, 'done')}>
                      Faire entrer
                    </button>
                  </div>
                ))
              ) : (
                <p className="col__empty">Personne dans la salle d'attente.</p>
              )}
            </section>

            <section className="col col--coral">
              <h3 className="col__title">À encaisser</h3>
              {openInvoices.length > 0 ? (
                openInvoices.map((i) => (
                  <div key={i.id} className="col__card">
                    <span className="col__name">{nameOf(i.patientId)}</span>
                    <span className="col__meta">{fmt(i.rest)} TND</span>
                    <button className="col__btn" onClick={() => navigate(`/patients/${i.patientId}`)}>
                      Encaisser
                    </button>
                  </div>
                ))
              ) : (
                <p className="col__empty">Aucun paiement en attente.</p>
              )}
            </section>
          </div>
        </>
      ) : (
        /* ---------------- Médecin — le praticien ---------------- */
        <>
          <div className="dashart">
            <ArtMedecin />
          </div>

          <div className="dash-2col">
            <section className="meet">
              {current && currentPatient ? (
                <>
                  <p className="meet__eyebrow">
                    {current.status === 'waiting' ? 'Patient en cours' : 'Prochain patient'} · {current.time}
                  </p>
                  <h1 className="meet__name">
                    {currentPatient.first} {currentPatient.last}
                  </h1>

                  <div className="meet__tags">
                    {hasAllergy ? (
                      <span className="meet__allergy">
                        <Icon path={P.alert} size={16} /> Allergie : {currentPatient.allergies}
                      </span>
                    ) : (
                      <span className="meet__allergy meet__allergy--none">Aucune allergie connue</span>
                    )}
                    <span className="meet__age">
                      {currentPatient.age} ans
                      {currentPatient.mutuelle && currentPatient.mutuelle !== 'Aucune'
                        ? ` · ${currentPatient.mutuelle}`
                        : ''}
                    </span>
                  </div>

                  {lastConsult && (
                    <div className="meet__voice">
                      <span className="meet__voice-cap">
                        Dernière visite :{' '}
                        {lastConsult.notes.trim() ? 'votre note de consultation' : lastConsult.motif}
                      </span>
                      <div className="meet__voice-row">
                        <svg className="meet__play" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M8 5v14l11-7z" fill="currentColor" />
                        </svg>
                        <span className="meet__wave">
                          {WAVE.map((h, i) => (
                            <span key={i} style={{ height: h }} />
                          ))}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="meet__actions">
                    <button
                      className="btn meet__btn-light"
                      onClick={() => navigate(`/patients/${currentPatient.id}`)}
                    >
                      Ouvrir le dossier
                    </button>
                    <button
                      className="btn meet__btn-dark"
                      onClick={() => navigate(`/patients/${currentPatient.id}`)}
                    >
                      <Icon path={P.mic} size={17} /> Dicter une note
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="meet__eyebrow">Aucun patient en cours</p>
                  <h1 className="meet__name">Journée libre</h1>
                  <p className="meet__sub">Les patients attendus aujourd'hui apparaîtront ici.</p>
                  <div className="meet__actions">
                    <button className="btn meet__btn-light" onClick={() => navigate('/rendez-vous')}>
                      Voir l'agenda
                    </button>
                  </div>
                </>
              )}
            </section>

            <aside className="day">
              <h2 className="day__title">Ma journée</h2>
              {todayAppts.length > 0 ? (
                <ul className="day__list">
                  {todayAppts.map((a) => (
                    <li key={a.id} className="day__row">
                      <span className={'day__time day__time--' + a.status}>{a.time}</span>
                      <span className="day__who">
                        <span className="day__name">{nameOf(a.patientId)}</span>
                        <span className="day__status">{STATUS_LABEL[a.status]}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="day__empty">Aucun rendez-vous aujourd'hui.</p>
              )}

              <div className="day__total">
                <span className="day__amount">{fmt(recettes)}</span>
                <span className="day__unit">TND</span>
              </div>
              <p className="day__cap">encaissés aujourd'hui</p>
            </aside>
          </div>
        </>
      )}
    </div>
  )
}
