/* ================================================================== */
/*  Odontogramme — schéma dentaire (notation FDI)                     */
/*  Affiché uniquement pour les cabinets dentaires.                   */
/* ================================================================== */

import { useState } from 'react'
import './Odontogram.css'

/* États possibles d'une dent. */
export const TOOTH_STATES = ['healthy', 'caries', 'filled', 'crown', 'missing', 'implant'] as const
export type ToothState = (typeof TOOTH_STATES)[number]

const UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28]
const LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38]

type Props = {
  value: Record<string, string>
  onChange: (next: Record<string, string>) => void
  label: (key: string) => string
  readOnly?: boolean
}

export default function Odontogram({ value, onChange, label, readOnly = false }: Props) {
  const [selected, setSelected] = useState<number | null>(null)

  const stateOf = (tooth: number) => (value[String(tooth)] as ToothState) || 'healthy'

  const apply = (tooth: number, state: ToothState) => {
    const next = { ...value }
    if (state === 'healthy') delete next[String(tooth)]
    else next[String(tooth)] = state
    onChange(next)
  }

  const renderArch = (teeth: number[]) =>
    teeth.map((tooth) => (
      <button
        key={tooth}
        type="button"
        className={
          'odonto__tooth odonto__tooth--' +
          stateOf(tooth) +
          (selected === tooth ? ' odonto__tooth--sel' : '')
        }
        onClick={() => !readOnly && setSelected(selected === tooth ? null : tooth)}
        aria-pressed={selected === tooth}
        aria-label={String(tooth)}
      >
        <span className="odonto__num">{tooth}</span>
      </button>
    ))

  return (
    <div className="odonto">
      <div className="odonto__arch">{renderArch(UPPER)}</div>
      <div className="odonto__arch">{renderArch(LOWER)}</div>

      {!readOnly && (
        <div className="odonto__palette">
          {selected === null ? (
            <span className="odonto__hint">{label('pf.odontogramHint')}</span>
          ) : (
            <>
              <span className="odonto__sel">{selected}</span>
              {TOOTH_STATES.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={'odonto__state odonto__state--' + s + (stateOf(selected) === s ? ' is-on' : '')}
                  onClick={() => apply(selected, s)}
                >
                  {label('pf.tooth.' + s)}
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  )
}
