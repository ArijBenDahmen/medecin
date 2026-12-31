import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useApp, fmt, ageFromBirth } from '../store/AppStore'
import type { Consultation, DocType, Gender, InvoiceStatus } from '../store/AppStore'
import { ICONS, Icon } from '../components/Icon'
import DateField from '../components/DateField'
import './PatientFilePage.css'

type TabId = 'summary' | 'history' | 'docs' | 'billing'

type EditForm = {
  first: string
  last: string
  phone: string
  email: string
  birth: string
  gender: Gender
  address: string
  mutuelle: string
  allergies: string
  balance: string
}

const DOC_LABEL: Record<DocType, string> = {
  ordonnance: 'Ordonnance',
  radio: 'Radiographie',
  analyse: 'Analyse',
  'compte-rendu': 'Compte-rendu',
  devis: 'Devis',
  facture: 'Facture',
  autre: 'Autre'
}

const INV_TAG: Record<InvoiceStatus, { cls: string; label: string }> = {
  paid: { cls: 'tag--lime', label: 'Payée' },
  pending: { cls: 'tag--neutral', label: 'En attente' },
  overdue: { cls: 'tag--coral', label: 'Impayée' }
}

const TODAY = '2027-01-01'

function dmy(iso: string) {
  if (!iso) return '—'
  const parts = iso.split('-')
  if (parts.length !== 3) return iso
  return `${parts[2]}/${parts[1]}/${parts[0]}`
}

function cityOf(address: string) {
  if (!address) return '—'
  const parts = address.split(',')
  return parts[parts.length - 1].trim() || address
}

