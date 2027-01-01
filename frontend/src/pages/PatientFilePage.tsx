import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ageFromBirth, uid, useApp } from '../store/AppStore'
import type { Consultation, Gender, MediaItem, MediaKind, Vitals } from '../store/AppStore'
import { ICONS, Icon } from '../components/Icon'
import DateField from '../components/DateField'
import Odontogram from '../components/Odontogram'
import { money, shortDate, useT } from '../i18n'
import './PatientFilePage.css'

const TODAY = new Date().toISOString().slice(0, 10)

const EMPTY_VITALS: Vitals = { tension: '', poids: '', temp: '', pouls: '' }

const VITAL_LABEL: Record<keyof Vitals, string> = {
  tension: 'pf.tension',
  poids: 'pf.weight',
  temp: 'pf.temp',
  pouls: 'pf.pulse'
}

type T = (key: string, vars?: Record<string, string | number>) => string

type VisitForm = {
  date: string
  motif: string
  notes: string
  diagnosis: string
  vitals: Vitals
  actes: string
  media: MediaItem[]
  odontogram: Record<string, string>
  price: string
  paid: boolean
}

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

/* Type d'un média déduit de son nom ou de son type MIME. */
function kindOf(name: string, type = ''): MediaKind {
  const m = `${type} ${name}`.toLowerCase()
  if (/image|\.(png|jpe?g|gif|webp|bmp|svg)/.test(m)) return 'image'
  if (/video|\.(mp4|mov|webm|avi|mkv)/.test(m)) return 'video'
  if (/audio|\.(mp3|wav|ogg|m4a|aac)/.test(m)) return 'audio'
  return 'file'
}

/* Les cabinets dentaires affichent le schéma dentaire dans la visite. */
function isDental(specialty: string) {
  return /dent|odonto|orthodont|stomato|maxillo/i.test(specialty)
}

function hasValues(v: Vitals) {
  return Boolean(v.tension || v.poids || v.temp || v.pouls)
}

