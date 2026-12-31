import { useMemo, useState } from 'react'
import { useApp } from '../store/AppStore'
import type { DocType, DocumentItem } from '../store/AppStore'
import { ICONS, Icon } from '../components/Icon'
import './DocumentsPage.css'

const TODAY = '2027-01-01'

const TYPE_ORDER: DocType[] = ['ordonnance', 'radio', 'analyse', 'compte-rendu', 'devis', 'facture', 'autre']

const TYPE_LABEL: Record<DocType, string> = {
  ordonnance: 'Ordonnance',
  radio: 'Radiographie',
  analyse: 'Analyse',
  'compte-rendu': 'Compte rendu',
  devis: 'Devis',
  facture: 'Facture',
  autre: 'Autre'
}

type Accent = 'blue' | 'lime' | 'neutral'

const TYPE_META: Record<DocType, { icon: string; accent: Accent }> = {
  ordonnance: { icon: ICONS.pill, accent: 'blue' },
  radio: { icon: ICONS.activity, accent: 'blue' },
  analyse: { icon: ICONS.syringe, accent: 'blue' },
  'compte-rendu': { icon: ICONS.file, accent: 'neutral' },
  devis: { icon: ICONS.invoice, accent: 'neutral' },
  facture: { icon: ICONS.invoice, accent: 'lime' },
  autre: { icon: ICONS.file, accent: 'neutral' }
}

const ACCENT_TAG: Record<Accent, string> = {
  blue: 'tag--blue',
  lime: 'tag--lime',
  neutral: 'tag--neutral'
}

