/* ================================================================== */
/*  Store applicatif partagé                                          */
/*  Contexte React + état vide + actions + persistance locale          */
/* ================================================================== */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ICONS, Icon } from '../components/Icon'
import { translate } from '../i18n'

/* ------------------------------------------------------------------ */
/* Types                                                              */
/* ------------------------------------------------------------------ */

export type Gender = 'F' | 'M'

export type Patient = {
  id: string
  first: string
  last: string
  initials: string
  phone: string
  email: string
  birth: string
  age: number
  gender: Gender
  address: string
  mutuelle: string
  allergies: string
  balance: number
  lastVisit: string
  createdAt: string
}

export type ApptStatus = 'confirmed' | 'waiting' | 'done' | 'cancelled'

export type Appointment = {
  id: string
  patientId: string
  date: string
  time: string
  motif: string
  duration: number
  status: ApptStatus
  praticien: string
}

export type Vitals = { tension: string; poids: string; temp: string; pouls: string }

/* Média rattaché à une visite : photo, vidéo, note vocale ou fichier. */
export type MediaKind = 'image' | 'video' | 'audio' | 'file'
export type MediaItem = { id: string; kind: MediaKind; url: string; name: string }

/* Une visite du dossier patient : notes écrites, médias, odontogramme,
   tarif et état du règlement. Chaque visite garde le nom de son auteur. */
export type Consultation = {
  id: string
  patientId: string
  date: string
  motif: string
  notes: string
  diagnosis: string
  vitals: Vitals
  actes: string[]
  media: MediaItem[]
  price: number
  paid: boolean
  author: string
  odontogram: Record<string, string>
  updatedAt?: string
}

export type InvoiceItem = { id: string; label: string; qty: number; price: number }

export type InvoiceStatus = 'paid' | 'pending' | 'overdue'

export type Invoice = {
  id: string
  number: string
  patientId: string
  date: string
  dueDate: string
  items: InvoiceItem[]
  status: InvoiceStatus
  paid: number
  method?: string
}

export type DocType = 'ordonnance' | 'radio' | 'analyse' | 'compte-rendu' | 'devis' | 'facture' | 'autre'

export type DocumentItem = {
  id: string
  name: string
  type: DocType
  patientId: string
  date: string
  size: string
}

export type LogEntry = { id: string; date: string; who: string; action: string }

/* Rôles du cabinet. Le médecin et l'aide-médecin ont les mêmes droits ;
   la secrétaire gère les coordonnées, les rendez-vous et les paiements. */
export type StaffRole = 'Médecin' | 'Aide-médecin' | 'Secrétaire'

export type StaffUser = {
  id: string
  name: string
  email: string
  /* Chaque membre possède son propre mot de passe : c'est son compte à lui,
     à l'intérieur du cabinet. */
  password: string
  role: StaffRole
}

/* Langue de l'interface. */
export type Lang = 'fr' | 'en'

export type Toast = { id: number; title: string; text: string; tone: 'success' | 'error' }

/* Utilisateur connecté (renseigné sur la page de connexion). */
export type Session = { name: string; role: StaffUser['role']; specialty: string }

/* Profil du cabinet (renseigné à la connexion puis complété dans les paramètres). */
export type Cabinet = {
  nom: string
  specialite: string
  praticien: string
  tel: string
  email: string
  adresse: string
  matricule: string
  horaires: string
}

export const ROLES: StaffRole[] = ['Médecin', 'Aide-médecin', 'Secrétaire']

/* ------------------------------------------------------------------ */
/* Utilitaires                                                        */
/* ------------------------------------------------------------------ */

let seq = 0
export function uid(prefix = 'id') {
  seq += 1
  return `${prefix}_${Date.now().toString(36)}${seq.toString(36)}`
}

export function fmt(amount: number) {
  return amount.toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
}

export function initialsOf(first: string, last: string) {
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase()
}