export default function PatientFilePage() {
  const params = useParams<{ id: string }>()
  const id = params.id ?? ''
  const navigate = useNavigate()
  const app = useApp()

  const [tab, setTab] = useState<TabId>('summary')
  const [editOpen, setEditOpen] = useState(false)
  const [editForm, setEditForm] = useState<EditForm | null>(null)
  const [editError, setEditError] = useState('')
  const [payOpen, setPayOpen] = useState(false)
  const [payAmount, setPayAmount] = useState('')
  const [payError, setPayError] = useState('')
  /* Consultation ouverte depuis l'historique (compte rendu complet). */
  const [openConsult, setOpenConsult] = useState<Consultation | null>(null)

  const patient = app.patientById(id)

  const consults = useMemo(
    () => app.consultations.filter((c) => c.patientId === id).sort((a, b) => b.date.localeCompare(a.date)),
    [app.consultations, id]
  )
  const docs = useMemo(() => app.documents.filter((d) => d.patientId === id), [app.documents, id])
  const invoices = useMemo(() => app.invoices.filter((i) => i.patientId === id), [app.invoices, id])
  const upcoming = useMemo(
    () => app.appointments.filter((a) => a.patientId === id && a.date >= TODAY && a.status !== 'cancelled').length,
    [app.appointments, id]
  )

  if (!patient) {
    return (
      <div className="container">
        <div className="card">
          <div className="empty">
            <span className="empty__icon">
              <Icon path={ICONS.folder} size={26} />
            </span>
            <span className="empty__title">Dossier introuvable</span>
            <span className="empty__text">Ce dossier patient n'existe pas ou a été supprimé.</span>
            <button className="btn btn--primary mt-8" onClick={() => navigate('/patients')}>
              Retour aux patients
            </button>
          </div>
        </div>
      </div>
    )
  }

  const lastConsult = consults[0]

  const openEdit = () => {
    setEditForm({
      first: patient.first,
      last: patient.last,
      phone: patient.phone,
      email: patient.email,
      birth: patient.birth,
      gender: patient.gender,
      address: patient.address,
      mutuelle: patient.mutuelle,
      allergies: patient.allergies,
      balance: String(patient.balance)
    })
    setEditError('')
    setEditOpen(true)
  }

  const setEdit = <K extends keyof EditForm>(key: K, value: EditForm[K]) =>
    setEditForm((f) => (f ? { ...f, [key]: value } : f))

  const submitEdit = () => {
    if (!editForm) return
    if (!editForm.first.trim() || !editForm.last.trim() || !editForm.phone.trim()) {
      setEditError('Le prénom, le nom et le téléphone sont obligatoires.')
      return
    }
    app.updatePatient(patient.id, {
      first: editForm.first.trim(),
      last: editForm.last.trim(),
      phone: editForm.phone.trim(),
      email: editForm.email.trim(),
      birth: editForm.birth,
      age: editForm.birth ? ageFromBirth(editForm.birth) : 0,
      gender: editForm.gender,
      address: editForm.address.trim(),
      mutuelle: editForm.mutuelle.trim(),
      allergies: editForm.allergies.trim() || 'Aucune',
      balance: Number(editForm.balance) || 0
    })
    setEditOpen(false)
    setEditForm(null)
  }

  const openPay = () => {
    setPayAmount(String(patient.balance))
    setPayError('')
    setPayOpen(true)
  }

  const submitPay = () => {
    const amount = Number(payAmount)
    if (!payAmount.trim() || Number.isNaN(amount) || amount <= 0) {
      setPayError('Veuillez saisir un montant supérieur à 0.')
      return
    }
    app.payBalance(patient.id, amount)
    setPayOpen(false)
    setPayAmount('')
    setPayError('')
  }

  const TABS: { id: TabId; label: string }[] = [
    { id: 'summary', label: 'Résumé' },
    { id: 'history', label: 'Historique' },
    { id: 'docs', label: 'Documents' },
    { id: 'billing', label: 'Facturation' }
  ]

  return (
    <div className="container">
      <button className="patfile__back" onClick={() => navigate('/patients')}>
        <Icon path={ICONS.chevronLeft} size={16} />
        Patients
      </button>

      <header className="patfile__hero">
        <span className="avatar avatar--lg avatar--blue">{patient.initials}</span>
        <div className="patfile__hero-main">
          <h1 className="display patfile__name">
            {patient.first} {patient.last}
          </h1>
          <p className="muted patfile__meta">
            {patient.age} ans · {patient.gender === 'F' ? 'Femme' : 'Homme'} · {patient.phone} ·{' '}
            {patient.mutuelle || 'Sans mutuelle'} · {cityOf(patient.address)}
          </p>
        </div>
        <div className="patfile__actions">
          <button className="btn btn--ghost" onClick={openEdit}>
            <Icon path={ICONS.edit} size={17} />
            Modifier
          </button>
          <button className="btn btn--primary" onClick={() => navigate('/consultations?patient=' + id)}>
            <Icon path={ICONS.stethoscope} size={17} />
            Nouvelle consultation
          </button>
        </div>
      </header>

      {patient.allergies && patient.allergies !== 'Aucune' && (
        <div className="alert alert--error patfile__allergy" role="alert">
          <Icon path={ICONS.alert} size={18} />
          Allergies connues : {patient.allergies}
        </div>
      )}

      <div className="patfile__kpis">
        <div className="kpi">
          <span className="kpi__label">Solde</span>
          <span className={'kpi__value' + (patient.balance > 0 ? ' kpi__value--coral' : '')}>
            {fmt(patient.balance)} TND
          </span>
          {patient.balance > 0 && (
            <button className="btn btn--soft btn--sm patfile__encaisser" onClick={openPay}>
              <Icon path={ICONS.cash} size={15} />
              Encaisser
            </button>
          )}
        </div>
        <div className="kpi">
          <span className="kpi__label">Consultations</span>
          <span className="kpi__value">{consults.length}</span>
        </div>
        <div className="kpi">
          <span className="kpi__label">Documents</span>
          <span className="kpi__value">{docs.length}</span>
        </div>
        <div className="kpi">
          <span className="kpi__label">Rendez-vous à venir</span>
          <span className="kpi__value">{upcoming}</span>
        </div>
      </div>

      <div className="tabs patfile__tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={'tab' + (tab === t.id ? ' tab--active' : '')}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'summary' && (
        <div className="patfile__summary">
          <section className="card card--pad">
            <div className="card__head">
              <div>
                <p className="eyebrow eyebrow--blue">Identité</p>
                <h3 className="h3">Coordonnées</h3>
              </div>
            </div>
            <div className="kv">
              <span className="kv__k">Date de naissance</span>
              <span className="kv__v">{dmy(patient.birth)}</span>
            </div>
            <div className="kv">
              <span className="kv__k">Âge</span>
              <span className="kv__v">{patient.age} ans</span>
            </div>
            <div className="kv">
              <span className="kv__k">Sexe</span>
              <span className="kv__v">{patient.gender === 'F' ? 'Femme' : 'Homme'}</span>
            </div>
            <div className="kv">
              <span className="kv__k">Téléphone</span>
              <span className="kv__v">{patient.phone}</span>
            </div>
            <div className="kv">
              <span className="kv__k">Email</span>
              <span className="kv__v">{patient.email || '—'}</span>
            </div>
            <div className="kv">
              <span className="kv__k">Adresse</span>
              <span className="kv__v">{patient.address || '—'}</span>
            </div>
            <div className="kv">
              <span className="kv__k">Mutuelle</span>
              <span className="kv__v">{patient.mutuelle || '—'}</span>
            </div>
            <div className="kv">
              <span className="kv__k">Dossier créé le</span>
              <span className="kv__v">{dmy(patient.createdAt)}</span>
            </div>
          </section>

          <section className="card card--pad">
            <div className="card__head">
              <div>
                <p className="eyebrow eyebrow--blue">Constantes</p>
                <h3 className="h3">Dernières constantes</h3>
              </div>
            </div>
            {lastConsult ? (
              <>
                <div className="kv">
                  <span className="kv__k">Date</span>
                  <span className="kv__v">{dmy(lastConsult.date)}</span>
                </div>
                <div className="kv">
                  <span className="kv__k">Motif</span>
                  <span className="kv__v">{lastConsult.motif}</span>
                </div>
                <div className="kv">
                  <span className="kv__k">Tension</span>
                  <span className="kv__v">{lastConsult.vitals.tension}</span>
                </div>
                <div className="kv">
                  <span className="kv__k">Poids</span>
                  <span className="kv__v">{lastConsult.vitals.poids}</span>
                </div>
                <div className="kv">
                  <span className="kv__k">Température</span>
                  <span className="kv__v">{lastConsult.vitals.temp}</span>
                </div>
                <div className="kv">
                  <span className="kv__k">Pouls</span>
                  <span className="kv__v">{lastConsult.vitals.pouls}</span>
                </div>
                <div className="kv">
                  <span className="kv__k">Diagnostic</span>
                  <span className="kv__v">{lastConsult.diagnosis || '—'}</span>
                </div>
              </>
            ) : (
              <div className="empty">
                <span className="empty__icon">
                  <Icon path={ICONS.activity} size={26} />
                </span>
                <span className="empty__title">Aucune constante enregistrée</span>
                <span className="empty__text">
                  Les constantes apparaîtront après la première consultation.
                </span>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'history' &&
        (consults.length === 0 ? (
          <div className="card">
            <div className="empty">
              <span className="empty__icon">
                <Icon path={ICONS.stethoscope} size={26} />
              </span>
              <span className="empty__title">Aucune consultation</span>
              <span className="empty__text">Cet historique se remplira au fil des consultations.</span>
            </div>
          </div>
        ) : (
          <div className="patfile__hist">
            {consults.map((c) => (
              <button
                key={c.id}
                className="card card--pad patfile__hist-card"
                onClick={() => setOpenConsult(c)}
              >
                <div className="patfile__consult-head">
                  <span className="patfile__date">{dmy(c.date)}</span>
                  <h3 className="h3">{c.motif}</h3>
                  {(c.media?.length ?? 0) > 0 && (
                    <span className="tag tag--outline patfile__hist-media">
                      <Icon path={ICONS.image} size={13} />
                      {c.media.length}
                    </span>
                  )}
                </div>
                <p className="patfile__diag">
                  Diagnostic : <strong>{c.diagnosis || '—'}</strong>
                </p>
                {c.actes.length > 0 && (
                  <div className="patfile__actes">
                    {c.actes.map((a) => (
                      <span key={a} className="tag tag--blue">
                        {a}
                      </span>
                    ))}
                  </div>
                )}
                {c.notes && <p className="muted patfile__notes">{c.notes}</p>}
                <span className="patfile__hist-open">
                  Voir le compte rendu
                  <Icon path={ICONS.chevronRight} size={15} />
                </span>
              </button>
            ))}
          </div>
        ))}

      {tab === 'docs' &&
        (docs.length === 0 ? (
          <div className="card">
            <div className="empty">
              <span className="empty__icon">
                <Icon path={ICONS.folder} size={26} />
              </span>
              <span className="empty__title">Aucun document</span>
              <span className="empty__text">Aucun fichier n'est rattaché à ce dossier.</span>
            </div>
          </div>
        ) : (
          <div className="card card--pad">
            <div className="patfile__list">
              {docs.map((d) => (
                <div key={d.id} className="patfile__row">
                  <span className="patfile__row-ic">
                    <Icon path={ICONS.file} />
                  </span>
                  <div className="patfile__row-main">
                    <span className="patfile__row-title">{d.name}</span>
                    <span className="patfile__row-meta">
                      {dmy(d.date)} · {d.size}
                    </span>
                  </div>
                  <span className="tag tag--outline">{DOC_LABEL[d.type]}</span>
                  <div className="table__actions">
                    <button
                      className="icon-btn"
                      onClick={() => app.notify('Téléchargement', d.name)}
                      aria-label="Télécharger"
                    >
                      <Icon path={ICONS.download} />
                    </button>
                    <button
                      className="icon-btn"
                      onClick={() => app.removeDocument(d.id)}
                      aria-label="Supprimer"
                    >
                      <Icon path={ICONS.trash} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}

      {tab === 'billing' &&
        (invoices.length === 0 ? (
          <div className="card">
            <div className="empty">
              <span className="empty__icon">
                <Icon path={ICONS.invoice} size={26} />
              </span>
              <span className="empty__title">Aucune facture</span>
              <span className="empty__text">Aucune facture n'a encore été émise pour ce patient.</span>
            </div>
          </div>
        ) : (
          <div className="card card--pad">
            <div className="patfile__list">
              {invoices.map((inv) => {
                const total = app.invoiceTotal(inv)
                return (
                  <div key={inv.id} className="patfile__row">
                    <div className="patfile__row-main">
                      <span className="patfile__row-title">{inv.number}</span>
                      <span className="patfile__row-meta">
                        {dmy(inv.date)} · échéance {dmy(inv.dueDate)}
                      </span>
                    </div>
                    <div className="patfile__amounts">
                      <span className="patfile__amount">{fmt(total)} TND</span>
                      <span className="patfile__rest">Reste dû : {fmt(total - inv.paid)} TND</span>
                    </div>
                    <span className={'tag ' + INV_TAG[inv.status].cls}>{INV_TAG[inv.status].label}</span>
                  </div>
                )
              })}
            </div>
          </div>
        ))}

      {openConsult && (
        <div className="modal" onClick={() => setOpenConsult(null)}>
          <div className="modal__panel modal__panel--wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal__head">
              <div>
                <p className="eyebrow eyebrow--blue">Compte rendu · {dmy(openConsult.date)}</p>
                <h3 className="modal__title">{openConsult.motif}</h3>
              </div>
              <button className="icon-btn" onClick={() => setOpenConsult(null)} aria-label="Fermer">
                <Icon path={ICONS.close} />
              </button>
            </div>

            <div className="patfile__note-block">
              <p className="eyebrow">Constantes</p>
              <div className="patfile__vitals">
                <div className="kv">
                  <span className="kv__k">Tension</span>
                  <span className="kv__v">{openConsult.vitals.tension || '—'}</span>
                </div>
                <div className="kv">
                  <span className="kv__k">Poids</span>
                  <span className="kv__v">{openConsult.vitals.poids || '—'}</span>
                </div>
                <div className="kv">
                  <span className="kv__k">Température</span>
                  <span className="kv__v">{openConsult.vitals.temp || '—'}</span>
                </div>
                <div className="kv">
                  <span className="kv__k">Pouls</span>
                  <span className="kv__v">{openConsult.vitals.pouls || '—'}</span>
                </div>
              </div>
            </div>

            <div className="patfile__note-block">
              <p className="eyebrow">Diagnostic</p>
              <p className="patfile__note-text">{openConsult.diagnosis || '—'}</p>
            </div>

            <div className="patfile__note-block">
              <p className="eyebrow">Examen &amp; notes</p>
              <p className="patfile__note-text">{openConsult.notes || 'Aucune note consignée.'}</p>
            </div>

            {openConsult.actes.length > 0 && (
              <div className="patfile__note-block">
                <p className="eyebrow">Actes &amp; traitements</p>
                <div className="patfile__actes">
                  {openConsult.actes.map((a) => (
                    <span key={a} className="tag tag--blue">
                      {a}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {(openConsult.media?.length ?? 0) > 0 && (
              <div className="patfile__note-block">
                <p className="eyebrow">Photos &amp; vidéos</p>
                <div className="patfile__media-grid">
                  {openConsult.media.map((m) => (
                    <figure key={m.id} className="patfile__media">
                      {m.kind === 'video' ? (
                        <video src={m.url} controls preload="metadata" />
                      ) : (
                        <a href={m.url} target="_blank" rel="noreferrer">
                          <img src={m.url} alt={m.name} />
                        </a>
                      )}
                      <figcaption>{m.name}</figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            )}

            <div className="modal__foot">
              <button className="btn btn--ghost" onClick={() => setOpenConsult(null)}>
                Fermer
              </button>
              <button
                className="btn btn--primary"
                onClick={() => {
                  setOpenConsult(null)
                  navigate('/consultations?patient=' + id)
                }}
              >
                <Icon path={ICONS.stethoscope} size={17} />
                Nouvelle consultation
              </button>
            </div>
          </div>
        </div>
      )}

      {editOpen && editForm && (
        <div className="modal" onClick={() => setEditOpen(false)}>
          <div className="modal__panel modal__panel--wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal__head">
              <div>
                <p className="eyebrow eyebrow--blue">Modifier</p>
                <h3 className="modal__title">Modifier le patient</h3>
              </div>
              <button className="icon-btn" onClick={() => setEditOpen(false)} aria-label="Fermer">
                <Icon path={ICONS.close} />
              </button>
            </div>

            {editError && (
              <div className="alert alert--error mb-16" role="alert">
                <Icon path={ICONS.alert} size={18} />
                {editError}
              </div>
            )}

            <div className="modal__grid">
              <label className="field">
                <span className="label">Prénom *</span>
                <input
                  className="input"
                  value={editForm.first}
                  onChange={(e) => setEdit('first', e.target.value)}
                />
              </label>
              <label className="field">
                <span className="label">Nom *</span>
                <input
                  className="input"
                  value={editForm.last}
                  onChange={(e) => setEdit('last', e.target.value)}
                />
              </label>
              <label className="field">
                <span className="label">Téléphone *</span>
                <input
                  className="input"
                  value={editForm.phone}
                  onChange={(e) => setEdit('phone', e.target.value)}
                />
              </label>
              <label className="field">
                <span className="label">Email</span>
                <input
                  className="input"
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEdit('email', e.target.value)}
                />
              </label>
              <div className="field">
                <span className="label">Date de naissance</span>
                <DateField
                  value={editForm.birth}
                  onChange={(iso) => setEdit('birth', iso)}
                  ariaLabel="Date de naissance"
                />
              </div>
              <label className="field">
                <span className="label">Âge</span>
                <input
                  className="input input--readonly"
                  value={editForm.birth ? `${ageFromBirth(editForm.birth)} ans` : ''}
                  placeholder="Calculé automatiquement"
                  readOnly
                  tabIndex={-1}
                />
              </label>
              <label className="field">
                <span className="label">Sexe</span>
                <select
                  className="input"
                  value={editForm.gender}
                  onChange={(e) => setEdit('gender', e.target.value as Gender)}
                >
                  <option value="F">Femme</option>
                  <option value="M">Homme</option>
                </select>
              </label>
              <label className="field">
                <span className="label">Mutuelle</span>
                <input
                  className="input"
                  value={editForm.mutuelle}
                  onChange={(e) => setEdit('mutuelle', e.target.value)}
                />
              </label>
              <label className="field span-2">
                <span className="label">Adresse</span>
                <input
                  className="input"
                  value={editForm.address}
                  onChange={(e) => setEdit('address', e.target.value)}
                />
              </label>
              <label className="field">
                <span className="label">Allergies</span>
                <input
                  className="input"
                  placeholder="Aucune"
                  value={editForm.allergies}
                  onChange={(e) => setEdit('allergies', e.target.value)}
                />
              </label>
              <label className="field">
                <span className="label">Solde dû</span>
                <input
                  className="input"
                  type="number"
                  min="0"
                  value={editForm.balance}
                  onChange={(e) => setEdit('balance', e.target.value)}
                />
              </label>
            </div>

            <div className="modal__foot">
              <button className="btn btn--ghost" onClick={() => setEditOpen(false)}>
                Annuler
              </button>
              <button className="btn btn--primary" onClick={submitEdit}>
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}

      {payOpen && (
        <div className="modal" onClick={() => setPayOpen(false)}>
          <div className="modal__panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal__head">
              <div>
                <p className="eyebrow eyebrow--blue">Encaissement</p>
                <h3 className="modal__title">Encaisser un règlement</h3>
              </div>
              <button className="icon-btn" onClick={() => setPayOpen(false)} aria-label="Fermer">
                <Icon path={ICONS.close} />
              </button>
            </div>

            {payError && (
              <div className="alert alert--error mb-16" role="alert">
                <Icon path={ICONS.alert} size={18} />
                {payError}
              </div>
            )}

            <label className="field">
              <span className="label">Montant encaissé (TND)</span>
              <input
                className="input"
                type="number"
                min="0"
                step="0.001"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
              />
            </label>
            <p className="muted mt-8">Solde dû actuel : {fmt(patient.balance)} TND</p>

            <div className="modal__foot">
              <button className="btn btn--ghost" onClick={() => setPayOpen(false)}>
                Annuler
              </button>
              <button className="btn btn--primary" onClick={submitPay}>
                Encaisser
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
