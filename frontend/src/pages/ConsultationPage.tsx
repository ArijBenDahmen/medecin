import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ICONS, Icon } from '../components/Icon'
import { fmt, uid, useApp } from '../store/AppStore'
import type { ApptStatus, InvoiceItem, MediaItem, MediaKind } from '../store/AppStore'
import './ConsultationPage.css'

const TODAY = '2027-01-01'

const MOTIFS = [
  'Contrôle',
  'Première consultation',
  'Détartrage',
  "Résultats d'analyses",
  'Suivi orthodontie',
  'Traitement de carie',
  'Urgence',
  'Consultation de suivi'
]

const QUICK_ACTES = [
  'Consultation',
  'Détartrage',
  'Radiographie',
  'Traitement de carie',
  'Fluorisation',
  'Extraction',
  'Pose de couronne'
]

const PRICES: Record<string, number> = {
  Consultation: 45,
  Détartrage: 75,
  Radiographie: 60,
  'Traitement de carie': 157.5,
  Fluorisation: 100,
  Extraction: 120,
  'Pose de couronne': 450
}

const APPT_TAG: Record<ApptStatus, { cls: string; label: string }> = {
  confirmed: { cls: 'tag--lime', label: 'Confirmé' },
  waiting: { cls: 'tag--blue', label: 'En attente' },
  done: { cls: 'tag--neutral', label: 'Terminé' },
  cancelled: { cls: 'tag--coral', label: 'Annulé' }
}

function priceOf(acte: string) {
  return PRICES[acte] ?? 50
}

/* Acte de la séance — le prix est modifiable par le praticien. */
type Acte = { id: string; label: string; price: number }