/* Calcule l'âge à partir d'une date de naissance (format ISO aaaa-mm-jj). */
export function ageFromBirth(birth: string, today = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth)) return 0
  const [by, bm, bd] = birth.split('-').map(Number)
  let age = today.getFullYear() - by
  const m = today.getMonth() + 1 - bm
  if (m < 0 || (m === 0 && today.getDate() < bd)) age -= 1
  return Math.max(0, age)
}

/* Liste complète des spécialités médicales (monde). Utilisée à la
   connexion et dans les paramètres du cabinet. */
export const SPECIALTIES = [
  'Médecine générale',
  'Médecine de famille',
  'Allergologie',
  'Anatomie pathologique',
  'Anesthésie-réanimation',
  'Andrologie',
  'Cardiologie',
  'Chirurgie cardiaque',
  'Chirurgie générale',
  'Chirurgie maxillo-faciale',
  'Chirurgie orthopédique et traumatologique',
  'Chirurgie pédiatrique',
  'Chirurgie plastique, reconstructrice et esthétique',
  'Chirurgie thoracique',
  'Chirurgie vasculaire',
  'Chirurgie viscérale et digestive',
  'Dentisterie / Odontologie',
  'Dermatologie et vénéréologie',
  'Diabétologie',
  'Endocrinologie',
  'Gastro-entérologie',
  'Génétique médicale',
  'Gériatrie',
  'Gynécologie médicale',
  'Gynécologie-obstétrique',
  'Hématologie',
  'Hépatologie',
  'Immunologie',
  'Infectiologie',
  'Médecine d’urgence',
  'Médecine du sport',
  'Médecine du travail',
  'Médecine intensive-réanimation',
  'Médecine interne',
  'Médecine légale',
  'Médecine nucléaire',
  'Médecine physique et de réadaptation',
  'Médecine vasculaire',
  'Néphrologie',
  'Neurochirurgie',
  'Neurologie',
  'Neuropsychiatrie',
  'Nutrition',
  'Obstétrique',
  'Oncologie médicale',
  'Oncologie radiothérapique',
  'Ophtalmologie',
  'ORL — Oto-rhino-laryngologie',
  'Orthodontie',
  'Ostéopathie',
  'Pédiatrie',
  'Pneumologie',
  'Proctologie',
  'Psychiatrie',
  'Psychologie clinique',
  'Radiologie et imagerie médicale',
  'Rhumatologie',
  'Sage-femme / Maïeutique',
  'Santé publique',
  'Stomatologie',
  'Toxicologie',
  'Urologie',
  'Autre spécialité'
]

/* ------------------------------------------------------------------ */
/* Contexte                                                           */
/* ------------------------------------------------------------------ */

type AppState = {
  patients: Patient[]
  appointments: Appointment[]
  consultations: Consultation[]
  invoices: Invoice[]
  documents: DocumentItem[]
  logs: LogEntry[]
  staff: StaffUser[]
  toasts: Toast[]
  session: Session | null
  cabinet: Cabinet
  lang: Lang

  /* Langue de l'interface (FR / EN). */
  setLang: (lang: Lang) => void

  /* Connexion au cabinet : les données saisies deviennent le profil du cabinet
     et créent le compte « Médecin » du praticien. */
  loginCabinet: (data: Cabinet, password: string) => void
  /* Connexion d'un membre avec son propre e-mail et son mot de passe.
     Renvoie faux si les identifiants ne correspondent à aucun compte. */
  loginMember: (email: string, password: string) => boolean
  logout: () => void
  saveCabinet: (data: Cabinet) => void

  notify: (title: string, text: string, tone?: 'success' | 'error') => void
  dismissToast: (id: number) => void

  patientById: (id: string) => Patient | undefined
  patientName: (id: string) => string

  addPatient: (data: Omit<Patient, 'id' | 'initials' | 'createdAt'>) => Patient
  updatePatient: (id: string, patch: Partial<Patient>) => void
  removePatient: (id: string) => void
  payBalance: (id: string, amount: number) => void

  addAppointment: (data: Omit<Appointment, 'id'>) => void
  updateAppointment: (id: string, patch: Partial<Appointment>) => void
  setApptStatus: (id: string, status: ApptStatus) => void
  removeAppointment: (id: string) => void

  addConsultation: (data: Omit<Consultation, 'id'>) => Consultation
  updateConsultation: (id: string, patch: Partial<Consultation>) => void
  removeConsultation: (id: string) => void
  setConsultationPaid: (id: string, paid: boolean) => void

  addInvoice: (data: Omit<Invoice, 'id' | 'number'>) => Invoice
  addPayment: (id: string, amount: number, method: string) => void
  removeInvoice: (id: string) => void
  invoiceTotal: (inv: Invoice) => number

  addDocument: (data: Omit<DocumentItem, 'id'>) => void
  removeDocument: (id: string) => void

  addStaff: (data: Omit<StaffUser, 'id'>) => void
  removeStaff: (id: string) => void
  addLog: (action: string) => void

  resetAll: () => void
}

