import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp, fmt, ageFromBirth } from '../store/AppStore'
import type { Gender, Patient } from '../store/AppStore'
import { ICONS, Icon } from '../components/Icon'
import DateField from '../components/DateField'
import './PatientsPage.css'

type Filter = 'all' | 'due' | 'allergies' | 'new'

type FormState = {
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

const EMPTY_FORM: FormState = {
  first: '',
  last: '',
  phone: '',
  email: '',
  birth: '',
  gender: 'F',
  address: '',
  mutuelle: '',
  allergies: '',
  balance: ''
}

const TODAY = '2027-01-01'

function dmy(iso: string) {
  if (!iso) return '—'
  const parts = iso.split('-')
  if (parts.length !== 3) return iso
  return `${parts[2]}/${parts[1]}/${parts[0]}`
}

function isNewPatient(createdAt: string) {
  if (!createdAt) return false
  const limit = new Date(TODAY)
  limit.setDate(limit.getDate() - 30)
  return createdAt >= limit.toISOString().slice(0, 10)
}

export default function PatientsPage() {
  const app = useApp()
  const navigate = useNavigate()

  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Patient | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [error, setError] = useState('')
  const [toDelete, setToDelete] = useState<Patient | null>(null)

  const total = app.patients.length
  const dueList = app.patients.filter((p) => p.balance > 0)
  const dueSum = dueList.reduce((sum, p) => sum + p.balance, 0)
  const allergyCount = app.patients.filter((p) => p.allergies && p.allergies !== 'Aucune').length
  const newCount = app.patients.filter((p) => isNewPatient(p.createdAt)).length

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return app.patients.filter((p) => {
      if (filter === 'due' && p.balance <= 0) return false
      if (filter === 'allergies' && (!p.allergies || p.allergies === 'Aucune')) return false
      if (filter === 'new' && !isNewPatient(p.createdAt)) return false
      if (!q) return true
      return (
        p.first.toLowerCase().includes(q) ||
        p.last.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q)
      )
    })
  }, [app.patients, query, filter])

  const chips: { id: Filter; label: string; count: number }[] = [
    { id: 'all', label: 'Tous', count: total },
    { id: 'due', label: 'Solde dû', count: dueList.length },
    { id: 'allergies', label: 'Allergies', count: allergyCount },
    { id: 'new', label: 'Nouveaux', count: newCount }
  ]

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  const openAdd = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setError('')
    setModalOpen(true)
  }

  const openEdit = (p: Patient) => {
    setEditing(p)
    setForm({
      first: p.first,
      last: p.last,
      phone: p.phone,
      email: p.email,
      birth: p.birth,
      gender: p.gender,
      address: p.address,
      mutuelle: p.mutuelle,
      allergies: p.allergies,
      balance: String(p.balance)
    })
    setError('')
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setEditing(null)
    setError('')
  }

  const submit = () => {
    if (!form.first.trim() || !form.last.trim() || !form.phone.trim()) {
      setError('Le prénom, le nom et le téléphone sont obligatoires.')
      return
    }
    const base = {
      first: form.first.trim(),
      last: form.last.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      birth: form.birth,
      age: form.birth ? ageFromBirth(form.birth) : 0,
      gender: form.gender,
      address: form.address.trim(),
      mutuelle: form.mutuelle.trim(),
      allergies: form.allergies.trim() || 'Aucune',
      balance: Number(form.balance) || 0
    }
    if (editing) {
      app.updatePatient(editing.id, base)
    } else {
      app.addPatient({ ...base, lastVisit: '' })
    }
    closeModal()
  }

  const resetFilters = () => {
    setQuery('')
    setFilter('all')
  }

  return (
    <div className="container">
      <header className="page-head">
        <div>
          <p className="eyebrow eyebrow--blue">Fichier patients</p>
          <h1 className="display">Patients</h1>
          <p className="muted page-head__sub">
            Recherchez, filtrez et gérez les dossiers de vos patients.
          </p>
        </div>
        <div className="page-head__actions">
          <button
            className="btn btn--ghost"
            onClick={() => app.notify('Export lancé', 'Le fichier patients sera téléchargé.')}
          >
            <Icon path={ICONS.download} size={17} />
            Exporter
          </button>
          <button className="btn btn--primary" onClick={openAdd}>
            <Icon path={ICONS.plus} size={17} />
            Nouveau patient
          </button>
        </div>
      </header>

      <div className="patients__stats">
        <div className="pstat">
          <span className="pstat__v">{total}</span>
          <span className="pstat__l">Patients au fichier</span>
        </div>
        <div className="pstat">
          <span className="pstat__v pstat__v--coral">{dueList.length}</span>
          <span className="pstat__l">Soldes à recouvrer</span>
        </div>
        <div className="pstat">
          <span className="pstat__v">
            {fmt(dueSum)} <small>TND</small>
          </span>
          <span className="pstat__l">Total des impayés</span>
        </div>
        <div className="pstat">
          <span className="pstat__v">{allergyCount}</span>
          <span className="pstat__l">Patients allergiques</span>
        </div>
      </div>

      <div className="patients__toolbar">
        <div className="search">
          <Icon path={ICONS.search} />
          <input
            className="input"
            placeholder="Rechercher un patient, un téléphone, un email…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="chips">
          {chips.map((c) => (
            <button
              key={c.id}
              className={'chip' + (filter === c.id ? ' chip--active' : '')}
              onClick={() => setFilter(c.id)}
            >
              {c.label}
              <span className="chip__count">{c.count}</span>
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <div className="empty">
            <span className="empty__icon">
              <Icon path={ICONS.users} size={26} />
            </span>
            <span className="empty__title">Aucun patient trouvé</span>
            <span className="empty__text">
              Aucun dossier ne correspond à votre recherche. Réinitialisez les filtres pour tout afficher.
            </span>
            <button className="btn btn--ghost btn--sm mt-8" onClick={resetFilters}>
              Réinitialiser les filtres
            </button>
          </div>
        </div>
      ) : (
        <div className="card patients__tablecard">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Âge / sexe</th>
                  <th>Téléphone</th>
                  <th>Dernière visite</th>
                  <th className="text-right">Solde</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="cell-user">
                        <span className="avatar avatar--blue">{p.initials}</span>
                        <div className="patients__cell">
                          <button className="patients__name" onClick={() => navigate('/patients/' + p.id)}>
                            {p.first} {p.last}
                          </button>
                          <span className="cell-user__meta">{p.email}</span>
                        </div>
                      </div>
                    </td>
                    <td className="nowrap">
                      {p.age} ans · {p.gender === 'F' ? 'Femme' : 'Homme'}
                    </td>
                    <td className="table__num">{p.phone}</td>
                    <td className="table__num">{dmy(p.lastVisit)}</td>
                    <td className="text-right">
                      {p.balance > 0 ? (
                        <span className="tag tag--coral">{fmt(p.balance)} TND</span>
                      ) : (
                        <span className="tag tag--lime">À jour</span>
                      )}
                    </td>
                    <td>
                      <div className="table__actions">
                        <button
                          className="icon-btn"
                          onClick={() => navigate('/patients/' + p.id)}
                          aria-label="Voir le dossier"
                        >
                          <Icon path={ICONS.eye} />
                        </button>
                        <button className="icon-btn" onClick={() => openEdit(p)} aria-label="Modifier">
                          <Icon path={ICONS.edit} />
                        </button>
                        <button className="icon-btn" onClick={() => setToDelete(p)} aria-label="Supprimer">
                          <Icon path={ICONS.trash} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="modal" onClick={closeModal}>
          <div className="modal__panel modal__panel--wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal__head">
              <div>
                <p className="eyebrow eyebrow--blue">{editing ? 'Modifier' : 'Nouveau'}</p>
                <h3 className="modal__title">{editing ? 'Modifier le patient' : 'Nouveau patient'}</h3>
              </div>
              <button className="icon-btn" onClick={closeModal} aria-label="Fermer">
                <Icon path={ICONS.close} />
              </button>
            </div>

            {error && (
              <div className="alert alert--error mb-16" role="alert">
                <Icon path={ICONS.alert} size={18} />
                {error}
              </div>
            )}

            <div className="modal__grid">
              <label className="field">
                <span className="label">Prénom *</span>
                <input className="input" value={form.first} onChange={(e) => set('first', e.target.value)} />
              </label>
              <label className="field">
                <span className="label">Nom *</span>
                <input className="input" value={form.last} onChange={(e) => set('last', e.target.value)} />
              </label>
              <label className="field">
                <span className="label">Téléphone *</span>
                <input className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
              </label>
              <label className="field">
                <span className="label">Email</span>
                <input
                  className="input"
                  type="email"
                  value={form.email}
                  onChange={(e) => set('email', e.target.value)}
                />
              </label>
              <div className="field">
                <span className="label">Date de naissance</span>
                <DateField
                  value={form.birth}
                  onChange={(iso) => set('birth', iso)}
                  ariaLabel="Date de naissance"
                />
              </div>
              <label className="field">
                <span className="label">Âge</span>
                <input
                  className="input input--readonly"
                  value={form.birth ? `${ageFromBirth(form.birth)} ans` : ''}
                  placeholder="Calculé automatiquement"
                  readOnly
                  tabIndex={-1}
                />
              </label>
              <label className="field">
                <span className="label">Sexe</span>
                <select
                  className="input"
                  value={form.gender}
                  onChange={(e) => set('gender', e.target.value as Gender)}
                >
                  <option value="F">Femme</option>
                  <option value="M">Homme</option>
                </select>
              </label>
              <label className="field">
                <span className="label">Mutuelle</span>
                <input
                  className="input"
                  value={form.mutuelle}
                  onChange={(e) => set('mutuelle', e.target.value)}
                />
              </label>
              <label className="field span-2">
                <span className="label">Adresse</span>
                <input
                  className="input"
                  value={form.address}
                  onChange={(e) => set('address', e.target.value)}
                />
              </label>
              <label className="field">
                <span className="label">Allergies</span>
                <input
                  className="input"
                  placeholder="Aucune"
                  value={form.allergies}
                  onChange={(e) => set('allergies', e.target.value)}
                />
              </label>
              <label className="field">
                <span className="label">{editing ? 'Solde dû' : 'Solde initial'}</span>
                <input
                  className="input"
                  type="number"
                  min="0"
                  value={form.balance}
                  onChange={(e) => set('balance', e.target.value)}
                />
              </label>
            </div>

            <div className="modal__foot">
              <button className="btn btn--ghost" onClick={closeModal}>
                Annuler
              </button>
              <button className="btn btn--primary" onClick={submit}>
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}

      {toDelete && (
        <div className="modal" onClick={() => setToDelete(null)}>
          <div className="modal__panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal__head">
              <div>
                <p className="eyebrow eyebrow--blue">Suppression</p>
                <h3 className="modal__title">Supprimer le patient</h3>
              </div>
              <button className="icon-btn" onClick={() => setToDelete(null)} aria-label="Fermer">
                <Icon path={ICONS.close} />
              </button>
            </div>
            <p className="muted">
              Le dossier de{' '}
              <strong>
                {toDelete.first} {toDelete.last}
              </strong>{' '}
              sera supprimé, ainsi que ses rendez-vous, factures et documents. Cette action est irréversible.
            </p>
            <div className="modal__foot">
              <button className="btn btn--ghost" onClick={() => setToDelete(null)}>
                Annuler
              </button>
              <button
                className="btn btn--danger"
                onClick={() => {
                  app.removePatient(toDelete.id)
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