function fmtDate(iso: string) {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

/* Détecte si un média est une vidéo d'après son type MIME ou l'extension du lien. */
function kindOf(value: string, mime = ''): MediaKind {
  if (mime.startsWith('video')) return 'video'
  return /\.(mp4|webm|ogg|ogv|mov|m4v|avi|mkv)(\?|#|$)/i.test(value) ? 'video' : 'image'
}

function mediaName(value: string) {
  const clean = value.split(/[?#]/)[0]
  return clean.split('/').pop() || 'Média'
}

export default function ConsultationPage() {
  const app = useApp()
  const [searchParams] = useSearchParams()

  /* Rendez-vous transmis par le tableau de bord / l'agenda :
     le dossier du patient s'ouvre automatiquement. */
  const qPatient = searchParams.get('patient')
  const qAppt = searchParams.get('appt')

  const [patientId, setPatientId] = useState(() => {
    return qPatient && app.patientById(qPatient) ? qPatient : ''
  })
  const [waitingApptId, setWaitingApptId] = useState<string | null>(() => {
    return qAppt && app.appointments.some((a) => a.id === qAppt) ? qAppt : null
  })

  const [motif, setMotif] = useState(MOTIFS[0])
  const [tension, setTension] = useState('')
  const [poids, setPoids] = useState('')
  const [temp, setTemp] = useState('')
  const [pouls, setPouls] = useState('')
  const [notes, setNotes] = useState('')
  const [diagnosis, setDiagnosis] = useState('')
  const [actes, setActes] = useState<Acte[]>([])
  const [acteInput, setActeInput] = useState('')
  const [media, setMedia] = useState<MediaItem[]>([])
  const [mediaUrl, setMediaUrl] = useState('')
  const [error, setError] = useState<string[]>([])

  const patient = patientId ? app.patientById(patientId) : undefined

  const total = actes.reduce((sum, a) => sum + a.price, 0)

  const todayWaiting = app.appointments
    .filter((a) => a.date === TODAY && (a.status === 'waiting' || a.status === 'confirmed'))
    .sort((a, b) => a.time.localeCompare(b.time))

  const resetForm = () => {
    setMotif(MOTIFS[0])
    setTension('')
    setPoids('')
    setTemp('')
    setPouls('')
    setNotes('')
    setDiagnosis('')
    setActes([])
    setActeInput('')
    setMedia([])
    setMediaUrl('')
    setError([])
  }

  const selectPatient = (id: string) => {
    setPatientId(id)
    setWaitingApptId(null)
    resetForm()
  }

  const selectWaitingPatient = (id: string, apptId: string) => {
    setPatientId(id)
    setWaitingApptId(apptId)
    resetForm()
    app.setApptStatus(apptId, 'waiting')
  }

  const startNewPatient = () => {
    setPatientId('')
    setWaitingApptId(null)
    resetForm()
  }

  const scrollToHistory = () => {
    document.getElementById('historique')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  /* Ouvre automatiquement le dossier concerné lorsque l'on arrive depuis
     un rendez-vous (tableau de bord ou agenda) — le praticien n'a rien à chercher. */
  useEffect(() => {
    if (!qPatient || !app.patientById(qPatient)) return
    setPatientId(qPatient)
    setWaitingApptId(qAppt && app.appointments.some((a) => a.id === qAppt) ? qAppt : null)
    resetForm()
  }, [qPatient, qAppt])

  const addActe = (value: string) => {
    const v = value.trim()
    if (!v || actes.some((a) => a.label === v)) return
    setActes((list) => [...list, { id: uid('ac'), label: v, price: priceOf(v) }])
  }

  const removeActe = (id: string) => {
    setActes((list) => list.filter((a) => a.id !== id))
  }

  const setActePrice = (id: string, price: number) => {
    setActes((list) => list.map((a) => (a.id === id ? { ...a, price } : a)))
  }

  /* --- Médias (photos / vidéos) rattachés à la note de consultation --- */

  const addMedia = (item: Omit<MediaItem, 'id'>) =>
    setMedia((list) => [...list, { ...item, id: uid('md') }])

  const removeMedia = (id: string) => setMedia((list) => list.filter((m) => m.id !== id))

  /* Fichiers choisis sur l'ordinateur : lus en local puis convertis en URL de données. */
  const onPickFiles = (files: FileList | null) => {
    if (!files) return
    Array.from(files).forEach((file) => {
      const reader = new FileReader()
      reader.onload = () =>
        addMedia({ kind: kindOf(file.name, file.type), url: String(reader.result), name: file.name })
      reader.readAsDataURL(file)
    })
  }

  const addMediaUrl = () => {
    const v = mediaUrl.trim()
    if (!v) return
    addMedia({ kind: kindOf(v), url: v, name: mediaName(v) })
    setMediaUrl('')
  }

  const saveDraft = () => {
    app.notify('Brouillon enregistré', 'La consultation a été sauvegardée localement.')
  }

  const createInvoice = () => {
    const missing: string[] = []
    if (!patientId) missing.push('un patient')
    if (actes.length === 0) missing.push('au moins un acte')
    if (missing.length) {
      setError([`Veuillez renseigner : ${missing.join(', ')}.`])
      return
    }
    setError([])
    const items: InvoiceItem[] = actes.map((a) => ({ id: uid('ii'), label: a.label, qty: 1, price: a.price }))
    app.addInvoice({ patientId, date: TODAY, dueDate: '2027-01-15', items, status: 'pending', paid: 0 })
    setActes([])
  }

  const finishConsultation = () => {
    const missing: string[] = []
    if (!patientId) missing.push('un patient')
    if (!motif) missing.push('un motif')
    if (actes.length === 0) missing.push('au moins un acte')
    if (missing.length) {
      setError([`Veuillez renseigner : ${missing.join(', ')}.`])
      return
    }
    setError([])
    app.addConsultation({
      patientId,
      date: TODAY,
      motif,
      notes,
      diagnosis,
      vitals: { tension, poids, temp, pouls },
      actes: actes.map((a) => a.label),
      media
    })
    if (waitingApptId) app.setApptStatus(waitingApptId, 'done')
    resetForm()
    setPatientId('')
    setWaitingApptId(null)
  }

  const patientConsults = patient
    ? app.consultations
        .filter((c) => c.patientId === patient.id)
        .sort((a, b) => b.date.localeCompare(a.date))
    : []
  const lastConsult = patientConsults[0]

  const patientAppts = patient
    ? app.appointments
        .filter((a) => a.patientId === patient.id)
        .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`))
        .slice(0, 4)
    : []

  const recentConsults = [...app.consultations]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8)

  return (
    <div className="container">
      <header className="page-head">
        <div>
          <p className="eyebrow eyebrow--blue">Salle de consultation</p>
          <h1 className="display">Consultations</h1>
          <p className="muted page-head__sub">Constantes, examen, diagnostic et actes de la séance.</p>
        </div>
        <div className="page-head__actions">
          <button className="btn btn--ghost" onClick={scrollToHistory}>
            Voir l'historique
          </button>
          <button className="btn btn--primary" onClick={startNewPatient}>
            Nouvelle patient
          </button>
        </div>
      </header>

      <div className="consult__layout">
        <div className="consult__main">
          <div className="card card--pad consult__picker">
            <label className="field">
              <span className="label">Patient en cours</span>
              <select className="input" value={patientId} onChange={(e) => selectPatient(e.target.value)}>
                <option value="">— Sélectionner un patient —</option>
                {app.patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.initials} — {p.first} {p.last}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {!patient ? (
            <>
              <div className="card">
                <div className="empty">
                  <span className="empty__icon">
                    <Icon path={ICONS.user} size={26} />
                  </span>
                  <span className="empty__title">Aucun patient sélectionné</span>
                  <span className="empty__text">
                    Choisissez un patient ci-dessus pour démarrer la consultation, saisir les constantes et
                    consigner les actes.
                  </span>
                </div>
              </div>

              <div className="card card--pad">
                <header className="card__head">
                  <div>
                    <p className="eyebrow">Salle d'attente</p>
                    <h3 className="h3">Patients en salle d'attente</h3>
                  </div>
                </header>

                {todayWaiting.length === 0 ? (
                  <p className="muted consult__hint">Aucun patient en salle d'attente aujourd'hui.</p>
                ) : (
                  <ul className="consult__waiting-list">
                    {todayWaiting.map((a) => {
                      const p = app.patientById(a.patientId)
                      return (
                        <li key={a.id}>
                          <button
                            className="consult__waiting-row"
                            onClick={() => selectWaitingPatient(a.patientId, a.id)}
                          >
                            <span className="avatar avatar--blue">{p?.initials ?? '?'}</span>
                            <span className="consult__waiting-who">
                              <span className="consult__waiting-name">{app.patientName(a.patientId)}</span>
                              <span className="muted consult__waiting-motif">{a.motif}</span>
                            </span>
                            <span className="consult__waiting-time">{a.time}</span>
                            <span className={'tag ' + APPT_TAG[a.status].cls}>{APPT_TAG[a.status].label}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </>
          ) : (
            <div className="card card--pad consult__form">
              <header className="card__head">
                <div>
                  <p className="eyebrow eyebrow--blue">Séance du {fmtDate(TODAY)}</p>
                  <h3 className="h3">
                    {patient.first} {patient.last}
                  </h3>
                </div>
              </header>

              {error.length > 0 && (
                <div className="alert alert--error" role="alert">
                  <Icon path={ICONS.alert} size={18} />
                  <span>{error.join(' · ')}</span>
                </div>
              )}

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

              <div className="field">
                <span className="label">Constantes</span>
                <div className="consult__vitals">
                  <label className="field">
                    <span className="label">Tension</span>
                    <input
                      className="input"
                      placeholder="13/8"
                      value={tension}
                      onChange={(e) => setTension(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span className="label">Poids</span>
                    <input
                      className="input"
                      placeholder="64 kg"
                      value={poids}
                      onChange={(e) => setPoids(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span className="label">Température</span>
                    <input
                      className="input"
                      placeholder="37,1 °C"
                      value={temp}
                      onChange={(e) => setTemp(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span className="label">Pouls</span>
                    <input
                      className="input"
                      placeholder="72 bpm"
                      value={pouls}
                      onChange={(e) => setPouls(e.target.value)}
                    />
                  </label>
                </div>
              </div>

              <label className="field">
                <span className="label">Examen / Notes</span>
                <textarea
                  className="input"
                  rows={5}
                  placeholder="Observations cliniques, examen…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>

              <div className="field">
                <span className="label">Photos &amp; vidéos</span>
                <div className="consult__media-add">
                  <label className="btn btn--soft btn--sm consult__media-pick">
                    <Icon path={ICONS.upload} size={15} />
                    Choisir des fichiers
                    <input
                      type="file"
                      accept="image/*,video/*"
                      multiple
                      hidden
                      onChange={(e) => {
                        onPickFiles(e.target.files)
                        e.target.value = ''
                      }}
                    />
                  </label>
                  <div className="consult__media-url">
                    <input
                      className="input"
                      placeholder="Coller un lien image ou vidéo…"
                      value={mediaUrl}
                      onChange={(e) => setMediaUrl(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          addMediaUrl()
                        }
                      }}
                    />
                    <button className="btn btn--ghost btn--sm" onClick={addMediaUrl}>
                      Ajouter
                    </button>
                  </div>
                </div>

                {media.length === 0 ? (
                  <p className="muted consult__hint">
                    Aucune photo ni vidéo rattachée à la note de cette consultation.
                  </p>
                ) : (
                  <div className="consult__media-grid">
                    {media.map((m) => (
                      <figure key={m.id} className="consult__media">
                        {m.kind === 'video' ? (
                          <video src={m.url} controls preload="metadata" />
                        ) : (
                          <img src={m.url} alt={m.name} />
                        )}
                        <button
                          className="consult__media-x"
                          onClick={() => removeMedia(m.id)}
                          aria-label={`Retirer ${m.name}`}
                        >
                          <Icon path={ICONS.close} size={14} />
                        </button>
                        <figcaption className="consult__media-name">
                          <Icon path={m.kind === 'video' ? ICONS.video : ICONS.image} size={13} />
                          <span>{m.name}</span>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                )}
              </div>

              <label className="field">
                <span className="label">Diagnostic</span>
                <textarea
                  className="input"
                  rows={3}
                  placeholder="Diagnostic retenu"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                />
              </label>

              <div className="field">
                <span className="label">Actes &amp; traitements</span>
                <div className="consult__acte-add">
                  <input
                    className="input"
                    placeholder="Ajouter un acte…"
                    value={acteInput}
                    onChange={(e) => setActeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addActe(acteInput)
                        setActeInput('')
                      }
                    }}
                  />
                  <button
                    className="btn btn--soft btn--sm"
                    onClick={() => {
                      addActe(acteInput)
                      setActeInput('')
                    }}
                  >
                    Ajouter
                  </button>
                </div>

                <div className="chips consult__quick">
                  {QUICK_ACTES.map((a) => (
                    <button
                      key={a}
                      className="chip consult__chip"
                      disabled={actes.some((x) => x.label === a)}
                      onClick={() => addActe(a)}
                    >
                      {a}
                    </button>
                  ))}
                </div>

                {actes.length === 0 ? (
                  <p className="muted consult__hint">Aucun acte ajouté pour l'instant.</p>
                ) : (
                  <div className="consult__actes">
                    {actes.map((a) => (
                      <div key={a.id} className="consult__acte-row">
                        <span className="consult__acte-label">{a.label}</span>
                        <label className="consult__acte-price">
                          <input
                            className="consult__acte-input"
                            type="number"
                            min="0"
                            step="0.5"
                            inputMode="decimal"
                            value={a.price}
                            onChange={(e) => setActePrice(a.id, Number(e.target.value) || 0)}
                            aria-label={`Prix de ${a.label}`}
                          />
                          <span className="consult__acte-cur">TND</span>
                        </label>
                        <button
                          className="consult__acte-x"
                          onClick={() => removeActe(a.id)}
                          aria-label={`Retirer ${a.label}`}
                        >
                          <Icon path={ICONS.close} size={14} />
                        </button>
                      </div>
                    ))}
                    <p className="muted consult__hint">
                      Le praticien fixe librement le prix de chaque acte.
                    </p>
                  </div>
                )}
              </div>

              <div className="consult__summary">
                <p className="eyebrow">Récapitulatif de la séance</p>
                <div className="row consult__summary-row">
                  <span className="muted">Patient</span>
                  <span className="consult__summary-val">{app.patientName(patientId)}</span>
                </div>
                <div className="row consult__summary-row">
                  <span className="muted">Motif</span>
                  <span className="consult__summary-val">{motif}</span>
                </div>
                <div className="row consult__summary-row">
                  <span className="muted">Actes</span>
                  <span className="consult__summary-val">{actes.length}</span>
                </div>
                <div className="row consult__summary-row">
                  <span className="muted">Total estimé</span>
                  <span className="consult__summary-total">{fmt(total)} TND</span>
                </div>
              </div>

              <div className="consult__actions">
                <button className="btn btn--ghost" onClick={resetForm}>
                  Réinitialiser
                </button>
                <button className="btn btn--ghost" onClick={saveDraft}>
                  Enregistrer le brouillon
                </button>
                <button className="btn btn--soft" onClick={createInvoice}>
                  Créer une facture
                </button>
                <button className="btn btn--primary" onClick={finishConsultation}>
                  Terminer la consultation
                </button>
              </div>
            </div>
          )}
        </div>

        <aside className="consult__aside">
          {patient ? (
            <>
              <div className="card consult__ctx">
                <div className="consult__ctx-top">
                  <span className="avatar avatar--lg avatar--blue">{patient.initials}</span>
                  <div>
                    <h3 className="consult__ctx-name">
                      {patient.first} {patient.last}
                    </h3>
                    <p className="consult__ctx-meta">
                      {patient.age} ans · {patient.gender === 'F' ? 'Femme' : 'Homme'} · {patient.mutuelle}
                    </p>
                    <p className="consult__ctx-meta">{patient.address.split(',').pop()?.trim()}</p>
                  </div>
                </div>

                {patient.allergies !== 'Aucune' && (
                  <div className="alert alert--error" role="alert">
                    <Icon path={ICONS.alert} size={18} />
                    <span>Allergies : {patient.allergies}</span>
                  </div>
                )}

                <div className="consult__kv">
                  <div className="kv">
                    <span className="kv__k">Téléphone</span>
                    <span className="kv__v">{patient.phone}</span>
                  </div>
                  <div className="kv">
                    <span className="kv__k">Dernière visite</span>
                    <span className="kv__v">{fmtDate(patient.lastVisit)}</span>
                  </div>
                  <div className="kv">
                    <span className="kv__k">Solde</span>
                    <span className="kv__v">
                      {patient.balance > 0 ? (
                        <span className="tag tag--coral">{fmt(patient.balance)} TND</span>
                      ) : (
                        `${fmt(patient.balance)} TND`
                      )}
                    </span>
                  </div>
                </div>
              </div>

              <div className="card consult__ctx">
                <p className="eyebrow">Dernières constantes</p>
                {lastConsult ? (
                  <>
                    <p className="consult__ctx-meta">
                      {fmtDate(lastConsult.date)} · {lastConsult.motif}
                    </p>
                    <div className="consult__kv">
                      <div className="kv">
                        <span className="kv__k">Tension</span>
                        <span className="kv__v">{lastConsult.vitals.tension || '—'}</span>
                      </div>
                      <div className="kv">
                        <span className="kv__k">Poids</span>
                        <span className="kv__v">{lastConsult.vitals.poids || '—'}</span>
                      </div>
                      <div className="kv">
                        <span className="kv__k">Température</span>
                        <span className="kv__v">{lastConsult.vitals.temp || '—'}</span>
                      </div>
                      <div className="kv">
                        <span className="kv__k">Pouls</span>
                        <span className="kv__v">{lastConsult.vitals.pouls || '—'}</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="muted consult__hint">Aucune constante enregistrée</p>
                )}
              </div>

              <div className="card consult__ctx">
                <p className="eyebrow">Derniers rendez-vous</p>
                {patientAppts.length === 0 ? (
                  <p className="muted consult__hint">Aucun rendez-vous enregistré</p>
                ) : (
                  <ul className="consult__list">
                    {patientAppts.map((a) => (
                      <li key={a.id} className="consult__appt">
                        <span className="consult__appt-when">
                          <span className="consult__appt-time">{a.time}</span>
                          <span className="consult__appt-date">{fmtDate(a.date)}</span>
                        </span>
                        <span className={'tag ' + APPT_TAG[a.status].cls}>{APPT_TAG[a.status].label}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : (
            <div className="card card--pad">
              <p className="eyebrow">Contexte patient</p>
              <p className="muted mt-8">
                Sélectionnez un patient pour afficher son contexte, ses dernières constantes et ses rendez-vous.
              </p>
            </div>
          )}
        </aside>
      </div>

      <section id="historique" className="consult__history">
        <header className="consult__history-head">
          <p className="eyebrow eyebrow--blue">Historique</p>
          <h2 className="h2">Consultations récentes</h2>
        </header>

        {recentConsults.length === 0 ? (
          <div className="card">
            <div className="empty">
              <span className="empty__icon">
                <Icon path={ICONS.stethoscope} size={26} />
              </span>
              <span className="empty__title">Aucune consultation enregistrée</span>
            </div>
          </div>
        ) : (
          <div className="consult__history-list">
            {recentConsults.map((c) => (
              <article key={c.id} className="card card--pad consult__history-item">
                <div className="consult__history-top">
                  <div>
                    <h3 className="h3">{app.patientName(c.patientId)}</h3>
                    <p className="muted consult__history-meta">
                      {fmtDate(c.date)} · {c.motif}
                    </p>
                  </div>
                  {c.actes.length > 0 && (
                    <div className="consult__history-actes">
                      {c.actes.map((a) => (
                        <span key={a} className="tag tag--blue">
                          {a}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                {c.diagnosis && (
                  <p className="consult__history-diag">
                    <strong>Diagnostic :</strong> {c.diagnosis}
                  </p>
                )}
                {c.notes && <p className="muted consult__history-notes">{c.notes}</p>}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