const AppContext = createContext<AppState | null>(null)

const STORAGE_KEY = 'cabinet-sante-v2'

type Persisted = {
  patients: Patient[]
  appointments: Appointment[]
  consultations: Consultation[]
  invoices: Invoice[]
  documents: DocumentItem[]
  logs: LogEntry[]
  staff: StaffUser[]
  session: Session | null
  cabinet: Cabinet
  lang: Lang
}

/* Profil du cabinet vide (complété à la connexion puis dans les paramètres). */
function emptyCabinet(): Cabinet {
  return {
    nom: '',
    specialite: '',
    praticien: '',
    tel: '',
    email: '',
    adresse: '',
    matricule: '',
    horaires: 'Lun–Ven 08:00–18:00, Sam 08:00–13:00'
  }
}

/* État initial vide : l'application démarre sans aucune donnée. */
function emptyState(): Persisted {
  return {
    patients: [],
    appointments: [],
    consultations: [],
    invoices: [],
    documents: [],
    logs: [],
    staff: [],
    session: null,
    cabinet: emptyCabinet(),
    lang: 'fr'
  }
}

function loadState(): Persisted {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Persisted>
      if (parsed && Array.isArray(parsed.patients)) {
        const merged = { ...emptyState(), ...parsed }
        /* Les visites enregistrées avant l'ajout des médias, du tarif,
           du règlement ou de l'odontogramme n'ont pas ces champs. */
        merged.consultations = (merged.consultations ?? []).map((c) => {
          const v = c as Partial<Consultation>
          return {
            ...c,
            media: v.media ?? [],
            price: v.price ?? 0,
            paid: v.paid ?? false,
            author: v.author ?? '',
            odontogram: v.odontogram ?? {}
          }
        })
        /* Les comptes créés avant l'ajout des mots de passe n'en ont pas. */
        merged.staff = (merged.staff ?? []).map((u) => ({ ...u, password: u.password ?? '' }))
        return merged
      }
    }
  } catch {
    /* ignore */
  }
  return emptyState()
}