function frDate(iso: string) {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

export default function DocumentsPage() {
  const app = useApp()

  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<DocType | 'all'>('all')

  const [importOpen, setImportOpen] = useState(false)
  const [impPatient, setImpPatient] = useState('')
  const [impType, setImpType] = useState<DocType>('ordonnance')
  const [impName, setImpName] = useState('')
  const [impSize, setImpSize] = useState('')
  const [impError, setImpError] = useState('')

  const [preview, setPreview] = useState<DocumentItem | null>(null)
  const [toDelete, setToDelete] = useState<DocumentItem | null>(null)

  const counts = useMemo(() => {
    const base: Record<DocType, number> = {
      ordonnance: 0,
      radio: 0,
      analyse: 0,
      'compte-rendu': 0,
      devis: 0,
      facture: 0,
      autre: 0
    }
    for (const d of app.documents) base[d.type] += 1
    return base
  }, [app.documents])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return app.documents.filter((d) => {
      if (typeFilter !== 'all' && d.type !== typeFilter) return false
      if (!q) return true
      return d.name.toLowerCase().includes(q) || app.patientName(d.patientId).toLowerCase().includes(q)
    })
  }, [app.documents, app.patientName, query, typeFilter])

  const resetImport = () => {
    setImpPatient('')
    setImpType('ordonnance')
    setImpName('')
    setImpSize('')
    setImpError('')
  }

  const openImport = () => {
    resetImport()
    setImportOpen(true)
  }

  const submitImport = () => {
    if (!impPatient) {
      setImpError('Veuillez sélectionner un patient.')
      return
    }
    if (!impName.trim()) {
      setImpError('Veuillez saisir le nom du fichier.')
      return
    }
    app.addDocument({
      name: impName.trim(),
      type: impType,
      patientId: impPatient,
      date: TODAY,
      size: impSize.trim() || '512 Ko'
    })
    setImportOpen(false)
    resetImport()
  }

  return (
    <div className="container">
      <header className="page-head">
        <div>
          <p className="eyebrow eyebrow--blue">Archives du cabinet</p>
          <h1 className="display">Documents</h1>
          <p className="muted page-head__sub">
            Radiographies, analyses, ordonnances et comptes rendus, classés par patient.
          </p>
        </div>
        <div className="page-head__actions">
          <button
            className="btn btn--ghost"
            onClick={() => app.notify('Dossier créé', 'Un nouveau dossier de classement est prêt.')}
          >
            Nouveau dossier
          </button>
          <button className="btn btn--primary" onClick={openImport}>
            <Icon path={ICONS.upload} size={17} />
            Importer un document
          </button>
        </div>
      </header>

      <div
        className="docs__drop"
        role="button"
        tabIndex={0}
        onClick={openImport}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            openImport()
          }
        }}
      >
        <span className="docs__drop-icon">
          <Icon path={ICONS.upload} size={30} />
        </span>
        <div className="docs__drop-text">
          <span className="docs__drop-title">Glissez-déposez vos fichiers ici</span>
          <span className="muted">PDF, JPG, PNG — 20 Mo max</span>
        </div>
        <button
          className="btn btn--soft"
          onClick={(e) => {
            e.stopPropagation()
            openImport()
          }}
        >
          Parcourir
        </button>
      </div>

      <div className="docs__toolbar">
        <div className="search">
          <Icon path={ICONS.search} />
          <input
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un document ou un patient…"
            aria-label="Rechercher un document"
          />
        </div>
      </div>

      <div className="chips docs__chips">
        <button
          className={'chip' + (typeFilter === 'all' ? ' chip--active' : '')}
          onClick={() => setTypeFilter('all')}
        >
          Tous
          <span className="chip__count">{app.documents.length}</span>
        </button>
        {TYPE_ORDER.map((t) => (
          <button
            key={t}
            className={'chip' + (typeFilter === t ? ' chip--active' : '')}
            onClick={() => setTypeFilter(t)}
          >
            {TYPE_LABEL[t]}
            <span className="chip__count">{counts[t]}</span>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <div className="empty">
            <span className="empty__icon">
              <Icon path={ICONS.folder} size={26} />
            </span>
            <span className="empty__title">Aucun document</span>
            <span className="empty__text">
              Importez une radiographie, une analyse ou une ordonnance pour la retrouver ici, classée par patient.
            </span>
            <button className="btn btn--primary" onClick={openImport}>
              <Icon path={ICONS.upload} size={17} />
              Importer un document
            </button>
          </div>
        </div>
      ) : (
        <div className="docs__grid">
          {filtered.map((d) => {
            const meta = TYPE_META[d.type]
            const patient = app.patientById(d.patientId)
            return (
              <article key={d.id} className="card card--pad docs__card">
                <div className="docs__card-top">
                  <span className={'docs__badge docs__badge--' + meta.accent}>
                    <Icon path={meta.icon} size={20} />
                  </span>
                  <span className={'tag ' + ACCENT_TAG[meta.accent]}>{TYPE_LABEL[d.type]}</span>
                </div>

                <h3 className="docs__name" title={d.name}>
                  {d.name}
                </h3>

                <div className="cell-user docs__patient">
                  <span className="avatar avatar--sm">{patient ? patient.initials : '??'}</span>
                  <span className="cell-user__name">{app.patientName(d.patientId)}</span>
                </div>

                <footer className="docs__foot">
                  <span className="docs__meta">
                    {frDate(d.date)} · {d.size}
                  </span>
                  <div className="docs__actions">
                    <button className="btn btn--ghost btn--sm" onClick={() => setPreview(d)}>
                      Aperçu
                    </button>
                    <button className="icon-btn" aria-label="Supprimer le document" onClick={() => setToDelete(d)}>
                      <Icon path={ICONS.trash} size={17} />
                    </button>
                  </div>
                </footer>
              </article>
            )
          })}
        </div>
      )}

      {importOpen && (
        <div
          className="modal docs__modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setImportOpen(false)
          }}
        >
          <div className="modal__panel">
            <div className="modal__head">
              <div>
                <p className="eyebrow eyebrow--blue">Classement</p>
                <h2 className="modal__title">Importer un document</h2>
              </div>
              <button className="icon-btn" aria-label="Fermer" onClick={() => setImportOpen(false)}>
                <Icon path={ICONS.close} />
              </button>
            </div>

            <div className="modal__grid">
              <label className="field">
                <span className="label">Patient</span>
                <select
                  className="input"
                  value={impPatient}
                  onChange={(e) => {
                    setImpPatient(e.target.value)
                    if (impError) setImpError('')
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
                <span className="label">Type</span>
                <select className="input" value={impType} onChange={(e) => setImpType(e.target.value as DocType)}>
                  {TYPE_ORDER.map((t) => (
                    <option key={t} value={t}>
                      {TYPE_LABEL[t]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field span-2">
                <span className="label">Nom du fichier</span>
                <input
                  className="input"
                  value={impName}
                  onChange={(e) => {
                    setImpName(e.target.value)
                    if (impError) setImpError('')
                  }}
                  placeholder="Radiographie panoramique — Trabelsi.pdf"
                />
              </label>

              <label className="field span-2">
                <span className="label">Taille</span>
                <input
                  className="input"
                  value={impSize}
                  onChange={(e) => setImpSize(e.target.value)}
                  placeholder="1,2 Mo"
                />
              </label>
            </div>

            {impError && (
              <div className="alert alert--error mt-16" role="alert">
                <Icon path={ICONS.alert} size={18} />
                {impError}
              </div>
            )}

            <div className="modal__foot">
              <button className="btn btn--ghost" onClick={() => setImportOpen(false)}>
                Annuler
              </button>
              <button className="btn btn--primary" onClick={submitImport}>
                Importer
              </button>
            </div>
          </div>
        </div>
      )}

      {preview && (
        <div
          className="modal docs__modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreview(null)
          }}
        >
          <div className="modal__panel modal__panel--wide">
            <div className="modal__head">
              <h2 className="modal__title">{preview.name}</h2>
              <button className="icon-btn" aria-label="Fermer" onClick={() => setPreview(null)}>
                <Icon path={ICONS.close} />
              </button>
            </div>

            <div className="docs__preview">
              <span className="docs__preview-icon">
                <Icon path={TYPE_META[preview.type].icon} size={38} />
              </span>
              <span className="docs__preview-name">{preview.name}</span>
              <span className="docs__preview-caption">Aperçu — document de démonstration</span>
            </div>

            <div className="mt-24">
              <div className="kv">
                <span className="kv__k">Type</span>
                <span className="kv__v">{TYPE_LABEL[preview.type]}</span>
              </div>
              <div className="kv">
                <span className="kv__k">Patient</span>
                <span className="kv__v">{app.patientName(preview.patientId)}</span>
              </div>
              <div className="kv">
                <span className="kv__k">Date</span>
                <span className="kv__v">{frDate(preview.date)}</span>
              </div>
              <div className="kv">
                <span className="kv__k">Taille</span>
                <span className="kv__v">{preview.size}</span>
              </div>
            </div>

            <div className="modal__foot">
              <button className="btn btn--ghost" onClick={() => setPreview(null)}>
                Fermer
              </button>
              <button
                className="btn btn--ghost"
                onClick={() => app.notify('Impression lancée', "Le document part vers l'imprimante.")}
              >
                <Icon path={ICONS.print} size={16} />
                Imprimer
              </button>
              <button
                className="btn btn--primary"
                onClick={() => app.notify('Téléchargement', 'Le document a été téléchargé.')}
              >
                <Icon path={ICONS.download} size={16} />
                Télécharger
              </button>
            </div>
          </div>
        </div>
      )}

      {toDelete && (
        <div
          className="modal docs__modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setToDelete(null)
          }}
        >
          <div className="modal__panel">
            <div className="modal__head">
              <h2 className="modal__title">Supprimer le document</h2>
              <button className="icon-btn" aria-label="Fermer" onClick={() => setToDelete(null)}>
                <Icon path={ICONS.close} />
              </button>
            </div>

            <p className="muted docs__warn">
              « {toDelete.name} » sera retiré du dossier de {app.patientName(toDelete.patientId)}. Cette action est
              définitive.
            </p>

            <div className="modal__foot">
              <button className="btn btn--ghost" onClick={() => setToDelete(null)}>
                Annuler
              </button>
              <button
                className="btn btn--danger"
                onClick={() => {
                  app.removeDocument(toDelete.id)
                  setToDelete(null)
                }}
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
