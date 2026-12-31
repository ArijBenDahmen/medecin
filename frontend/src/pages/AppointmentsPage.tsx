import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../store/AppStore'
import type { ApptStatus } from '../store/AppStore'
import { ICONS, Icon } from '../components/Icon'
import DateField from '../components/DateField'
import TimeField from '../components/TimeField'
import './AppointmentsPage.css'

/* ------------------------------------------------------------------ */
/* Constantes                                                          */
/* ------------------------------------------------------------------ */

const TODAY = '2027-01-01'
const DUREES = ['15', '30', '45', '60']

const MOTIFS = [
  'Contrôle',
  'Première consultation',
  'Détartrage',
  "Résultats d'analyses",
  'Suivi orthodontie',
  'Traitement de carie',
  'Urgence'
]

const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
const MONTHS_LONG = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const DAYS_LONG = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const DAYS_SHORT = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']

const STATUS: Record<ApptStatus, { label: string; cls: string }> = {
  confirmed: { label: 'Confirmé', cls: 'tag--lime' },
  waiting: { label: 'En attente', cls: 'tag--blue' },
  done: { label: 'Terminé', cls: 'tag--neutral' },
  cancelled: { label: 'Annulé', cls: 'tag--coral' }
}

const STATUS_LIST: ApptStatus[] = ['confirmed', 'waiting', 'done', 'cancelled']

type Draft = {
  date: string
  time: string
  motif: string
  duree: string
  praticien: string
  status: ApptStatus
}

/* ------------------------------------------------------------------ */
/* Utilitaires de date                                                 */
/* ------------------------------------------------------------------ */

const pad = (n: number) => String(n).padStart(2, '0')

function toDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function toIso(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function addDays(iso: string, n: number) {
  const d = toDate(iso)
  d.setDate(d.getDate() + n)
  return toIso(d)
}

function startOfWeek(iso: string) {
  const d = toDate(iso)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return toIso(d)
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/* « Vendredi 1er janvier 2027 » */
function fmtFull(iso: string) {
  if (!iso) return ''
  const d = toDate(iso)
  const day = d.getDate() === 1 ? '1er' : String(d.getDate())
  return `${cap(DAYS_LONG[d.getDay()])} ${day} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`
}

/* « 28 déc. » */
function fmtShort(iso: string) {
  const d = toDate(iso)
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function AppointmentsPage() {
  const app = useApp()
  const navigate = useNavigate()

  /* Le secrétariat ne crée pas de consultation : uniquement le dossier patient. */
  const role = app.session?.role
  const canConsult = !role || role === 'Médecin' || role === 'Assistant'

  const [view, setView] = useState<'day' | 'week'>('day')
  const [cursor, setCursor] = useState(TODAY)

  const doctorNames = app.staff.filter((u) => u.role === 'Médecin').map((u) => u.name)

  const [patientId, setPatientId] = useState('')
  const [motif, setMotif] = useState(MOTIFS[0])
  const [date, setDate] = useState(TODAY)
  const [time, setTime] = useState('09:00')
  const [duree, setDuree] = useState('30')
  const [praticien, setPraticien] = useState(doctorNames[0] ?? '')
  const [error, setError] = useState('')

  /* --- Détail d'un rendez-vous --- */
  const [selected, setSelected] = useState<string | null>(null)
  const [detailTab, setDetailTab] = useState<'details' | 'reporter' | 'historique'>('details')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [detailError, setDetailError] = useState('')

  const selectedAppt = selected ? app.appointments.find((a) => a.id === selected) ?? null : null

  const historyAppts = selectedAppt
    ? app.appointments
        .filter((a) => a.patientId === selectedAppt.patientId && a.id !== selectedAppt.id)
        .sort((x, y) => (y.date + y.time).localeCompare(x.date + x.time))
    : []

  const historyConsults = selectedAppt
    ? app.consultations
        .filter((c) => c.patientId === selectedAppt.patientId)
        .sort((x, y) => y.date.localeCompare(x.date))
    : []

  const selPatient = selectedAppt ? app.patientById(selectedAppt.patientId) : undefined

  const weekStart = startOfWeek(cursor)
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart]
  )

  const dayAppts = useMemo(
    () => app.appointments.filter((a) => a.date === cursor).sort((a, b) => a.time.localeCompare(b.time)),
    [app.appointments, cursor]
  )

  const countFor = (iso: string) =>
    app.appointments.filter((a) => a.date === iso && a.status !== 'cancelled').length

  const shift = (n: number) => setCursor((c) => addDays(c, view === 'week' ? n * 7 : n))

  const handleBook = () => {
    if (!patientId) {
      setError('Veuillez sélectionner un patient.')
      return
    }
    if (!date) {
      setError('Veuillez choisir un jour.')
      return
    }
    if (!time) {
      setError('Veuillez choisir une heure.')
      return
    }
    const clash = app.appointments.some(
      (a) => a.date === date && a.time === time && a.status !== 'cancelled'
    )
    if (clash) {
      setError(`Le créneau du ${fmtFull(date).toLowerCase()} à ${time} est déjà occupé.`)
      return
    }
    setError('')
    app.addAppointment({
      patientId,
      date,
      time,
      motif,
      duration: Number(duree),
      status: 'confirmed',
      praticien
    })
    setCursor(date)
    setPatientId('')
  }

  /* --- Actions sur un rendez-vous --- */
  const openDetail = (id: string) => {
    const a = app.appointments.find((x) => x.id === id)
    if (!a) return
    setSelected(id)
    setDraft({
      date: a.date,
      time: a.time,
      motif: a.motif,
      duree: String(a.duration),
      praticien: a.praticien,
      status: a.status
    })
    setDetailTab('details')
    setDetailError('')
  }

  const closeDetail = () => {
    setSelected(null)
    setDraft(null)
    setDetailError('')
  }

  const saveReschedule = () => {
    if (!selectedAppt || !draft) return
    if (!draft.date || !draft.time) {
      setDetailError('Veuillez choisir un jour et une heure.')
      return
    }
    const clash = app.appointments.some(
      (a) => a.id !== selectedAppt.id && a.date === draft.date && a.time === draft.time && a.status !== 'cancelled'
    )
    if (clash) {
      setDetailError(`Le créneau du ${fmtFull(draft.date).toLowerCase()} à ${draft.time} est déjà occupé.`)
      return
    }
    setDetailError('')
    app.updateAppointment(selectedAppt.id, {
      date: draft.date,
      time: draft.time,
      motif: draft.motif,
      duration: Number(draft.duree),
      praticien: draft.praticien,
      status: draft.status
    })
    setCursor(draft.date)
    setDetailTab('details')
  }

  const deleteAppt = () => {
    if (!selectedAppt) return
    app.removeAppointment(selectedAppt.id)
    closeDetail()
  }

  return (
    <div className="container">
      <header className="appt__head">
        <div>
          <p className="eyebrow eyebrow--blue">Agenda</p>
          <h1 className="display">Rendez-vous</h1>
          <p className="muted appt__sub">
            Consultez votre planning et fixez librement le jour et l'heure de chaque rendez-vous.
          </p>
        </div>
        <div className="appt__head-actions">
          <button
            className="btn btn--ghost"
            onClick={() => app.notify('Export lancé', 'Le planning sera téléchargé au format PDF.')}
          >
            <Icon path={ICONS.download} size={17} />
            Exporter le planning
          </button>
          <button
            className="btn btn--primary"
            onClick={() =>
              document.getElementById('booking')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
            }
          >
            <Icon path={ICONS.plus} size={17} />
            Nouveau rendez-vous
          </button>
        </div>
      </header>

      <div className="appt__layout">
        {/* --- Agenda --- */}
        <section className="card calendar">
          <div className="calendar__bar">
            <div className="seg">
              <button
                className={'seg__btn' + (view === 'day' ? ' seg__btn--active' : '')}
                onClick={() => setView('day')}
              >
                Jour
              </button>
              <button
                className={'seg__btn' + (view === 'week' ? ' seg__btn--active' : '')}
                onClick={() => setView('week')}
              >
                Semaine
              </button>
            </div>

            <div className="calendar__nav">
              <button className="icon-btn" aria-label="Période précédente" onClick={() => shift(-1)}>
                <Icon path={ICONS.chevronLeft} />
              </button>
              <span className="calendar__date">
                <Icon path={ICONS.calendar} size={16} />
                {view === 'day'
                  ? fmtFull(cursor)
                  : `${fmtShort(weekStart)} — ${fmtShort(addDays(weekStart, 6))}`}
              </span>
              <button className="icon-btn" aria-label="Période suivante" onClick={() => shift(1)}>
                <Icon path={ICONS.chevronRight} />
              </button>
            </div>
          </div>

          <div className="daychips">
            {weekDays.map((iso) => {
              const d = toDate(iso)
              const count = countFor(iso)
              return (
                <button
                  key={iso}
                  className={'daychip' + (iso === cursor ? ' daychip--active' : '')}
                  onClick={() => setCursor(iso)}
                >
                  <span className="daychip__label">
                    {DAYS_SHORT[d.getDay()]} {d.getDate()}
                  </span>
                  <span className="daychip__sub">{MONTHS_SHORT[d.getMonth()]}</span>
                  <span className={'daychip__count' + (count === 0 ? ' daychip__count--empty' : '')}>
                    {count === 0 ? 'libre' : `${count} rdv`}
                  </span>
                </button>
              )
            })}
          </div>

          {view === 'day' ? (
            dayAppts.length === 0 ? (
              <div className="empty">
                <span className="empty__icon">
                  <Icon path={ICONS.calendar} size={26} />
                </span>
                <span className="empty__title">Journée libre</span>
                <span className="empty__text">
                  Aucun rendez-vous le {fmtFull(cursor).toLowerCase()}. Choisissez un jour et une heure
                  dans le panneau de réservation.
                </span>
              </div>
            ) : (
              <div className="apptline">
                {dayAppts.map((a) => {
                  const p = app.patientById(a.patientId)
                  const st = STATUS[a.status]
                  return (
                    <div key={a.id} className="apptline__row">
                      <span className="apptline__time">{a.time}</span>
                      <button
                        className={'apptline__card apptline__card--' + a.status}
                        onClick={() => openDetail(a.id)}
                      >
                        <span className="avatar avatar--sm avatar--blue">{p?.initials ?? '··'}</span>
                        <div className="apptline__info">
                          <span className="apptline__name">
                            {p ? `${p.first} ${p.last}` : 'Patient inconnu'}
                          </span>
                          <span className="apptline__meta">
                            {a.motif} · {a.duration} min · {a.praticien}
                          </span>
                        </div>
                        <span className={'tag ' + st.cls}>{st.label}</span>
                        <span className="apptline__chev">
                          <Icon path={ICONS.chevronRight} size={17} />
                        </span>
                      </button>
                    </div>
                  )
                })}
              </div>
            )
          ) : (
            <div className="week">
              {weekDays.map((iso) => {
                const d = toDate(iso)
                const list = app.appointments
                  .filter((x) => x.date === iso)
                  .sort((a, b) => a.time.localeCompare(b.time))
                const isToday = iso === TODAY
                return (
                  <div key={iso} className={'week__col' + (isToday ? ' week__col--today' : '')}>
                    <header className="week__head">
                      <span className="week__day">{DAYS_SHORT[d.getDay()]}</span>
                      <span className="week__date">
                        {d.getDate()} {MONTHS_SHORT[d.getMonth()]}
                      </span>
                      <span className="week__count">
                        {list.length === 0 ? 'libre' : `${list.length} rdv`}
                      </span>
                    </header>

                    <div className="week__body">
                      {list.map((x) => (
                        <button
                          key={x.id}
                          className={'week__slot' + (isToday ? ' week__slot--today' : '')}
                          onClick={() => openDetail(x.id)}
                        >
                          <span className="week__slot-time">{x.time}</span>
                          <span className="week__slot-name">{app.patientName(x.patientId)}</span>
                        </button>
                      ))}
                      {list.length === 0 && <span className="week__empty">Aucun rendez-vous</span>}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* --- Panneau de réservation --- */}
        <aside className="card booking" id="booking">
          <header className="card__head">
            <div>
              <p className="eyebrow eyebrow--blue">Réservation</p>
              <h3 className="h3">Prendre un rendez-vous</h3>
            </div>
          </header>

          {error && (
            <div className="alert alert--error" role="alert">
              <Icon path={ICONS.alert} size={18} />
              {error}
            </div>
          )}

          <label className="field">
            <span className="label">Patient</span>
            <select
              className="input"
              value={patientId}
              onChange={(e) => {
                setPatientId(e.target.value)
                if (error) setError('')
              }}
            >
              <option value="">— Choisir un patient —</option>
              {app.patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.first} {p.last}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="label">Motif</span>
            <select className="input" value={motif} onChange={(e) => setMotif(e.target.value)}>
              {MOTIFS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>

          <div className="booking__when">
            <div className="field">
              <span className="label">Jour</span>
              <DateField value={date} onChange={setDate} ariaLabel="Jour du rendez-vous" />
            </div>
            <div className="field">
              <span className="label">Heure</span>
              <TimeField value={time} onChange={setTime} ariaLabel="Heure du rendez-vous" />
            </div>
          </div>

          <div className="field">
            <span className="label">Durée</span>
            <div className="seg seg--full">
              {DUREES.map((d) => (
                <button
                  key={d}
                  className={'seg__btn' + (duree === d ? ' seg__btn--active' : '')}
                  onClick={() => setDuree(d)}
                >
                  {d} min
                </button>
              ))}
            </div>
          </div>

          <label className="field">
            <span className="label">Praticien</span>
            <select className="input" value={praticien} onChange={(e) => setPraticien(e.target.value)}>
              {doctorNames.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>

          <div className="booking__summary">
            <span className="booking__summary-day">{date ? fmtFull(date) : 'Jour à choisir'}</span>
            <span className="booking__summary-line">
              {time ? `à ${time}` : 'heure à choisir'} · {duree} min · {motif}
            </span>
          </div>

          <button className="btn btn--primary btn--lg btn--block" onClick={handleBook}>
            Confirmer le rendez-vous
          </button>
        </aside>
      </div>

      {/* --- Détail d'un rendez-vous --- */}
      {selectedAppt && (
        <div className="modal" onClick={closeDetail}>
          <div className="modal__panel modal__panel--wide" onClick={(e) => e.stopPropagation()}>
            <header className="modal__head">
              <div className="apptdetail__who">
                <span className="avatar avatar--lg avatar--blue">{selPatient?.initials ?? '··'}</span>
                <div>
                  <h3 className="modal__title">{app.patientName(selectedAppt.patientId)}</h3>
                  <span className="apptdetail__sub">
                    {selPatient?.phone ?? '—'} · {selPatient?.age ?? '—'} ans ·{' '}
                    {selPatient?.mutuelle ?? 'Sans mutuelle'}
                  </span>
                </div>
              </div>
              <button className="icon-btn" onClick={closeDetail} aria-label="Fermer">
                <Icon path={ICONS.close} size={18} />
              </button>
            </header>

            <div className="tabs apptdetail__tabs">
              <button
                className={'tab' + (detailTab === 'details' ? ' tab--active' : '')}
                onClick={() => setDetailTab('details')}
              >
                Détails
              </button>
              <button
                className={'tab' + (detailTab === 'reporter' ? ' tab--active' : '')}
                onClick={() => setDetailTab('reporter')}
              >
                Reporter
              </button>
              <button
                className={'tab' + (detailTab === 'historique' ? ' tab--active' : '')}
                onClick={() => setDetailTab('historique')}
              >
                Historique
              </button>
            </div>

            {detailError && (
              <div className="alert alert--error apptdetail__alert" role="alert">
                <Icon path={ICONS.alert} size={18} />
                {detailError}
              </div>
            )}

            {detailTab === 'details' && (
              <div className="apptdetail__body">
                <div className="kv">
                  <span className="kv__k">Jour</span>
                  <span className="kv__v">{fmtFull(selectedAppt.date)}</span>
                </div>
                <div className="kv">
                  <span className="kv__k">Heure</span>
                  <span className="kv__v">{selectedAppt.time}</span>
                </div>
                <div className="kv">
                  <span className="kv__k">Durée</span>
                  <span className="kv__v">{selectedAppt.duration} min</span>
                </div>
                <div className="kv">
                  <span className="kv__k">Motif</span>
                  <span className="kv__v">{selectedAppt.motif}</span>
                </div>
                <div className="kv">
                  <span className="kv__k">Praticien</span>
                  <span className="kv__v">{selectedAppt.praticien}</span>
                </div>
                <div className="kv">
                  <span className="kv__k">Statut</span>
                  <span className="kv__v">
                    <span className={'tag ' + STATUS[selectedAppt.status].cls}>
                      {STATUS[selectedAppt.status].label}
                    </span>
                  </span>
                </div>

                <div className="apptdetail__link">
                  {canConsult && (
                    <button
                      className="btn btn--primary btn--sm"
                      onClick={() =>
                        navigate(`/consultations?patient=${selectedAppt.patientId}&appt=${selectedAppt.id}`)
                      }
                    >
                      <Icon path={ICONS.stethoscope} size={16} />
                      Ouvrir la consultation
                    </button>
                  )}
                  <button
                    className={'btn btn--sm ' + (canConsult ? 'btn--soft' : 'btn--primary')}
                    onClick={() => navigate(`/patients/${selectedAppt.patientId}`)}
                  >
                    <Icon path={ICONS.folder} size={16} />
                    Ouvrir le dossier patient
                  </button>
                </div>
              </div>
            )}

            {detailTab === 'reporter' && draft && (
              <div className="modal__grid apptdetail__body">
                <div className="field">
                  <span className="label">Nouveau jour</span>
                  <DateField
                    value={draft.date}
                    onChange={(iso) => setDraft({ ...draft, date: iso })}
                    ariaLabel="Nouveau jour du rendez-vous"
                  />
                </div>
                <div className="field">
                  <span className="label">Nouvelle heure</span>
                  <TimeField
                    value={draft.time}
                    onChange={(t) => setDraft({ ...draft, time: t })}
                    ariaLabel="Nouvelle heure du rendez-vous"
                  />
                </div>
                <label className="field">
                  <span className="label">Motif</span>
                  <select
                    className="input"
                    value={draft.motif}
                    onChange={(e) => setDraft({ ...draft, motif: e.target.value })}
                  >
                    {(MOTIFS.includes(draft.motif) ? MOTIFS : [draft.motif, ...MOTIFS]).map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span className="label">Praticien</span>
                  <select
                    className="input"
                    value={draft.praticien}
                    onChange={(e) => setDraft({ ...draft, praticien: e.target.value })}
                  >
                    {(doctorNames.includes(draft.praticien)
                      ? doctorNames
                      : [draft.praticien, ...doctorNames]
                    ).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="field">
                  <span className="label">Durée</span>
                  <div className="seg seg--full">
                    {DUREES.map((d) => (
                      <button
                        key={d}
                        className={'seg__btn' + (draft.duree === d ? ' seg__btn--active' : '')}
                        onClick={() => setDraft({ ...draft, duree: d })}
                      >
                        {d} min
                      </button>
                    ))}
                  </div>
                </div>
                <label className="field">
                  <span className="label">Statut</span>
                  <select
                    className="input"
                    value={draft.status}
                    onChange={(e) => setDraft({ ...draft, status: e.target.value as ApptStatus })}
                  >
                    {STATUS_LIST.map((s) => (
                      <option key={s} value={s}>
                        {STATUS[s].label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="span-2">
                  <button className="btn btn--primary btn--block" onClick={saveReschedule}>
                    Enregistrer la nouvelle date
                  </button>
                </div>
              </div>
            )}

            {detailTab === 'historique' && (
              <div className="apptdetail__body">
                <h4 className="apptdetail__h">Autres rendez-vous de {selPatient?.first ?? 'ce patient'}</h4>
                {historyAppts.length === 0 ? (
                  <p className="apptdetail__none">Aucun autre rendez-vous pour ce patient.</p>
                ) : (
                  <div className="histline">
                    {historyAppts.map((h) => (
                      <button key={h.id} className="histline__row" onClick={() => openDetail(h.id)}>
                        <span className="histline__date">
                          {fmtShort(h.date)} · {h.time}
                        </span>
                        <span className="histline__motif">
                          {h.motif} — {h.praticien}
                        </span>
                        <span className={'tag ' + STATUS[h.status].cls}>{STATUS[h.status].label}</span>
                        <span className="apptline__chev">
                          <Icon path={ICONS.chevronRight} size={16} />
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <h4 className="apptdetail__h">Actes réalisés & comptes rendus</h4>
                {historyConsults.length === 0 ? (
                  <p className="apptdetail__none">Aucune consultation enregistrée pour ce patient.</p>
                ) : (
                  <div className="histcons">
                    {historyConsults.map((c) => (
                      <div key={c.id} className="histcons__card">
                        <div className="histcons__head">
                          <span className="histcons__date">{fmtFull(c.date)}</span>
                          <span className="tag tag--neutral">{c.motif}</span>
                        </div>
                        <p className="histcons__diag">{c.diagnosis}</p>
                        <p className="histcons__notes">{c.notes}</p>
                        {c.actes.length > 0 && (
                          <div className="histcons__actes">
                            {c.actes.map((acte) => (
                              <span key={acte} className="tag tag--outline">
                                {acte}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="modal__foot apptdetail__foot">
              <button className="btn btn--danger" onClick={deleteAppt}>
                <Icon path={ICONS.trash} size={16} />
                Supprimer
              </button>
              <button className="btn btn--ghost" onClick={closeDetail}>
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
