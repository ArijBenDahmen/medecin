import { useMemo, useState } from 'react'
import { fmt, uid, useApp } from '../store/AppStore'
import type { Invoice, InvoiceItem, InvoiceStatus } from '../store/AppStore'
import { ICONS, Icon } from '../components/Icon'
import DateField from '../components/DateField'
import './FacturationPage.css'

/* ------------------------------------------------------------------ */
/* Constantes                                                         */
/* ------------------------------------------------------------------ */

const TODAY = '2027-01-01'

const METHODS = ['Espèces', 'Carte bancaire', 'Chèque', 'Virement']

const STATUS_META: Record<InvoiceStatus, { label: string; cls: string }> = {
  paid: { label: 'Payée', cls: 'tag--lime' },
  pending: { label: 'En attente', cls: 'tag--neutral' },
  overdue: { label: 'Impayée', cls: 'tag--coral' }
}

const FILTERS: { key: 'all' | InvoiceStatus; label: string }[] = [
  { key: 'all', label: 'Toutes' },
  { key: 'paid', label: 'Payées' },
  { key: 'pending', label: 'En attente' },
  { key: 'overdue', label: 'Impayées' }
]

function formatDate(iso: string) {
  const parts = iso.split('-')
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso
}

/* ------------------------------------------------------------------ */
/* Page                                                               */
/* ------------------------------------------------------------------ */