export default function PatientFilePage() {
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const app = useApp()
  const t = useT()
  const lang = app.lang

  const role = app.session?.role
  /* La secrétaire gère les coordonnées, les rendez-vous et les paiements,
     mais n'accède pas aux notes médicales. */
  const canMedical = role !== 'Secrétaire'
  const dental = isDental(app.cabinet.specialite)

  const patient = app.patientById(id)

  const consults = useMemo(
    () =>
      app.consultations
        .filter((c) => c.patientId === id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [app.consultations, id]
  )

  /* Visite en cours d'édition dans le formulaire. */
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<Consultation | null>(null)
  const [form, setForm] = useState<VisitForm | null>(null)
  const [formError, setFormError] = useState('')
  const [mediaUrl, setMediaUrl] = useState('')
  /* Compte rendu consulté en lecture. */
  const [viewing, setViewing] = useState<Consultation | null>(null)

  /* Modale patient + encaissement. */
  const [editOpen, setEditOpen] = useState(false)
  const [editForm, setEditForm] = useState<EditForm | null>(null)
  const [editError, setEditError] = useState('')
  const [payOpen, setPayOpen] = useState(false)
  const [payAmount, setPayAmount] = useState('')
  const [payError, setPayError] = useState('')

  const photosRef = useRef<HTMLInputElement>(null)
  const filesRef = useRef<HTMLInputElement>(null)

  if (!patient) {
    return (
      <div className="container">
        <div className="card">
          <div className="empty">
            <span className="empty__icon">
              <Icon path={ICONS.folder} size={26} />
            </span>
            <span className="empty__title">{t('pf.notFound.title')}</span>
            <span className="empty__text">{t('pf.notFound.text')}</span>
            <button className="btn btn--primary mt-8" onClick={() => navigate('/patients')}>
              {t('pf.notFound.back')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  const allergyOn =
    Boolean(patient.allergies) && patient.allergies !== 'Aucune' && patient.allergies !== 'None'

  const filesCount = consults.reduce((n, c) => n + c.media.length, 0)

  /* --------------------------- Visites --------------------------- */

  const setField = <K extends keyof VisitForm>(key: K, value: VisitForm[K]) =>
    setForm((f) => (f ? { ...f, [key]: value } : f))

  const setVital = (key: keyof Vitals, value: string) =>
    setForm((f) => (f ? { ...f, vitals: { ...f.vitals, [key]: value } } : f))

  const openEditor = (c: Consultation | null) => {
    setForm(
      c
        ? {
            date: c.date,
            motif: c.motif,
            notes: c.notes,
            diagnosis: c.diagnosis,
            vitals: { ...c.vitals },
            actes: c.actes.join(', '),
            media: [...c.media],
            odontogram: { ...c.odontogram },
            price: String(c.price),
            paid: c.paid
          }
        : {
            date: TODAY,
            motif: '',
            notes: '',
            diagnosis: '',
            vitals: { ...EMPTY_VITALS },
            actes: '',
            media: [],
            odontogram: {},
            price: '',
            paid: false
          }
    )
    setEditing(c)
    setFormError('')
    setMediaUrl('')
    setViewing(null)
    setEditorOpen(true)
  }

  const closeEditor = () => {
    setEditorOpen(false)
    setEditing(null)
    setForm(null)
    setFormError('')
    setMediaUrl('')
  }

  const removeMedia = (mid: string) =>
    setForm((f) => (f ? { ...f, media: f.media.filter((m) => m.id !== mid) } : f))

  const onPick = (files: FileList | null) => {
    if (!files) return
    Array.from(files).forEach((file) => {
      const reader = new FileReader()
      reader.onload = () => {
        const item: MediaItem = {
          id: uid('m'),
          kind: kindOf(file.name, file.type),
          url: String(reader.result),
          name: file.name
        }
        setForm((f) => (f ? { ...f, media: [...f.media, item] } : f))
      }
      reader.readAsDataURL(file)
    })
  }

  const addUrl = () => {
    const v = mediaUrl.trim()
    if (!v) return
    const name = v.split('?')[0].split('/').pop() || 'media'
    setForm((f) =>
      f ? { ...f, media: [...f.media, { id: uid('m'), kind: kindOf(v), url: v, name }] } : f
    )
    setMediaUrl('')
  }

  const submitVisit = () => {
    if (!form) return
    if (!form.motif.trim()) {
      setFormError(t('pf.motifRequired'))
      return
    }
    const payload = {
      patientId: patient.id,
      date: form.date,
      motif: form.motif.trim(),
      notes: form.notes.trim(),
      diagnosis: form.diagnosis.trim(),
      vitals: form.vitals,
      actes: form.actes
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
      media: form.media,
      odontogram: form.odontogram,
      price: Number(form.price) || 0,
      paid: form.paid
    }
    if (editing) app.updateConsultation(editing.id, payload)
    else app.addConsultation({ ...payload, author: app.session?.name ?? '' })
    closeEditor()
  }

  const deleteVisit = (cid: string) => {
    app.removeConsultation(cid)
    if (editing?.id === cid) closeEditor()
  }

  /* --------------------------- Patient --------------------------- */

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
      setEditError(t('edit.required'))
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
      setPayError(t('pay.invalid'))
      return
    }
    app.payBalance(patient.id, amount)
    setPayOpen(false)
    setPayAmount('')
    setPayError('')
  }

  return (
    <div className="container patfile">
      <button className="patfile__back" onClick={() => navigate('/patients')}>
        <Icon path={ICONS.chevronLeft} size={16} />
        {t('pf.back')}
      </button>

      <header className="patfile__hero">
        <span className="avatar avatar--lg avatar--blue">{patient.initials}</span>
        <div className="patfile__hero-main">
          <h1 className="display patfile__name">
            {patient.first} {patient.last}
          </h1>
          <p className="muted patfile__meta">
            {patient.age} {t('pf.years')} · {patient.gender === 'F' ? t('pf.female') : t('pf.male')} ·{' '}
            {patient.phone}
            {patient.mutuelle ? ` · ${patient.mutuelle}` : ''}
          </p>
        </div>
        <div className="patfile__actions">
          <button className="btn btn--ghost" onClick={openEdit}>
            <Icon path={ICONS.edit} size={17} />
            {t('pf.edit')}
          </button>
          {canMedical && (
            <button className="btn btn--primary" onClick={() => openEditor(null)}>
              <Icon path={ICONS.plus} size={17} />
              {t('pf.newVisit')}
            </button>
          )}
        </div>
      </header>

      {allergyOn && (
        <div className="alert alert--error patfile__allergy" role="alert">
          <Icon path={ICONS.alert} size={18} />
          <span>
            <strong>{t('pf.allergy')} :</strong> {patient.allergies}
          </span>
        </div>
      )}

      <div className="patfile__kpis">
        <div className="kpi">
          <span className="kpi__label">{t('pf.kpi.balance')}</span>
          <span className={'kpi__value' + (patient.balance > 0 ? ' kpi__value--coral' : '')}>
            {money(patient.balance, lang)}
          </span>
          {patient.balance > 0 && (
            <button className="btn btn--soft btn--sm patfile__encaisser" onClick={openPay}>
              <Icon path={ICONS.cash} size={15} />
              {t('pf.pay')}
            </button>
          )}
        </div>
        <div className="kpi">
          <span className="kpi__label">{t('pf.kpi.visits')}</span>
          <span className="kpi__value">{consults.length}</span>
        </div>
        <div className="kpi">
          <span className="kpi__label">{t('pf.kpi.lastVisit')}</span>
          <span className="kpi__value kpi__value--date">
            {consults[0] ? shortDate(consults[0].date) : t('pf.none')}
          </span>
        </div>
        <div className="kpi">
          <span className="kpi__label">{t('pf.kpi.files')}</span>
          <span className="kpi__value">{filesCount}</span>
        </div>
      </div>

      <div className="patfile__body">
        <aside className="patfile__aside">
          <section className="card card--pad">
            <div className="card__head">
              <div>
                <p className="eyebrow eyebrow--blue">{t('pf.identity')}</p>
                <h3 className="h3">{t('pf.contact')}</h3>
              </div>
            </div>
            <div className="kv">
              <span className="kv__k">{t('pf.birth')}</span>
              <span className="kv__v">{shortDate(patient.birth)}</span>
            </div>
            <div className="kv">
              <span className="kv__k">{t('pf.age')}</span>
              <span className="kv__v">
                {patient.age} {t('pf.years')}
              </span>
            </div>
            <div className="kv">
              <span className="kv__k">{t('pf.sex')}</span>
              <span className="kv__v">{patient.gender === 'F' ? t('pf.female') : t('pf.male')}</span>
            </div>
            <div className="kv">
              <span className="kv__k">{t('pf.phone')}</span>
              <span className="kv__v">{patient.phone || t('pf.none')}</span>
            </div>
            <div className="kv">
              <span className="kv__k">{t('pf.email')}</span>
              <span className="kv__v">{patient.email || t('pf.none')}</span>
            </div>
            <div className="kv">
              <span className="kv__k">{t('pf.address')}</span>
              <span className="kv__v">{patient.address || t('pf.none')}</span>
            </div>
            <div className="kv">
              <span className="kv__k">{t('pf.insurance')}</span>
              <span className="kv__v">{patient.mutuelle || t('pf.none')}</span>
            </div>
            <div className="kv">
              <span className="kv__k">{t('pf.createdAt')}</span>
              <span className="kv__v">{shortDate(patient.createdAt)}</span>
            </div>
          </section>

          <section className={'card card--pad patfile__allergy-card' + (allergyOn ? ' is-on' : '')}>
            <p className={'eyebrow' + (allergyOn ? ' patfile__eyebrow-coral' : '')}>
              {t('pf.allergy')}
            </p>
            <p className={allergyOn ? 'patfile__allergy-text' : 'muted'}>
              {allergyOn ? patient.allergies : t('pf.allergyNone')}
            </p>
          </section>
        </aside>

        <section className="patfile__main">
          {canMedical ? (
            <>
              <div className="patfile__main-head">
                <div>
                  <p className="eyebrow eyebrow--blue">{t('pf.visitHistory')}</p>
                  <h2 className="h2">{t('pf.count', { n: consults.length })}</h2>
                </div>
                <button className="btn btn--soft btn--sm" onClick={() => openEditor(null)}>
                  <Icon path={ICONS.plus} size={15} />
                  {t('pf.newVisit')}
                </button>
              </div>

              {consults.length === 0 ? (
                <div className="card">
                  <div className="empty">
                    <span className="empty__icon">
                      <Icon path={ICONS.stethoscope} size={26} />
                    </span>
                    <span className="empty__title">{t('pf.noVisits')}</span>
                    <span className="empty__text">{t('pf.noVisitsText')}</span>
                    <button className="btn btn--primary mt-8" onClick={() => openEditor(null)}>
                      {t('pf.newVisit')}
                    </button>
                  </div>
                </div>
              ) : (
                <ol className="timeline">
                  {consults.map((c) => {
                    const audios = c.media.filter((m) => m.kind === 'audio').length
                    const teeth = Object.keys(c.odontogram).length
                    return (
                      <li key={c.id} className="visit">
                        <span className="visit__dot" aria-hidden="true" />
                        <article className="visit__card">
                          <button
                            type="button"
                            className="visit__main"
                            onClick={() => setViewing(c)}
                          >
                            <div className="visit__top">
                              <span className="visit__date">{shortDate(c.date)}</span>
                              <span className={'tag ' + (c.paid ? 'tag--lime' : 'tag--coral')}>
                                {c.paid ? t('pf.paid') : t('pf.unpaid')}
                              </span>
                            </div>
                            <h3 className="visit__motif">{c.motif}</h3>
                            {c.author && (
                              <p className="visit__author">
                                {t('pf.by')} {c.author}
                              </p>
                            )}
                            {c.diagnosis && (
                              <p className="visit__diag">
                                <strong>{t('pf.diagnosis')} :</strong> {c.diagnosis}
                              </p>
                            )}
                            {c.notes && <p className="visit__notes">{c.notes}</p>}
                            {c.actes.length > 0 && (
                              <div className="visit__actes">
                                {c.actes.map((a) => (
                                  <span key={a} className="tag tag--blue">
                                    {a}
                                  </span>
                                ))}
                              </div>
                            )}
                            <div className="visit__badges">
                              {c.media.length > 0 && (
                                <span className="visit__badge">
                                  <Icon path={ICONS.image} size={13} />
                                  {c.media.length}
                                </span>
                              )}
                              {audios > 0 && (
                                <span className="visit__badge">
                                  <Icon path={ICONS.mic} size={13} />
                                  {audios}
                                </span>
                              )}
                              {dental && teeth > 0 && (
                                <span className="visit__badge">
                                  <Icon path={ICONS.tooth} size={13} />
                                  {teeth}
                                </span>
                              )}
                              <span className="visit__open">
                                {t('pf.viewVisit')}
                                <Icon path={ICONS.chevronRight} size={15} />
                              </span>
                            </div>
                          </button>
                          <div className="visit__foot">
                            <span className="visit__price">{money(c.price, lang)}</span>
                            <div className="visit__foot-actions">
                              <button
                                className="btn btn--ghost btn--sm"
                                onClick={() => app.setConsultationPaid(c.id, !c.paid)}
                              >
                                <Icon path={c.paid ? ICONS.close : ICONS.check} size={15} />
                                {c.paid ? t('pf.markUnpaid') : t('pf.markPaid')}
                              </button>
                              <button className="btn btn--soft btn--sm" onClick={() => openEditor(c)}>
                                <Icon path={ICONS.edit} size={15} />
                                {t('pf.edit')}
                              </button>
                              <button
                                className="icon-btn"
                                onClick={() => deleteVisit(c.id)}
                                aria-label={t('pf.delete')}
                              >
                                <Icon path={ICONS.trash} size={16} />
                              </button>
                            </div>
                          </div>
                        </article>
                      </li>
                    )
                  })}
                </ol>
              )}
            </>
          ) : (
            <>
              <div className="alert alert--info patfile__restricted" role="status">
                <Icon path={ICONS.lock} size={18} />
                <span>
                  <strong>{t('pf.restricted.title')}</strong> — {t('pf.restricted.text')}
                </span>
              </div>

              <div className="patfile__main-head">
                <div>
                  <p className="eyebrow eyebrow--blue">{t('pf.paymentsTitle')}</p>
                  <h2 className="h2">{t('pf.count', { n: consults.length })}</h2>
                </div>
              </div>

              {consults.length === 0 ? (
                <div className="card">
                  <div className="empty">
                    <span className="empty__icon">
                      <Icon path={ICONS.invoice} size={26} />
                    </span>
                    <span className="empty__title">{t('pf.noInvoices')}</span>
                    <span className="empty__text">{t('pf.noInvoicesText')}</span>
                  </div>
                </div>
              ) : (
                <div className="card card--pad">
                  <div className="paylist">
                    {consults.map((c) => (
                      <div key={c.id} className="paylist__row">
                        <div className="paylist__info">
                          <span className="paylist__date">{shortDate(c.date)}</span>
                          <span className="muted paylist__sub">{t('pf.tab.visits')}</span>
                        </div>
                        <span className="paylist__price">{money(c.price, lang)}</span>
                        <button
                          className={'tag ' + (c.paid ? 'tag--lime' : 'tag--coral')}
                          onClick={() => app.setConsultationPaid(c.id, !c.paid)}
                        >
                          {c.paid ? t('pf.paid') : t('pf.unpaid')}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {viewing && (
        <div className="modal" onClick={() => setViewing(null)}>
          <div className="modal__panel modal__panel--wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal__head">
              <div>
                <p className="eyebrow eyebrow--blue">
                  {shortDate(viewing.date)}
                  {viewing.author ? ` · ${t('pf.by')} ${viewing.author}` : ''}
                </p>
                <h3 className="modal__title">{viewing.motif}</h3>
              </div>
              <button className="icon-btn" onClick={() => setViewing(null)} aria-label={t('pf.close')}>
                <Icon path={ICONS.close} />
              </button>
            </div>

            <div className="visit__status">
              <span className={'tag ' + (viewing.paid ? 'tag--lime' : 'tag--coral')}>
                {viewing.paid ? t('pf.paid') : t('pf.unpaid')}
              </span>
              <span className="visit__price">{money(viewing.price, lang)}</span>
              <button
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  app.setConsultationPaid(viewing.id, !viewing.paid)
                  setViewing({ ...viewing, paid: !viewing.paid })
                }}
              >
                <Icon path={viewing.paid ? ICONS.close : ICONS.check} size={15} />
                {viewing.paid ? t('pf.markUnpaid') : t('pf.markPaid')}
              </button>
            </div>

            {hasValues(viewing.vitals) && (
              <div className="patfile__note-block">
                <p className="eyebrow">{t('pf.vitals')}</p>
                <div className="patfile__vitals">
                  {(Object.keys(VITAL_LABEL) as (keyof Vitals)[]).map((k) =>
                    viewing.vitals[k] ? (
                      <div className="kv" key={k}>
                        <span className="kv__k">{t(VITAL_LABEL[k])}</span>
                        <span className="kv__v">{viewing.vitals[k]}</span>
                      </div>
                    ) : null
                  )}
                </div>
              </div>
            )}

            {viewing.diagnosis && (
              <div className="patfile__note-block">
                <p className="eyebrow">{t('pf.diagnosis')}</p>
                <p className="patfile__note-text">{viewing.diagnosis}</p>
              </div>
            )}

            <div className="patfile__note-block">
              <p className="eyebrow">{t('pf.notes')}</p>
              <p className="patfile__note-text">{viewing.notes || t('pf.noNotes')}</p>
            </div>

            {viewing.actes.length > 0 && (
              <div className="patfile__note-block">
                <p className="eyebrow">{t('pf.actes')}</p>
                <div className="visit__actes">
                  {viewing.actes.map((a) => (
                    <span key={a} className="tag tag--blue">
                      {a}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {dental && Object.keys(viewing.odontogram).length > 0 && (
              <div className="patfile__note-block">
                <p className="eyebrow">{t('pf.odontogram')}</p>
                <Odontogram
                  value={viewing.odontogram}
                  onChange={() => undefined}
                  label={t}
                  readOnly
                />
              </div>
            )}

            {viewing.media.length > 0 && (
              <div className="patfile__note-block">
                <MediaGrid items={viewing.media} t={t} />
              </div>
            )}

            <div className="modal__foot">
              <button className="btn btn--ghost" onClick={() => setViewing(null)}>
                {t('pf.close')}
              </button>
              <button className="btn btn--primary" onClick={() => openEditor(viewing)}>
                <Icon path={ICONS.edit} size={17} />
                {t('pf.editVisit')}
              </button>
            </div>
          </div>
        </div>
      )}

      {editorOpen && form && (
        <div className="modal" onClick={closeEditor}>
          <div className="modal__panel modal__panel--wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal__head">
              <div>
                <p className="eyebrow eyebrow--blue">
                  {patient.first} {patient.last}
                </p>
                <h3 className="modal__title">{editing ? t('pf.editVisit') : t('pf.addVisit')}</h3>
              </div>
              <button className="icon-btn" onClick={closeEditor} aria-label={t('pf.close')}>
                <Icon path={ICONS.close} />
              </button>
            </div>

            {formError && (
              <div className="alert alert--error mb-16" role="alert">
                <Icon path={ICONS.alert} size={18} />
                {formError}
              </div>
            )}

            <div className="modal__grid">
              <div className="field">
                <span className="label">{t('pf.date')}</span>
                <DateField
                  value={form.date}
                  onChange={(iso) => setField('date', iso)}
                  ariaLabel={t('pf.date')}
                />
              </div>
              <label className="field">
                <span className="label">{t('pf.motif')}</span>
                <input
                  className="input"
                  value={form.motif}
                  placeholder={t('pf.motifPlaceholder')}
                  onChange={(e) => setField('motif', e.target.value)}
                />
              </label>
              <label className="field span-2">
                <span className="label">{t('pf.diagnosis')}</span>
                <input
                  className="input"
                  value={form.diagnosis}
                  placeholder={t('pf.diagnosisPlaceholder')}
                  onChange={(e) => setField('diagnosis', e.target.value)}
                />
              </label>
              <label className="field span-2">
                <span className="label">{t('pf.notes')}</span>
                <textarea
                  className="input"
                  value={form.notes}
                  placeholder={t('pf.notesPlaceholder')}
                  onChange={(e) => setField('notes', e.target.value)}
                />
              </label>
            </div>

            <p className="eyebrow patfile__editor-sec">{t('pf.vitals')}</p>
            <div className="modal__grid">
              {(Object.keys(VITAL_LABEL) as (keyof Vitals)[]).map((k) => (
                <label className="field" key={k}>
                  <span className="label">{t(VITAL_LABEL[k])}</span>
                  <input
                    className="input"
                    value={form.vitals[k]}
                    onChange={(e) => setVital(k, e.target.value)}
                  />
                </label>
              ))}
            </div>

            <p className="eyebrow patfile__editor-sec">{t('pf.actes')}</p>
            <label className="field">
              <input
                className="input"
                value={form.actes}
                placeholder={t('pf.actesPlaceholder')}
                onChange={(e) => setField('actes', e.target.value)}
              />
            </label>

            {dental && (
              <>
                <p className="eyebrow patfile__editor-sec">{t('pf.odontogram')}</p>
                <Odontogram
                  value={form.odontogram}
                  onChange={(next) => setField('odontogram', next)}
                  label={t}
                />
              </>
            )}

            <p className="eyebrow patfile__editor-sec">{t('pf.voiceNotes')}</p>
            <p className="muted patfile__editor-hint">{t('pf.voiceHint')}</p>
            <VoiceRecorder
              t={t}
              onDone={(m) => setForm((f) => (f ? { ...f, media: [...f.media, m] } : f))}
            />
            <MediaGrid
              items={form.media.filter((m) => m.kind === 'audio')}
              t={t}
              onRemove={removeMedia}
            />

            <p className="eyebrow patfile__editor-sec">{t('pf.media')}</p>
            <div className="patfile__picker">
              <button type="button" className="btn btn--soft" onClick={() => photosRef.current?.click()}>
                <Icon path={ICONS.image} size={16} />
                {t('pf.addMedia')}
              </button>
              <input
                ref={photosRef}
                type="file"
                accept="image/*,video/*"
                multiple
                hidden
                onChange={(e) => {
                  onPick(e.target.files)
                  e.target.value = ''
                }}
              />
              <div className="patfile__url">
                <input
                  className="input"
                  value={mediaUrl}
                  placeholder={t('pf.urlPlaceholder')}
                  onChange={(e) => setMediaUrl(e.target.value)}
                />
                <button type="button" className="btn btn--ghost" onClick={addUrl}>
                  {t('pf.add')}
                </button>
              </div>
            </div>
            <MediaGrid
              items={form.media.filter((m) => m.kind === 'image' || m.kind === 'video')}
              t={t}
              onRemove={removeMedia}
            />

            <p className="eyebrow patfile__editor-sec">{t('pf.attachments')}</p>
            <div className="patfile__picker">
              <button type="button" className="btn btn--soft" onClick={() => filesRef.current?.click()}>
                <Icon path={ICONS.upload} size={16} />
                {t('pf.addFiles')}
              </button>
              <input
                ref={filesRef}
                type="file"
                multiple
                hidden
                onChange={(e) => {
                  onPick(e.target.files)
                  e.target.value = ''
                }}
              />
            </div>
            <MediaGrid
              items={form.media.filter((m) => m.kind === 'file')}
              t={t}
              onRemove={removeMedia}
            />

            <p className="eyebrow patfile__editor-sec">{t('pf.price')}</p>
            <div className="patfile__price-row">
              <input
                className="input"
                type="number"
                min="0"
                step="0.001"
                value={form.price}
                onChange={(e) => setField('price', e.target.value)}
              />
              <button
                type="button"
                className={'switch' + (form.paid ? ' switch--on' : '')}
                onClick={() => setField('paid', !form.paid)}
                aria-pressed={form.paid}
                aria-label={t('pf.paidSwitch')}
              />
              <span className="patfile__price-label">{t('pf.paidSwitch')}</span>
            </div>

            <div className="modal__foot">
              {editing && (
                <button className="btn btn--danger patfile__delete" onClick={() => deleteVisit(editing.id)}>
                  <Icon path={ICONS.trash} size={16} />
                  {t('pf.delete')}
                </button>
              )}
              <button className="btn btn--ghost" onClick={closeEditor}>
                {t('pf.cancel')}
              </button>
              <button className="btn btn--primary" onClick={submitVisit}>
                {t('pf.save')}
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
                <p className="eyebrow eyebrow--blue">{t('pf.edit')}</p>
                <h3 className="modal__title">{t('edit.title')}</h3>
              </div>
              <button className="icon-btn" onClick={() => setEditOpen(false)} aria-label={t('pf.close')}>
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
                <span className="label">{t('edit.first')} *</span>
                <input
                  className="input"
                  value={editForm.first}
                  onChange={(e) => setEdit('first', e.target.value)}
                />
              </label>
              <label className="field">
                <span className="label">{t('edit.last')} *</span>
                <input
                  className="input"
                  value={editForm.last}
                  onChange={(e) => setEdit('last', e.target.value)}
                />
              </label>
              <label className="field">
                <span className="label">{t('pf.phone')} *</span>
                <input
                  className="input"
                  value={editForm.phone}
                  onChange={(e) => setEdit('phone', e.target.value)}
                />
              </label>
              <label className="field">
                <span className="label">{t('pf.email')}</span>
                <input
                  className="input"
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEdit('email', e.target.value)}
                />
              </label>
              <div className="field">
                <span className="label">{t('pf.birth')}</span>
                <DateField
                  value={editForm.birth}
                  onChange={(iso) => setEdit('birth', iso)}
                  ariaLabel={t('pf.birth')}
                />
              </div>
              <label className="field">
                <span className="label">{t('pf.age')}</span>
                <input
                  className="input input--readonly"
                  value={editForm.birth ? `${ageFromBirth(editForm.birth)} ${t('pf.years')}` : ''}
                  readOnly
                  tabIndex={-1}
                />
              </label>
              <label className="field">
                <span className="label">{t('pf.sex')}</span>
                <select
                  className="input"
                  value={editForm.gender}
                  onChange={(e) => setEdit('gender', e.target.value as Gender)}
                >
                  <option value="F">{t('pf.female')}</option>
                  <option value="M">{t('pf.male')}</option>
                </select>
              </label>
              <label className="field">
                <span className="label">{t('pf.insurance')}</span>
                <input
                  className="input"
                  value={editForm.mutuelle}
                  onChange={(e) => setEdit('mutuelle', e.target.value)}
                />
              </label>
              <label className="field span-2">
                <span className="label">{t('pf.address')}</span>
                <input
                  className="input"
                  value={editForm.address}
                  onChange={(e) => setEdit('address', e.target.value)}
                />
              </label>
              <label className="field">
                <span className="label">{t('pf.allergy')}</span>
                <input
                  className="input"
                  placeholder={t('edit.allergiesPlaceholder')}
                  value={editForm.allergies}
                  onChange={(e) => setEdit('allergies', e.target.value)}
                />
              </label>
              <label className="field">
                <span className="label">{t('edit.balance')}</span>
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
                {t('pf.cancel')}
              </button>
              <button className="btn btn--primary" onClick={submitEdit}>
                {t('pf.save')}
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
                <p className="eyebrow eyebrow--blue">{t('pf.pay')}</p>
                <h3 className="modal__title">{t('pay.title')}</h3>
              </div>
              <button className="icon-btn" onClick={() => setPayOpen(false)} aria-label={t('pf.close')}>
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
              <span className="label">{t('pay.amount')}</span>
              <input
                className="input"
                type="number"
                min="0"
                step="0.001"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
              />
            </label>
            <p className="muted mt-8">
              {t('pay.current')} : {money(patient.balance, lang)}
            </p>

            <div className="modal__foot">
              <button className="btn btn--ghost" onClick={() => setPayOpen(false)}>
                {t('pf.cancel')}
              </button>
              <button className="btn btn--primary" onClick={submitPay}>
                {t('pf.pay')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Médias d'une visite : photos, vidéos, notes vocales, fichiers      */
/* ------------------------------------------------------------------ */

type MediaGridProps = {
  items: MediaItem[]
  t: T
  onRemove?: (id: string) => void
}

function MediaGrid({ items, t, onRemove }: MediaGridProps) {
  if (items.length === 0) return null
  const visuals = items.filter((m) => m.kind === 'image' || m.kind === 'video')
  const audios = items.filter((m) => m.kind === 'audio')
  const files = items.filter((m) => m.kind === 'file')

  return (
    <>
      {visuals.length > 0 && (
        <div className="patfile__media-grid">
          {visuals.map((m) => (
            <figure key={m.id} className="patfile__media">
              {m.kind === 'video' ? (
                <video src={m.url} controls preload="metadata" />
              ) : (
                <a href={m.url} target="_blank" rel="noreferrer">
                  <img src={m.url} alt={m.name} />
                </a>
              )}
              <figcaption title={m.name}>{m.name}</figcaption>
              {onRemove && (
                <button
                  type="button"
                  className="patfile__media-x"
                  onClick={() => onRemove(m.id)}
                  aria-label={t('pf.remove')}
                >
                  <Icon path={ICONS.close} size={13} />
                </button>
              )}
            </figure>
          ))}
        </div>
      )}

      {audios.length > 0 && (
        <div className="patfile__audios">
          {audios.map((m) => (
            <div key={m.id} className="patfile__audio">
              <span className="patfile__audio-ic">
                <Icon path={ICONS.mic} size={16} />
              </span>
              <audio src={m.url} controls preload="metadata" />
              {onRemove && (
                <button
                  type="button"
                  className="icon-btn patfile__media-remove"
                  onClick={() => onRemove(m.id)}
                  aria-label={t('pf.remove')}
                >
                  <Icon path={ICONS.trash} size={15} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {files.length > 0 && (
        <div className="patfile__files">
          {files.map((m) => (
            <div key={m.id} className="patfile__file">
              <span className="patfile__file-ic">
                <Icon path={ICONS.file} size={16} />
              </span>
              <span className="patfile__file-name" title={m.name}>
                {m.name}
              </span>
              <a
                className="icon-btn"
                href={m.url}
                download={m.name}
                aria-label={t('pf.download')}
              >
                <Icon path={ICONS.download} size={15} />
              </a>
              {onRemove && (
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onRemove(m.id)}
                  aria-label={t('pf.remove')}
                >
                  <Icon path={ICONS.trash} size={15} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/*  Enregistrement d'une note vocale (MediaRecorder)                   */
/* ------------------------------------------------------------------ */

function VoiceRecorder({ onDone, t }: { onDone: (m: MediaItem) => void; t: T }) {
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState('')
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    if (!recording) return
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => window.clearInterval(timer)
  }, [recording])

  useEffect(
    () => () => {
      if (recorderRef.current && recorderRef.current.state === 'recording') recorderRef.current.stop()
      streamRef.current?.getTracks().forEach((track) => track.stop())
    },
    []
  )

  const start = async () => {
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const rec = new MediaRecorder(stream)
      chunksRef.current = []
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' })
        const reader = new FileReader()
        reader.onload = () =>
          onDone({
            id: uid('m'),
            kind: 'audio',
            url: String(reader.result),
            name: `note-vocale-${Date.now()}.webm`
          })
        reader.readAsDataURL(blob)
        stream.getTracks().forEach((track) => track.stop())
        streamRef.current = null
      }
      rec.start()
      recorderRef.current = rec
      setSeconds(0)
      setRecording(true)
    } catch {
      setError(t('pf.micDenied'))
    }
  }

  const stop = () => {
    recorderRef.current?.stop()
    recorderRef.current = null
    setRecording(false)
  }

  const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

  return (
    <div className="rec">
      {recording ? (
        <button type="button" className="btn btn--danger" onClick={stop}>
          <Icon path={ICONS.stop} size={16} />
          {t('pf.stop')} · {clock}
        </button>
      ) : (
        <button type="button" className="btn btn--soft" onClick={start}>
          <Icon path={ICONS.mic} size={16} />
          {t('pf.record')}
        </button>
      )}
      {error && <span className="rec__error">{error}</span>}
    </div>
  )
}
