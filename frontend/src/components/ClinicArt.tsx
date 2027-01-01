import type { ReactNode } from 'react'

/* ================================================================== */
/*  Illustrations du tableau de bord                                   */
/*  Une scène plate par rôle : salle de soin, accueil, salle d'examen. */
/* ================================================================== */

function Frame({ bg, floor, children }: { bg: string; floor: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 1200 340" className="dashart__svg" role="presentation" aria-hidden="true">
      <rect width="1200" height="340" fill={bg} />
      <circle cx="1082" cy="48" r="118" fill="#ffffff" opacity="0.28" />
      <rect y="286" width="1200" height="54" fill={floor} />
      {children}
    </svg>
  )
}

/* Fenêtre : ciel, collines, soleil. */
function Window({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width="196" height="156" rx="16" fill="#ffffff" />
      <rect x="12" y="12" width="80" height="132" rx="8" fill="#bfe0f7" />
      <rect x="104" y="12" width="80" height="132" rx="8" fill="#bfe0f7" />
      <path d="M12 118 C 32 96 62 96 92 120 L92 144 L12 144 Z" fill="#7cc98a" />
      <path d="M104 124 C 126 100 158 100 184 118 L184 144 L104 144 Z" fill="#7cc98a" />
      <circle cx="146" cy="52" r="19" fill="#ffd15c" />
    </g>
  )
}

/* Plante en pot : feuilles puis pot. */
function Plant({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M50 4 C 40 -50 28 -96 14 -140 C 38 -92 50 -48 54 4 Z" fill="#4c9c4e" />
      <path d="M54 4 C 58 -44 62 -88 70 -132 C 66 -84 62 -40 58 4 Z" fill="#3f8b42" />
      <path d="M56 4 C 76 -40 96 -74 116 -100 C 92 -66 72 -30 60 4 Z" fill="#4c9c4e" />
      <path d="M50 4 C 34 -36 20 -66 4 -90 C 24 -58 42 -28 48 4 Z" fill="#3f8b42" />
      <path d="M22 0 L78 0 L68 96 L32 96 Z" fill="#e2734a" />
      <rect x="18" y="-12" width="64" height="16" rx="5" fill="#e2734a" />
    </g>
  )
}

/* Étagère murale garnie de livres colorés. */
function ShelfRow({ y }: { y: number }) {
  const books = [
    { x: 24, h: 52, c: '#7c5cff' },
    { x: 66, h: 44, c: '#f0764e' },
    { x: 108, h: 50, c: '#57b97a' },
    { x: 150, h: 56, c: '#f6d15a' }
  ]
  return (
    <g>
      {books.map((b) => (
        <rect key={b.x} x={b.x} y={y - b.h} width="30" height={b.h} rx="7" fill={b.c} />
      ))}
    </g>
  )
}

/* Grille du calendrier mural. */
function CalendarCells() {
  const rows = [0, 1, 2]
  const cols = [0, 1, 2, 3]
  return (
    <g>
      {rows.map((r) =>
        cols.map((c) => (
          <rect
            key={`${r}-${c}`}
            x={14 + c * 45}
            y={46 + r * 28}
            width="34"
            height="20"
            rx="6"
            fill={r === 1 && c === 2 ? '#f6d15a' : '#e6e8ee'}
          />
        ))
      )}
    </g>
  )
}