/* ------------------------------------------------------------------ */
/* Fournisseur                                                        */
/* ------------------------------------------------------------------ */

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(loadState)
  const [toasts, setToasts] = useState<Toast[]>([])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* ignore */
    }
  }, [state])

  const notify = useCallback((title: string, text: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.random()
    setToasts((list) => [...list, { id, title, text, tone }])
    window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 3400)
  }, [])

  const dismissToast = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id))
  }, [])

  const patientById = useCallback(
    (id: string) => state.patients.find((p) => p.id === id),
    [state.patients]
  )

  const patientName = useCallback(
    (id: string) => {
      const p = state.patients.find((x) => x.id === id)
      return p ? `${p.first} ${p.last}` : 'Patient inconnu'
    },
    [state.patients]
  )

  const value = useMemo<AppState>(() => {
    const stamp = () =>
      new Date().toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

    const pushLog = (logs: LogEntry[], action: string): LogEntry[] =>
      [
        { id: uid('log'), date: stamp(), who: state.session?.name ?? state.staff[0]?.name ?? 'Utilisateur', action },
        ...logs
      ].slice(0, 40)

    const invoiceTotal = (inv: Invoice) => inv.items.reduce((sum, it) => sum + it.qty * it.price, 0)

    return {
      ...state,
      toasts,
      notify,
      dismissToast,
      patientById,
      patientName,

      setLang: (lang) => setState((s) => ({ ...s, lang })),

      loginCabinet: (data, password) => {
        setState((s) => {
          const name = data.praticien.trim() || data.nom.trim() || 'Cabinet'
          const email = data.email.trim()
          /* Le praticien devient le premier compte de l'équipe (rôle Médecin) :
             il pourra ensuite créer les comptes de l'aide-médecin et de la
             secrétaire depuis les paramètres. */
          const existing = s.staff.find(
            (u) => u.role === 'Médecin' && (u.email === email || u.name === name)
          )
          const staff = existing
            ? s.staff.map((u) => (u.id === existing.id ? { ...u, name, email, password } : u))
            : [...s.staff, { id: uid('u'), name, email, password, role: 'Médecin' as const }]

          return {
            ...s,
            /* Les données saisies à la connexion deviennent le profil du cabinet. */
            cabinet: { ...data },
            staff,
            session: { name, role: 'Médecin', specialty: data.specialite }
          }
        })
      },

      loginMember: (email, password) => {
        const wanted = email.trim().toLowerCase()
        const user = state.staff.find(
          (u) => u.email.trim().toLowerCase() === wanted && u.password === password
        )
        if (!user) return false
        setState((s) => ({
          ...s,
          session: { name: user.name, role: user.role, specialty: s.cabinet.specialite }
        }))
        return true
      },

      logout: () => {
        setState((s) => ({ ...s, session: null }))
      },

      saveCabinet: (data) => {
        setState((s) => ({ ...s, cabinet: data, logs: pushLog(s.logs, 'Profil du cabinet mis à jour') }))
        notify('Profil enregistré', 'Les informations du cabinet ont été mises à jour.')
      },

      addPatient: (data) => {
        const p: Patient = {
          ...data,
          id: uid('p'),
          initials: initialsOf(data.first, data.last),
          createdAt: new Date().toISOString().slice(0, 10)
        }
        setState((s) => ({ ...s, patients: [p, ...s.patients], logs: pushLog(s.logs, `Dossier patient créé — ${p.first} ${p.last}`) }))
        notify('Patient enregistré', `${p.first} ${p.last} a été ajouté au fichier.`)
        return p
      },

      updatePatient: (id, patch) => {
        setState((s) => ({
          ...s,
          patients: s.patients.map((p) =>
            p.id === id
              ? { ...p, ...patch, initials: initialsOf(patch.first ?? p.first, patch.last ?? p.last) }
              : p
          ),
          logs: pushLog(s.logs, `Dossier patient modifié — ${patientName(id)}`)
        }))
        notify('Dossier mis à jour', `Les informations de ${patientName(id)} ont été enregistrées.`)
      },

      removePatient: (id) => {
        const name = patientName(id)
        setState((s) => ({
          ...s,
          patients: s.patients.filter((p) => p.id !== id),
          appointments: s.appointments.filter((a) => a.patientId !== id),
          consultations: s.consultations.filter((c) => c.patientId !== id),
          invoices: s.invoices.filter((i) => i.patientId !== id),
          documents: s.documents.filter((d) => d.patientId !== id),
          logs: pushLog(s.logs, `Dossier patient supprimé — ${name}`)
        }))
        notify('Patient supprimé', `${name} et ses données ont été retirés.`)
      },

      payBalance: (id, amount) => {
        const name = patientName(id)
        setState((s) => ({
          ...s,
          patients: s.patients.map((p) => (p.id === id ? { ...p, balance: Math.max(0, p.balance - amount) } : p)),
          logs: pushLog(s.logs, `Règlement de ${fmt(amount)} TND — ${name}`)
        }))
        notify('Paiement encaissé', `${fmt(amount)} TND réglés pour ${name}.`)
      },

      addAppointment: (data) => {
        setState((s) => ({
          ...s,
          appointments: [...s.appointments, { ...data, id: uid('a') }],
          logs: pushLog(s.logs, `Rendez-vous créé — ${patientName(data.patientId)} le ${data.date} à ${data.time}`)
        }))
        notify('Rendez-vous confirmé', `${patientName(data.patientId)} · ${data.date} à ${data.time}`)
      },

      setApptStatus: (id, status) => {
        setState((s) => ({
          ...s,
          appointments: s.appointments.map((a) => (a.id === id ? { ...a, status } : a)),
          logs: pushLog(s.logs, `Statut rendez-vous → ${status}`)
        }))
      },

      updateAppointment: (id, patch) => {
        setState((s) => {
          const target = s.appointments.find((a) => a.id === id)
          return {
            ...s,
            appointments: s.appointments.map((a) => (a.id === id ? { ...a, ...patch } : a)),
            logs: pushLog(s.logs, `Rendez-vous modifié — ${target ? patientName(target.patientId) : ''}`)
          }
        })
        notify('Rendez-vous mis à jour', 'La nouvelle date et les détails ont été enregistrés.')
      },

      removeAppointment: (id) => {
        setState((s) => ({
          ...s,
          appointments: s.appointments.filter((a) => a.id !== id),
          logs: pushLog(s.logs, 'Rendez-vous annulé')
        }))
        notify('Rendez-vous annulé', 'Le créneau a été libéré.', 'error')
      },

      addConsultation: (data) => {
        const c: Consultation = { ...data, id: uid('c') }
        setState((s) => ({
          ...s,
          consultations: [c, ...s.consultations],
          patients: s.patients.map((p) => (p.id === data.patientId ? { ...p, lastVisit: data.date } : p)),
          logs: pushLog(s.logs, `Consultation enregistrée — ${patientName(data.patientId)}`)
        }))
        notify(translate(state.lang, 'pf.visitSaved'), translate(state.lang, 'pf.visitSavedText'))
        return c
      },

      updateConsultation: (id, patch) => {
        setState((s) => {
          const target = s.consultations.find((c) => c.id === id)
          const who = s.session?.name ?? 'Utilisateur'
          return {
            ...s,
            consultations: s.consultations.map((c) =>
              c.id === id
                ? { ...c, ...patch, author: c.author || who, updatedAt: new Date().toISOString() }
                : c
            ),
            logs: pushLog(
              s.logs,
              `Visite modifiée — ${target ? patientName(target.patientId) : ''} (${who})`
            )
          }
        })
        notify(translate(state.lang, 'pf.visitUpdated'), translate(state.lang, 'pf.visitUpdatedText'))
      },

      removeConsultation: (id) => {
        setState((s) => {
          const target = s.consultations.find((c) => c.id === id)
          return {
            ...s,
            consultations: s.consultations.filter((c) => c.id !== id),
            logs: pushLog(s.logs, `Visite supprimée — ${target ? patientName(target.patientId) : ''}`)
          }
        })
        notify(translate(state.lang, 'pf.visitDeleted'), translate(state.lang, 'pf.visitDeletedText'), 'error')
      },

      setConsultationPaid: (id, paid) => {
        setState((s) => ({
          ...s,
          consultations: s.consultations.map((c) => (c.id === id ? { ...c, paid } : c)),
          logs: pushLog(s.logs, paid ? 'Visite marquée payée' : 'Visite marquée impayée')
        }))
        notify(
          translate(state.lang, paid ? 'pf.visitPaid' : 'pf.visitUnpaid'),
          translate(state.lang, paid ? 'pf.visitPaidText' : 'pf.visitUnpaidText')
        )
      },

      addInvoice: (data) => {
        const number = `FA-2027-${String(13 + state.invoices.length).padStart(3, '0')}`
        const inv: Invoice = { ...data, id: uid('f'), number }
        setState((s) => ({
          ...s,
          invoices: [inv, ...s.invoices],
          logs: pushLog(s.logs, `Facture ${number} créée — ${patientName(data.patientId)}`)
        }))
        notify('Facture créée', `${number} · ${fmt(invoiceTotal(inv))} TND`)
        return inv
      },

      addPayment: (id, amount, method) => {
        setState((s) => ({
          ...s,
          invoices: s.invoices.map((inv) => {
            if (inv.id !== id) return inv
            const paid = inv.paid + amount
            const total = invoiceTotal(inv)
            return { ...inv, paid, method, status: paid >= total ? 'paid' : inv.status === 'overdue' ? 'overdue' : 'pending' }
          }),
          logs: pushLog(s.logs, `Encaissement de ${fmt(amount)} TND (${method})`)
        }))
        notify('Paiement encaissé', `${fmt(amount)} TND via ${method}.`)
      },

      removeInvoice: (id) => {
        setState((s) => ({ ...s, invoices: s.invoices.filter((i) => i.id !== id), logs: pushLog(s.logs, 'Facture supprimée') }))
        notify('Facture supprimée', 'La facture a été retirée.', 'error')
      },

      invoiceTotal,

      addDocument: (data) => {
        setState((s) => ({
          ...s,
          documents: [{ ...data, id: uid('d') }, ...s.documents],
          logs: pushLog(s.logs, `Document importé — ${data.name}`)
        }))
        notify('Document importé', data.name)
      },

      removeDocument: (id) => {
        setState((s) => ({ ...s, documents: s.documents.filter((d) => d.id !== id), logs: pushLog(s.logs, 'Document supprimé') }))
        notify('Document supprimé', 'Le fichier a été retiré du dossier.', 'error')
      },

      addStaff: (data) => {
        setState((s) => ({ ...s, staff: [...s.staff, { ...data, id: uid('u') }], logs: pushLog(s.logs, `Utilisateur ajouté — ${data.name} (${data.role})`) }))
        notify('Utilisateur ajouté', `${data.name} · ${data.role}`)
      },

      removeStaff: (id) => {
        setState((s) => ({ ...s, staff: s.staff.filter((u) => u.id !== id), logs: pushLog(s.logs, 'Utilisateur retiré') }))
        notify('Utilisateur retiré', "L'accès a été révoqué.", 'error')
      },

      addLog: (action) => {
        setState((s) => ({ ...s, logs: pushLog(s.logs, action) }))
      },

      resetAll: () => {
        /* On conserve la session et le profil du cabinet : uniquement les
           données médicales et administratives sont effacées. */
        setState((s) => ({ ...emptyState(), session: s.session, cabinet: s.cabinet, lang: s.lang }))
        notify('Données réinitialisées', 'Toutes les données ont été effacées.')
      }
    }
  }, [state, toasts, notify, dismissToast, patientById, patientName])

  return (
    <AppContext.Provider value={value}>
      {children}
      <div className="toaster">
        {toasts.map((t) => (
          <div key={t.id} className={'toast toast--' + t.tone} role="status">
            <span className="toast__icon">
              <Icon path={t.tone === 'error' ? ICONS.alert : ICONS.check} />
            </span>
            <div>
              <div className="toast__title">{t.title}</div>
              <div className="toast__text">{t.text}</div>
            </div>
            <button className="toast__close" onClick={() => dismissToast(t.id)} aria-label="Fermer">
              <Icon path={ICONS.close} size={15} />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp doit être utilisé dans <AppProvider>')
  return ctx
}