export default function FacturationPage() {
  const app = useApp()

  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all')

  const [payId, setPayId] = useState<string | null>(null)
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState(METHODS[0])
  const [payError, setPayError] = useState('')

  const [deleteId, setDeleteId] = useState<string | null>(null)

  const [createOpen, setCreateOpen] = useState(false)
  const [cPatient, setCPatient] = useState('')
  const [cDate, setCDate] = useState(TODAY)
  const [cDue, setCDue] = useState('2027-01-15')
  const [cItems, setCItems] = useState<InvoiceItem[]>([{ id: uid('it'), label: '', qty: 1, price: 0 }])
  const [cError, setCError] = useState('')

  /* --- Agrégats financiers --- */
  const stats = useMemo(() => {
    let billed = 0
    let collected = 0
    let pending = 0
    let overdue = 0
    let paidCount = 0
    let pendingCount = 0
    let overdueCount = 0

    for (const inv of app.invoices) {
      const total = app.invoiceTotal(inv)
      const rest = total - inv.paid
      billed += total
      collected += inv.paid
      if (inv.status === 'paid') {
        paidCount += 1
      } else if (inv.status === 'pending') {
        pending += rest
        pendingCount += 1
      } else {
        overdue += rest
        overdueCount += 1
      }
    }

    return {
      billed,
      collected,
      pending,
      overdue,
      count: app.invoices.length,
      paidCount,
      pendingCount,
      overdueCount
    }
  }, [app.invoices, app.invoiceTotal])

  /* --- Liste filtrée / triée --- */
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return app.invoices
      .filter((inv) => statusFilter === 'all' || inv.status === statusFilter)
      .filter((inv) => {
        if (!q) return true
        return (
          inv.number.toLowerCase().includes(q) ||
          app.patientName(inv.patientId).toLowerCase().includes(q)
        )
      })
      .sort((a, b) =>
        a.date === b.date ? b.number.localeCompare(a.number) : b.date.localeCompare(a.date)
      )
  }, [app, query, statusFilter])

  const counts: Record<'all' | InvoiceStatus, number> = {
    all: stats.count,
    paid: stats.paidCount,
    pending: stats.pendingCount,
    overdue: stats.overdueCount
  }

  /* --- Modale d'encaissement --- */
  const payInv = payId ? app.invoices.find((i) => i.id === payId) : undefined
  const payRemaining = payInv ? app.invoiceTotal(payInv) - payInv.paid : 0

  const openPay = (inv: Invoice) => {
    setPayId(inv.id)
    setPayAmount(String(app.invoiceTotal(inv) - inv.paid))
    setPayMethod(METHODS[0])
    setPayError('')
  }

  const closePay = () => {
    setPayId(null)
    setPayError('')
  }

  const submitPay = () => {
    if (!payInv) return
    const amount = Number(payAmount.replace(',', '.'))
    if (!Number.isFinite(amount) || amount <= 0 || amount > payRemaining) {
      setPayError(`Saisissez un montant compris entre 0 et ${fmt(payRemaining)} TND.`)
      return
    }
    app.addPayment(payInv.id, amount, payMethod)
    closePay()
  }

  /* --- Suppression --- */
  const delInv = deleteId ? app.invoices.find((i) => i.id === deleteId) : undefined

  const confirmDelete = () => {
    if (delInv) app.removeInvoice(delInv.id)
    setDeleteId(null)
  }

  /* --- Création --- */
  const createTotal = useMemo(
    () => cItems.reduce((sum, it) => sum + it.qty * it.price, 0),
    [cItems]
  )

  const updateItem = (id: string, patch: Partial<InvoiceItem>) => {
    setCItems((list) => list.map((it) => (it.id === id ? { ...it, ...patch } : it)))
  }

  const addLine = () =>
    setCItems((list) => [...list, { id: uid('it'), label: '', qty: 1, price: 0 }])

  const removeLine = (id: string) => setCItems((list) => list.filter((it) => it.id !== id))

  const resetCreate = () => {
    setCPatient('')
    setCDate(TODAY)
    setCDue('2027-01-15')
    setCItems([{ id: uid('it'), label: '', qty: 1, price: 0 }])
    setCError('')
  }

  const closeCreate = () => {
    setCreateOpen(false)
    resetCreate()
  }

  const submitCreate = () => {
    const items = cItems.filter((it) => it.label.trim() !== '' && it.price > 0)
    if (!cPatient) {
      setCError('Veuillez sélectionner un patient.')
      return
    }
    if (items.length === 0) {
      setCError('Ajoutez au moins une ligne avec une désignation et un prix supérieur à 0.')
      return
    }
    app.addInvoice({
      patientId: cPatient,
      date: cDate,
      dueDate: cDue,
      items,
      status: 'pending',
      paid: 0
    })
    closeCreate()
  }

  const resetFilters = () => {
    setQuery('')
    setStatusFilter('all')
  }

  const pct = (value: number) => (stats.billed > 0 ? (value / stats.billed) * 100 : 0)

  const allocation = [
    { key: 'collected', label: 'Encaissé', amount: stats.collected, dot: 'bill__legend-dot--lime', fill: 'bar__fill--lime' },
    { key: 'pending', label: 'En attente', amount: stats.pending, dot: 'bill__legend-dot--blue', fill: '' },
    { key: 'overdue', label: 'Impayés', amount: stats.overdue, dot: 'bill__legend-dot--coral', fill: 'bar__fill--coral' }
  ].filter((s) => s.amount > 0)

  return (
    <div className="container">
      {/* En-tête */}
      <header className="page-head">
        <div>
          <p className="eyebrow eyebrow--blue">Comptabilité</p>
          <h1 className="display">Facturation</h1>
          <p className="muted page-head__sub">Factures, encaissements et impayés du cabinet.</p>
        </div>
        <div className="page-head__actions">
          <button
            className="btn btn--ghost"
            onClick={() => app.notify('Export lancé', 'Le journal de facturation sera téléchargé.')}
          >
            Exporter
          </button>
          <button className="btn btn--primary" onClick={() => setCreateOpen(true)}>
            <Icon path={ICONS.plus} size={18} />
            Nouvelle facture
          </button>
        </div>
      </header>

      {/* Indicateurs */}
      <section className="bill__kpis">
        <div className="bill__kpi">
          <span className="bill__kpi-label">Total facturé</span>
          <span className="bill__kpi-value">
            {fmt(stats.billed)}
            <small>TND</small>
          </span>
          <span className="bill__kpi-note">{stats.count} factures</span>
        </div>
        <div className="bill__kpi bill__kpi--lime">
          <span className="bill__kpi-label">
            <span className="bill__kpi-dot bill__kpi-dot--lime" />
            Encaissé
          </span>
          <span className="bill__kpi-value">
            {fmt(stats.collected)}
            <small>TND</small>
          </span>
          <span className="bill__kpi-note">{stats.paidCount} factures réglées</span>
        </div>
        <div className="bill__kpi bill__kpi--blue">
          <span className="bill__kpi-label">
            <span className="bill__kpi-dot bill__kpi-dot--blue" />
            En attente
          </span>
          <span className="bill__kpi-value">
            {fmt(stats.pending)}
            <small>TND</small>
          </span>
          <span className="bill__kpi-note">{stats.pendingCount} factures en cours</span>
        </div>
        <div className="bill__kpi bill__kpi--coral">
          <span className="bill__kpi-label">
            <span className="bill__kpi-dot bill__kpi-dot--coral" />
            Impayés
          </span>
          <span className="bill__kpi-value">
            {fmt(stats.overdue)}
            <small>TND</small>
          </span>
          <span className="bill__kpi-note">{stats.overdueCount} factures en retard</span>
        </div>
      </section>

      {/* Barre d'outils */}
      <div className="bill__toolbar">
        <label className="search">
          <Icon path={ICONS.search} />
          <input
            className="input"
            type="search"
            placeholder="Rechercher une facture ou un patient…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="chips">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              className={'chip' + (statusFilter === f.key ? ' chip--active' : '')}
              onClick={() => setStatusFilter(f.key)}
            >
              {f.label}
              <span className="chip__count">{counts[f.key]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Tableau */}
      <section className="card bill__table-card">
        {rows.length === 0 ? (
          <div className="empty">
            <span className="empty__icon">
              <Icon path={ICONS.invoice} size={26} />
            </span>
            <span className="empty__title">Aucune facture</span>
            <span className="empty__text">
              Aucune facture ne correspond à votre recherche. Ajustez les filtres pour afficher
              l'ensemble du journal.
            </span>
            <button className="btn btn--ghost btn--sm" onClick={resetFilters}>
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Numéro</th>
                  <th>Patient</th>
                  <th>Date</th>
                  <th>Échéance</th>
                  <th className="text-right">Montant</th>
                  <th className="text-right">Reste dû</th>
                  <th>Statut</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((inv) => {
                  const total = app.invoiceTotal(inv)
                  const rest = total - inv.paid
                  const meta = STATUS_META[inv.status]
                  const p = app.patientById(inv.patientId)
                  return (
                    <tr key={inv.id}>
                      <td className="table__num">{inv.number}</td>
                      <td>
                        <div className="cell-user">
                          <span className="avatar avatar--sm">{p?.initials ?? '?'}</span>
                          <div>
                            <div className="cell-user__name">{app.patientName(inv.patientId)}</div>
                            <div className="cell-user__meta">
                              {inv.items.length} ligne{inv.items.length > 1 ? 's' : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="nowrap">{formatDate(inv.date)}</td>
                      <td>
                        <span className="row" style={{ gap: 8 }}>
                          <span className="nowrap">{formatDate(inv.dueDate)}</span>
                          {inv.status === 'overdue' && <span className="tag tag--coral">En retard</span>}
                        </span>
                      </td>
                      <td className="table__num text-right">{fmt(total)} TND</td>
                      <td className="table__num text-right">
                        {rest > 0 ? (
                          <span className="bill__rest">{fmt(rest)} TND</span>
                        ) : (
                          <span className="faint">—</span>
                        )}
                      </td>
                      <td>
                        <span className={'tag ' + meta.cls}>{meta.label}</span>
                      </td>
                      <td>
                        <div className="table__actions">
                          {rest > 0 && (
                            <button
                              className="btn btn--soft btn--sm"
                              onClick={() => openPay(inv)}
                            >
                              Encaisser
                            </button>
                          )}
                          <button
                            className="icon-btn"
                            aria-label="Supprimer la facture"
                            onClick={() => setDeleteId(inv.id)}
                          >
                            <Icon path={ICONS.trash} size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Répartition */}
      {stats.billed > 0 && (
        <section className="card bill__split">
          <header className="card__head">
            <div>
              <p className="eyebrow">Encaissements</p>
              <h3 className="h3">Répartition des encaissements</h3>
            </div>
          </header>
          <div className="bar bill__bar">
            {allocation.map((s) => (
              <span
                key={s.key}
                className={'bar__fill ' + s.fill}
                style={{ width: pct(s.amount) + '%' }}
              />
            ))}
          </div>
          <div className="bill__legend">
            {allocation.map((s) => (
              <div key={s.key} className="bill__legend-item">
                <span className={'bill__legend-dot ' + s.dot} />
                <span className="bill__legend-label">{s.label}</span>
                <span className="bill__legend-value">{fmt(s.amount)} TND</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Modale — encaissement */}
      {payInv && (
        <div className="modal" onClick={closePay}>
          <div
            className="modal__panel bill__panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal__head">
              <h3 className="modal__title">Encaisser un paiement</h3>
              <button className="icon-btn" aria-label="Fermer" onClick={closePay}>
                <Icon path={ICONS.close} />
              </button>
            </div>

            {payError && (
              <div className="alert alert--error bill__alert" role="alert">
                <Icon path={ICONS.alert} size={18} />
                {payError}
              </div>
            )}

            <div className="bill__summary">
              <div className="kv">
                <span className="kv__k">Facture</span>
                <span className="kv__v">{payInv.number}</span>
              </div>
              <div className="kv">
                <span className="kv__k">Patient</span>
                <span className="kv__v">{app.patientName(payInv.patientId)}</span>
              </div>
              <div className="kv">
                <span className="kv__k">Total</span>
                <span className="kv__v">{fmt(app.invoiceTotal(payInv))} TND</span>
              </div>
              <div className="kv">
                <span className="kv__k">Déjà payé</span>
                <span className="kv__v">{fmt(payInv.paid)} TND</span>
              </div>
              <div className="kv bill__kv-rest">
                <span className="kv__k">Reste dû</span>
                <span className="kv__v">{fmt(payRemaining)} TND</span>
              </div>
            </div>

            <div className="modal__grid">
              <label className="field">
                <span className="label">Montant à encaisser (TND)</span>
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="0.001"
                  value={payAmount}
                  onChange={(e) => {
                    setPayAmount(e.target.value)
                    if (payError) setPayError('')
                  }}
                />
              </label>
              <label className="field">
                <span className="label">Moyen de paiement</span>
                <select
                  className="input"
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                >
                  {METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="modal__foot">
              <button className="btn btn--ghost" onClick={closePay}>
                Annuler
              </button>
              <button className="btn btn--primary" onClick={submitPay}>
                <Icon path={ICONS.check} size={18} />
                Encaisser
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modale — création */}
      {createOpen && (
        <div className="modal" onClick={closeCreate}>
          <div
            className="modal__panel modal__panel--wide bill__panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal__head">
              <h3 className="modal__title">Nouvelle facture</h3>
              <button className="icon-btn" aria-label="Fermer" onClick={closeCreate}>
                <Icon path={ICONS.close} />
              </button>
            </div>

            {cError && (
              <div className="alert alert--error bill__alert" role="alert">
                <Icon path={ICONS.alert} size={18} />
                {cError}
              </div>
            )}

            <div className="modal__grid">
              <label className="field span-2">
                <span className="label">Patient</span>
                <select
                  className="input"
                  value={cPatient}
                  onChange={(e) => {
                    setCPatient(e.target.value)
                    if (cError) setCError('')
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

              <div className="field">
                <span className="label">Date</span>
                <DateField value={cDate} onChange={setCDate} ariaLabel="Date de facture" />
              </div>
              <div className="field">
                <span className="label">Échéance</span>
                <DateField value={cDue} onChange={setCDue} ariaLabel="Date d'échéance" />
              </div>

              <div className="field span-2">
                <span className="label">Lignes de facturation</span>
                <div className="bill__lines">
                  <div className="bill__line-head">
                    <span>Désignation</span>
                    <span>Qté</span>
                    <span>Prix (TND)</span>
                    <span />
                  </div>
                  {cItems.map((it) => (
                    <div key={it.id} className="bill__line">
                      <input
                        className="input"
                        placeholder="Acte, soin, prothèse…"
                        value={it.label}
                        onChange={(e) => updateItem(it.id, { label: e.target.value })}
                      />
                      <input
                        className="input"
                        type="number"
                        min="1"
                        value={it.qty}
                        onChange={(e) => updateItem(it.id, { qty: Number(e.target.value) })}
                      />
                      <input
                        className="input"
                        type="number"
                        min="0"
                        step="0.001"
                        value={it.price}
                        onChange={(e) => updateItem(it.id, { price: Number(e.target.value) })}
                      />
                      <button
                        className="icon-btn"
                        aria-label="Retirer la ligne"
                        onClick={() => removeLine(it.id)}
                      >
                        <Icon path={ICONS.trash} size={16} />
                      </button>
                    </div>
                  ))}
                </div>
                <button className="btn btn--soft btn--sm" onClick={addLine}>
                  <Icon path={ICONS.plus} size={16} />
                  Ajouter une ligne
                </button>
              </div>

              <div className="bill__total span-2">
                <span className="bill__total-label">Total</span>
                <strong className="bill__total-value">{fmt(createTotal)} TND</strong>
              </div>
            </div>

            <div className="modal__foot">
              <button className="btn btn--ghost" onClick={closeCreate}>
                Annuler
              </button>
              <button className="btn btn--primary" onClick={submitCreate}>
                Créer la facture
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modale — suppression */}
      {delInv && (
        <div className="modal" onClick={() => setDeleteId(null)}>
          <div
            className="modal__panel bill__panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal__head">
              <h3 className="modal__title">Supprimer la facture</h3>
              <button
                className="icon-btn"
                aria-label="Fermer"
                onClick={() => setDeleteId(null)}
              >
                <Icon path={ICONS.close} />
              </button>
            </div>
            <p className="muted bill__confirm-text">
              Confirmez-vous la suppression définitive de la facture{' '}
              <strong>{delInv.number}</strong> ({app.patientName(delInv.patientId)}) ? Cette action
              est irréversible.
            </p>
            <div className="modal__foot">
              <button className="btn btn--ghost" onClick={() => setDeleteId(null)}>
                Annuler
              </button>
              <button className="btn btn--danger" onClick={confirmDelete}>
                <Icon path={ICONS.trash} size={16} />
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
