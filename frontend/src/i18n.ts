/* ================================================================== */
/*  Traductions FR / EN + accès à la langue courante                  */
/* ================================================================== */

import { useCallback } from 'react'
import { useApp } from './store/AppStore'
import type { Lang } from './store/AppStore'

type Dict = Record<string, string>

const fr: Dict = {
  /* --- Navigation / en-tête --- */
  'nav.dashboard': 'Tableau de bord',
  'nav.appointments': 'Rendez-vous',
  'nav.patients': 'Patients',
  'nav.consultations': 'Consultations',
  'nav.billing': 'Facturation',
  'nav.documents': 'Documents',
  'nav.settings': 'Paramètres',
  'shell.logout': 'Se déconnecter',
  'shell.language': 'Langue',

  /* --- Dossier patient : en-tête --- */
  'pf.back': 'Patients',
  'pf.notFound.title': 'Dossier introuvable',
  'pf.notFound.text': "Ce dossier patient n'existe pas ou a été supprimé.",
  'pf.notFound.back': 'Retour aux patients',
  'pf.years': 'ans',
  'pf.female': 'Femme',
  'pf.male': 'Homme',
  'pf.edit': 'Modifier',
  'pf.newVisit': 'Nouvelle visite',

  /* --- Allergies --- */
  'pf.allergy': 'Allergies connues',
  'pf.allergyNone': 'Aucune allergie connue',

  /* --- Indicateurs --- */
  'pf.kpi.balance': 'Solde dû',
  'pf.kpi.visits': 'Visites',
  'pf.kpi.lastVisit': 'Dernière visite',
  'pf.kpi.files': 'Fichiers',
  'pf.pay': 'Encaisser',

  /* --- Colonne identité --- */
  'pf.identity': 'Identité',
  'pf.contact': 'Coordonnées',
  'pf.birth': 'Date de naissance',
  'pf.age': 'Âge',
  'pf.sex': 'Sexe',
  'pf.phone': 'Téléphone',
  'pf.email': 'Email',
  'pf.address': 'Adresse',
  'pf.insurance': 'Mutuelle',
  'pf.createdAt': 'Dossier créé le',
  'pf.none': '—',

  /* --- Onglets --- */
  'pf.tab.visits': 'Visites',
  'pf.tab.files': 'Documents',
  'pf.tab.billing': 'Paiements',

  /* --- Visites --- */
  'pf.visitHistory': 'Historique des visites',
  'pf.noVisits': 'Aucune visite',
  'pf.noVisitsText': "Le dossier commence ici : enregistrez la première visite.",
  'pf.by': 'par', 
  'pf.updated': 'modifié le',
  'pf.paid': 'Payé',
  'pf.unpaid': 'Impayé',
  'pf.notes': 'Notes',
  'pf.diagnosis': 'Diagnostic',
  'pf.vitals': 'Constantes',
  'pf.tension': 'Tension',
  'pf.weight': 'Poids',
  'pf.temp': 'Température',
  'pf.pulse': 'Pouls',
  'pf.actes': 'Actes',
  'pf.media': 'Photos & vidéos',
  'pf.voiceNotes': 'Notes vocales',
  'pf.attachments': 'Fichiers',
  'pf.noNotes': 'Aucune note écrite.',
  'pf.odontogram': 'Schéma dentaire',
  'pf.odontogramHint': 'Cliquez une dent puis choisissez son état.',

  /* --- Éditeur de visite --- */
  'pf.addVisit': 'Nouvelle visite',
  'pf.editVisit': 'Modifier la visite',
  'pf.date': 'Date',
  'pf.motif': 'Motif',
  'pf.motifPlaceholder': 'Ex. : contrôle, douleur dentaire…',
  'pf.notesPlaceholder': 'Observations, examen clinique, traitement…',
  'pf.record': 'Enregistrer une note vocale',
  'pf.recording': 'Enregistrement…',
  'pf.stop': 'Arrêter',
  'pf.micDenied': "Micro indisponible. Autorisez l'accès au microphone.",
  'pf.addPhotos': 'Photos / vidéos',
  'pf.addFiles': 'Ajouter des fichiers',
  'pf.price': 'Tarif',
  'pf.paidSwitch': 'Payé',
  'pf.save': 'Enregistrer',
  'pf.cancel': 'Annuler',
  'pf.delete': 'Supprimer',
  'pf.close': 'Fermer',
  'pf.remove': 'Retirer',
  'pf.motifRequired': 'Le motif est obligatoire.',
  'pf.actesPlaceholder': 'Ex. : détartrage, plombage…',
  'pf.diagnosisPlaceholder': 'Ex. : carie dentaire 26',
  'pf.viewVisit': 'Voir la visite',
  'pf.markPaid': 'Marquer payé',
  'pf.markUnpaid': 'Marquer impayé',
  'pf.addMedia': 'Ajouter photo / vidéo',
  'pf.urlPlaceholder': 'Collez une URL (image, vidéo…)',
  'pf.add': 'Ajouter',
  'pf.download': 'Télécharger',
  'pf.voiceHint': 'Enregistrez une note vocale directement depuis le navigateur.',
  'pf.paymentsTitle': 'Paiements',
  'pf.restrictedBadge': 'Notes médicales masquées',
  'pf.count': '{n} visites',
  'pf.visitSaved': 'Visite enregistrée',
  'pf.visitSavedText': 'La visite a été ajoutée au dossier.',
  'pf.visitUpdated': 'Visite mise à jour',
  'pf.visitUpdatedText': 'Les modifications ont été enregistrées.',
  'pf.visitDeleted': 'Visite supprimée',
  'pf.visitDeletedText': 'La visite a été retirée du dossier.',
  'pf.visitPaid': 'Visite réglée',
  'pf.visitPaidText': 'Le paiement a été enregistré.',
  'pf.visitUnpaid': 'Règlement retiré',
  'pf.visitUnpaidText': 'La visite repasse en impayé.',

  /* --- États d'une dent --- */
  'pf.tooth.healthy': 'Saine',
  'pf.tooth.caries': 'Carie',
  'pf.tooth.filled': 'Obturée',
  'pf.tooth.crown': 'Couronne',
  'pf.tooth.missing': 'Absente',
  'pf.tooth.implant': 'Implant',

  /* --- Restriction de rôle --- */
  'pf.restricted.title': 'Accès médical restreint',
  'pf.restricted.text':
    "Votre rôle (secrétaire) donne accès aux coordonnées, aux rendez-vous et aux paiements, mais pas aux notes médicales.",

  /* --- Documents / paiements --- */
  'pf.noFiles': 'Aucun document',
  'pf.noFilesText': "Aucun fichier n'est rattaché à ce dossier.",
  'pf.noInvoices': 'Aucun paiement',
  'pf.noInvoicesText': "Aucune facture n'a encore été émise.",
  'pf.total': 'Total',
  'pf.remaining': 'Reste dû',
  'inv.paid': 'Payée',
  'inv.pending': 'En attente',
  'inv.overdue': 'Impayée',

  /* --- Modale d'édition patient --- */
  'edit.title': 'Modifier le patient',
  'edit.first': 'Prénom',
  'edit.last': 'Nom',
  'edit.required': 'Le prénom, le nom et le téléphone sont obligatoires.',
  'edit.allergiesPlaceholder': 'Aucune',
  'edit.balance': 'Solde dû',

  /* --- Paiement --- */
  'pay.title': 'Encaisser un règlement',
  'pay.amount': 'Montant encaissé (TND)',
  'pay.invalid': 'Veuillez saisir un montant supérieur à 0.',
  'pay.current': 'Solde dû actuel',
}