/* --- Aide-médecin : salle de soin, étagère, trousse de secours --- */
export function ArtAide() {
  return (
    <Frame bg="#ded2fb" floor="#b9a6ea">
      <Window x={64} y={44} />
      <Plant x={380} y={190} />
      <g transform="translate(556 40)">
        <rect width="232" height="212" rx="20" fill="#ffffff" />
        <ShelfRow y={76} />
        <rect x="16" y="76" width="200" height="7" rx="3.5" fill="#141414" />
        <ShelfRow y={146} />
        <rect x="16" y="146" width="200" height="7" rx="3.5" fill="#141414" />
        <ShelfRow y={210} />
        <rect x="16" y="210" width="200" height="7" rx="3.5" fill="#141414" />
      </g>
      <g transform="translate(884 152)">
        <path
          d="M80 6 V2 a24 24 0 0 1 48 0 V6"
          fill="none"
          stroke="#141414"
          strokeWidth="11"
          strokeLinecap="round"
        />
        <rect width="208" height="140" rx="22" fill="#e0483c" />
        <rect x="88" y="30" width="32" height="80" rx="6" fill="#ffffff" />
        <rect x="64" y="54" width="80" height="32" rx="6" fill="#ffffff" />
      </g>
    </Frame>
  )
}

/* --- Secrétaire : accueil, horloge, bureau, calendrier --- */
export function ArtSecretaire() {
  return (
    <Frame bg="#fbd9cd" floor="#e2c6ba">
      <Window x={64} y={44} />
      <Plant x={350} y={190} />
      <g transform="translate(500 92)">
        <circle cx="58" cy="58" r="58" fill="#ffffff" />
        <path
          d="M58 30 V58 L82 74"
          fill="none"
          stroke="#141414"
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <g transform="translate(930 80)">
        <rect width="200" height="132" rx="16" fill="#ffffff" />
        <path d="M0 16 A16 16 0 0 1 16 0 H184 A16 16 0 0 1 200 16 V34 H0 Z" fill="#f0664a" />
        <CalendarCells />
      </g>
      <g transform="translate(600 196)">
        <rect x="0" y="18" width="560" height="18" rx="9" fill="#141414" />
        <rect x="34" y="36" width="500" height="96" rx="16" fill="#ffffff" />
        <rect x="66" y="84" width="436" height="20" rx="10" fill="#f0664a" />
        <rect x="176" y="-58" width="150" height="80" rx="12" fill="#141414" />
        <rect x="186" y="-48" width="130" height="60" rx="8" fill="#9dc6f0" />
        <rect x="236" y="22" width="30" height="16" rx="4" fill="#141414" />
      </g>
    </Frame>
  )
}

/* --- Médecin : salle d'examen, stéthoscope, électrocardiogramme --- */
export function ArtMedecin() {
  return (
    <Frame bg="#c9d4fb" floor="#adb9e0">
      <Window x={64} y={44} />
      <Plant x={330} y={190} />
      <g transform="translate(600 60)">
        <rect width="112" height="112" rx="20" fill="#ffffff" />
        <rect x="48" y="22" width="18" height="68" rx="5" fill="#e0483c" />
        <rect x="23" y="47" width="68" height="18" rx="5" fill="#e0483c" />
      </g>
      <g transform="translate(760 60)">
        <path
          d="M20 0 V50 a36 36 0 0 0 72 0 V0"
          fill="none"
          stroke="#141414"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M56 86 C 56 158 104 218 156 218"
          fill="none"
          stroke="#141414"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <circle cx="168" cy="218" r="17" fill="#141414" />
      </g>
      <g transform="translate(470 246)">
        <rect x="34" y="0" width="12" height="46" fill="#141414" />
        <rect x="238" y="0" width="12" height="46" fill="#141414" />
        <rect x="0" y="-18" width="284" height="22" rx="11" fill="#ffffff" />
        <rect x="18" y="-38" width="80" height="24" rx="12" fill="#3b5bff" />
      </g>
      <rect x="790" y="278" width="370" height="16" rx="8" fill="#141414" />
      <g transform="translate(856 168)">
        <rect width="182" height="114" rx="16" fill="#141414" />
        <rect x="12" y="12" width="158" height="72" rx="8" fill="#ffffff" />
        <polyline
          points="26,50 46,50 56,28 68,74 80,50 102,50 112,36 124,66 136,50 158,50"
          fill="none"
          stroke="#e0483c"
          strokeWidth="5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <rect x="80" y="114" width="22" height="30" fill="#141414" />
      </g>
    </Frame>
  )
}
