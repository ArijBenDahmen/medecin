import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { SPECIALTIES, useApp } from '../store/AppStore'
import type { Cabinet } from '../store/AppStore'
import './LoginPage.css'

/* Photo réelle d'une équipe de médecins */
const PHOTO =
  'https://images.unsplash.com/photo-1631217868264-e5b90bb7e133?auto=format&fit=crop&w=1600&q=80'

const PHOTO_FALLBACK =
  'https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=professional%20editorial%20photograph%20of%20a%20diverse%20group%20of%20doctors%20and%20nurses%20standing%20together%20in%20a%20bright%20modern%20hospital%2C%20wearing%20white%20coats%20and%20stethoscopes%2C%20smiling%2C%20soft%20natural%20daylight%2C%20shallow%20depth%20of%20field%2C%20high-end%20healthcare%20photography&image_size=portrait_16_9'

/* Deux accès : le cabinet (profil du cabinet) ou un membre de l'équipe (son rôle). */
type Mode = 'cabinet' | 'membre'

export default function LoginPage() {
  const app = useApp()
  const navigate = useNavigate()

  /* L'équipe du cabinet (Paramètres → Utilisateurs & rôles). */
  const team = app.staff

  const [mode, setMode] = useState<Mode>('cabinet')

  /* Connexion cabinet : le formulaire EST le profil du cabinet. */
  const [cabinet, setCabinet] = useState<Cabinet>(() => ({ ...app.cabinet }))
  const setC = (patch: Partial<Cabinet>) => {
    setCabinet((c) => ({ ...c, ...patch }))
    if (error) setError('')
  }

  /* Connexion membre : le rôle vient de l'équipe, il n'est jamais choisi à la main. */
  const [memberName, setMemberName] = useState(() => team[0]?.name ?? '')
  const memberRole = team.find((u) => u.name === memberName)?.role ?? 'Médecin'

  const [motDePasse, setMotDePasse] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [photo, setPhoto] = useState(PHOTO)

  const cabinetName = cabinet.nom.trim() || 'Cabinet Santé'

  const switchMode = (next: Mode) => {
    setMode(next)
    setError('')
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()

    if (mode === 'cabinet') {
      if (!cabinet.nom.trim() || !cabinet.praticien.trim()) {
        setError('Le nom du cabinet et le praticien sont obligatoires.')
        return
      }
    } else if (!memberName) {
      setError("Aucun membre de l'équipe sélectionné.")
      return
    }

    if (!motDePasse) {
      setError('Mot de passe manquant. Veuillez réessayer.')
      return
    }

    setError('')
    setLoading(true)

    if (mode === 'cabinet') app.loginCabinet({ ...cabinet })
    else app.loginMember(memberName, memberRole)

    window.setTimeout(() => navigate('/'), 700)
  }

  return (
    <div className="login">
      {/* --- Visuel --- */}
      <aside className="login__visual">
        <img
          className="login__photo"
          src={photo}
          alt="Équipe médicale"
          onError={() => setPhoto(PHOTO_FALLBACK)}
        />
        <span className="login__scrim" aria-hidden="true" />

        <div className="login__vtop">
          <span className="login__logo">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </span>
          <span className="login__word">{cabinetName}</span>
        </div>

        <div className="login__vbody">
          <p className="login__eyebrow">Gestion de cabinet · Tunisie</p>
          <h2 className="display login__headline">
            Votre cabinet,
            <br />
            enfin simple.
          </h2>
          <p className="login__lede">
            Rendez-vous, dossiers patients, ordonnances et facturation en dinars — réunis dans une
            seule interface claire.
          </p>
          <div className="login__cards">
            <div className="login__glass">
              <span className="login__glass-value">480,000</span>
              <small>TND · recettes du jour</small>
            </div>
            <div className="login__glass">
              <span className="login__glass-value">12</span>
              <small>rendez-vous aujourd'hui</small>
            </div>
          </div>
        </div>
      </aside>

      {/* --- Formulaire --- */}
      <main className="login__panel">
        <form className="login__form" onSubmit={handleSubmit} noValidate>
          <p className="eyebrow eyebrow--blue">Connexion</p>
          <h1 className="login__title">{mode === 'cabinet' ? 'Votre cabinet.' : 'Votre équipe.'}</h1>
          <p className="muted login__intro">
            {mode === 'cabinet'
              ? 'Renseignez le profil du cabinet : ces informations sont enregistrées dans vos paramètres.'
              : "Connectez-vous avec le rôle qui vous a été attribué dans ce cabinet."}
          </p>

          {team.length > 0 && (
            <div className="seg login__seg">
              <button
                type="button"
                className={'seg__btn' + (mode === 'cabinet' ? ' seg__btn--active' : '')}
                onClick={() => switchMode('cabinet')}
              >
                Cabinet
              </button>
              <button
                type="button"
                className={'seg__btn' + (mode === 'membre' ? ' seg__btn--active' : '')}
                onClick={() => switchMode('membre')}
              >
                Membre de l'équipe
              </button>
            </div>
          )}

          {mode === 'cabinet' ? (
            <div className="login__grid">
              <label className="field login__span">
                <span className="label">Nom du cabinet</span>
                <input
                  className="input"
                  placeholder="Cabinet Dentaire El Manar"
                  value={cabinet.nom}
                  onChange={(e) => setC({ nom: e.target.value })}
                />
              </label>

              <label className="field">
                <span className="label">Spécialité</span>
                <select
                  className="input"
                  value={cabinet.specialite}
                  onChange={(e) => setC({ specialite: e.target.value })}
                >
                  <option value="">— Choisir —</option>
                  {SPECIALTIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span className="label">Praticien</span>
                <input
                  className="input"
                  placeholder="Dr Karim Jaziri"
                  value={cabinet.praticien}
                  onChange={(e) => setC({ praticien: e.target.value })}
                />
              </label>

              <label className="field">
                <span className="label">Téléphone</span>
                <input
                  className="input"
                  placeholder="+216 71 000 000"
                  value={cabinet.tel}
                  onChange={(e) => setC({ tel: e.target.value })}
                />
              </label>

              <label className="field">
                <span className="label">Email</span>
                <input
                  className="input"
                  type="email"
                  placeholder="contact@cabinet.tn"
                  value={cabinet.email}
                  onChange={(e) => setC({ email: e.target.value })}
                />
              </label>

              <label className="field login__span">
                <span className="label">Adresse</span>
                <input
                  className="input"
                  placeholder="12 avenue Habib Bourguiba, Tunis"
                  value={cabinet.adresse}
                  onChange={(e) => setC({ adresse: e.target.value })}
                />
              </label>

              <label className="field">
                <span className="label">Matricule fiscal</span>
                <input
                  className="input"
                  value={cabinet.matricule}
                  onChange={(e) => setC({ matricule: e.target.value })}
                />
              </label>

              <label className="field">
                <span className="label">Horaires</span>
                <input
                  className="input"
                  value={cabinet.horaires}
                  onChange={(e) => setC({ horaires: e.target.value })}
                />
              </label>
            </div>
          ) : (
            <>
              <label className="field">
                <span className="label">Utilisateur</span>
                <select
                  className="input"
                  value={memberName}
                  onChange={(e) => {
                    setMemberName(e.target.value)
                    if (error) setError('')
                  }}
                >
                  {team.map((u) => (
                    <option key={u.id} value={u.name}>
                      {u.name} — {u.role}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span className="label">Rôle</span>
                <input className="input input--readonly" type="text" value={memberRole} readOnly />
              </label>
            </>
          )}

          <label className="field">
            <span className="label">Mot de passe</span>
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={motDePasse}
              onChange={(e) => {
                setMotDePasse(e.target.value)
                if (error) setError('')
              }}
            />
          </label>

          {error && (
            <div className="alert alert--error" role="alert">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8v5M12 16.2v.1" />
              </svg>
              {error}
            </div>
          )}

          <div className="login__row">
            <label className="check">
              <input type="checkbox" defaultChecked />
              <span>Se souvenir de moi</span>
            </label>
            <a className="login__link" href="#">
              Mot de passe oublié ?
            </a>
          </div>

          <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={loading}>
            {loading ? 'Connexion…' : mode === 'cabinet' ? 'Accéder au cabinet' : 'Se connecter'}
          </button>

          <p className="login__hint">
            Les rôles se définissent dans <strong>Paramètres → Utilisateurs &amp; rôles</strong>.
            <span className="login__dot" />
            <strong>Médecin</strong> · accès complet
            <span className="login__dot" />
            <strong>Secrétaire</strong> · patients, rendez-vous et paiements
          </p>
        </form>
      </main>
    </div>
  )
}