const en: Dict = {
  'nav.dashboard': 'Dashboard',
  'nav.appointments': 'Appointments',
  'nav.patients': 'Patients',
  'nav.consultations': 'Consultations',
  'nav.billing': 'Billing',
  'nav.documents': 'Documents',
  'nav.settings': 'Settings',
  'shell.logout': 'Sign out',
  'shell.language': 'Language',

  'pf.back': 'Patients',
  'pf.notFound.title': 'Record not found',
  'pf.notFound.text': 'This patient record does not exist or has been deleted.',
  'pf.notFound.back': 'Back to patients',
  'pf.years': 'yrs',
  'pf.female': 'Female',
  'pf.male': 'Male',
  'pf.edit': 'Edit',
  'pf.newVisit': 'New visit',

  'pf.allergy': 'Known allergies',
  'pf.allergyNone': 'No known allergy',

  'pf.kpi.balance': 'Balance due',
  'pf.kpi.visits': 'Visits',
  'pf.kpi.lastVisit': 'Last visit',
  'pf.kpi.files': 'Files',
  'pf.pay': 'Take payment',

  'pf.identity': 'Identity',
  'pf.contact': 'Contact details',
  'pf.birth': 'Date of birth',
  'pf.age': 'Age',
  'pf.sex': 'Sex',
  'pf.phone': 'Phone',
  'pf.email': 'Email',
  'pf.address': 'Address',
  'pf.insurance': 'Insurance',
  'pf.createdAt': 'File created on',
  'pf.none': '—',

  'pf.tab.visits': 'Visits',
  'pf.tab.files': 'Documents',
  'pf.tab.billing': 'Payments',

  'pf.visitHistory': 'Visit history',
  'pf.noVisits': 'No visits yet',
  'pf.noVisitsText': 'The record starts here: save the first visit.',
  'pf.by': 'by',
  'pf.updated': 'edited on',
  'pf.paid': 'Paid',
  'pf.unpaid': 'Unpaid',
  'pf.notes': 'Notes',
  'pf.diagnosis': 'Diagnosis',
  'pf.vitals': 'Vitals',
  'pf.tension': 'Blood pressure',
  'pf.weight': 'Weight',
  'pf.temp': 'Temperature',
  'pf.pulse': 'Pulse',
  'pf.actes': 'Procedures',
  'pf.media': 'Photos & videos',
  'pf.voiceNotes': 'Voice notes',
  'pf.attachments': 'Files',
  'pf.noNotes': 'No written note.',
  'pf.odontogram': 'Tooth chart',
  'pf.odontogramHint': 'Click a tooth, then pick its condition.',

  'pf.addVisit': 'New visit',
  'pf.editVisit': 'Edit visit',
  'pf.date': 'Date',
  'pf.motif': 'Reason',
  'pf.motifPlaceholder': 'E.g.: check-up, tooth pain…',
  'pf.notesPlaceholder': 'Observations, clinical exam, treatment…',
  'pf.record': 'Record a voice note',
  'pf.recording': 'Recording…',
  'pf.stop': 'Stop',
  'pf.micDenied': 'Microphone unavailable. Please allow microphone access.',
  'pf.addPhotos': 'Photos / videos',
  'pf.addFiles': 'Add files',
  'pf.price': 'Price',
  'pf.paidSwitch': 'Paid',
  'pf.save': 'Save',
  'pf.cancel': 'Cancel',
  'pf.delete': 'Delete',
  'pf.close': 'Close',
  'pf.remove': 'Remove',
  'pf.motifRequired': 'The reason is required.',
  'pf.actesPlaceholder': 'E.g.: scaling, filling…',
  'pf.diagnosisPlaceholder': 'E.g.: dental caries 26',
  'pf.viewVisit': 'View visit',
  'pf.markPaid': 'Mark as paid',
  'pf.markUnpaid': 'Mark as unpaid',
  'pf.addMedia': 'Add photo / video',
  'pf.urlPlaceholder': 'Paste a URL (image, video…)',
  'pf.add': 'Add',
  'pf.download': 'Download',
  'pf.voiceHint': 'Record a voice note straight from the browser.',
  'pf.paymentsTitle': 'Payments',
  'pf.restrictedBadge': 'Medical notes hidden',
  'pf.count': '{n} visits',
  'pf.visitSaved': 'Visit saved',
  'pf.visitSavedText': 'The visit was added to the record.',
  'pf.visitUpdated': 'Visit updated',
  'pf.visitUpdatedText': 'Your changes were saved.',
  'pf.visitDeleted': 'Visit deleted',
  'pf.visitDeletedText': 'The visit was removed from the record.',
  'pf.visitPaid': 'Visit settled',
  'pf.visitPaidText': 'The payment was recorded.',
  'pf.visitUnpaid': 'Payment removed',
  'pf.visitUnpaidText': 'The visit is unpaid again.',

  'pf.tooth.healthy': 'Healthy',
  'pf.tooth.caries': 'Caries',
  'pf.tooth.filled': 'Filled',
  'pf.tooth.crown': 'Crown',
  'pf.tooth.missing': 'Missing',
  'pf.tooth.implant': 'Implant',

  'pf.restricted.title': 'Medical access restricted',
  'pf.restricted.text':
    'Your role (secretary) gives access to contact details, appointments and payments, but not to medical notes.',

  'pf.noFiles': 'No document',
  'pf.noFilesText': 'No file is attached to this record.',
  'pf.noInvoices': 'No payment',
  'pf.noInvoicesText': 'No invoice has been issued yet.',
  'pf.total': 'Total',
  'pf.remaining': 'Remaining',
  'inv.paid': 'Paid',
  'inv.pending': 'Pending',
  'inv.overdue': 'Overdue',

  'edit.title': 'Edit patient',
  'edit.first': 'First name',
  'edit.last': 'Last name',
  'edit.required': 'First name, last name and phone are required.',
  'edit.allergiesPlaceholder': 'None',
  'edit.balance': 'Balance due',

  'pay.title': 'Take a payment',
  'pay.amount': 'Amount received (TND)',
  'pay.invalid': 'Please enter an amount greater than 0.',
  'pay.current': 'Current balance due',
}

const DICTS: Record<Lang, Dict> = { fr, en }

export function translate(lang: Lang, key: string, vars?: Record<string, string | number>) {
  let out = DICTS[lang][key] ?? fr[key] ?? key
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      out = out.split(`{${k}}`).join(String(v))
    }
  }
  return out
}

/* Montants en dinars : 3 décimales, séparateur selon la langue. */
export function money(amount: number, lang: Lang) {
  const locale = lang === 'en' ? 'en-US' : 'fr-FR'
  return `${amount.toLocaleString(locale, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} TND`
}

/* Date ISO → jj/mm/aaaa (identique dans les deux langues). */
export function shortDate(iso: string) {
  if (!iso) return '—'
  const parts = iso.split('-')
  if (parts.length !== 3) return iso
  return `${parts[2]}/${parts[1]}/${parts[0]}`
}

export function useT() {
  const { lang } = useApp()
  return useCallback(
    (key: string, vars?: Record<string, string | number>) => translate(lang, key, vars),
    [lang]
  )
}
