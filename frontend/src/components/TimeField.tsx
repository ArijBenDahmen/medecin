import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ICONS, Icon } from './Icon'
import './TimeField.css'

const pad = (n: number) => String(n).padStart(2, '0')

function parseTime(v: string) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(v)
  if (!m) return null
  const h = Number(m[1])
  const mi = Number(m[2])
  if (h < 0 || h > 23 || mi < 0 || mi > 59) return null
  return { h, mi }
}

const GRID_STEP = 30
const MIN_STEP = 15

type Props = {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  disabled?: boolean
  ariaLabel?: string
}

export default function TimeField({
  value,
  onChange,
  placeholder = 'hh:mm',
  disabled,
  ariaLabel
}: Props) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const [text, setText] = useState('')
  const [view, setView] = useState({ h: 9, mi: 0 })

  const anchorRef = useRef<HTMLDivElement>(null)
  const popRef = useRef<HTMLDivElement>(null)

  /* synchronise le texte affiché avec la valeur */
  useEffect(() => {
    const p = parseTime(value)
    setText(p ? `${pad(p.h)}:${pad(p.mi)}` : '')
    if (p) setView(p)
  }, [value])

  const openPop = () => {
    const r = anchorRef.current?.getBoundingClientRect()
    if (r) {
      const width = 276
      const height = 322
      const left = Math.min(Math.max(12, r.left), Math.max(12, window.innerWidth - width - 12))
      const top = window.innerHeight - r.bottom > height ? r.bottom + 8 : Math.max(12, r.top - height - 8)
      setPos({ top, left })
    }
    setOpen(true)
  }

  /* fermeture au clic extérieur, à Échap et au défilement */
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (anchorRef.current?.contains(target) || popRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onScroll = () => setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onScroll)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onScroll)
    }
  }, [open])

  const commit = (h: number, mi: number) => {
    const nh = ((h % 24) + 24) % 24
    const nm = ((mi % 60) + 60) % 60
    setView({ h: nh, mi: nm })
    onChange(`${pad(nh)}:${pad(nm)}`)
  }

  const handleType = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 4)
    let out = digits
    if (digits.length > 2) out = `${digits.slice(0, 2)}:${digits.slice(2)}`
    setText(out)

    if (digits.length === 4) {
      const h = Number(digits.slice(0, 2))
      const mi = Number(digits.slice(2))
      if (h <= 23 && mi <= 59) {
        onChange(`${pad(h)}:${pad(mi)}`)
        setView({ h, mi })
      }
    } else if (digits.length === 0) {
      onChange('')
    }
  }

  const quick: string[] = []
  for (let t = 8 * 60; t <= 19 * 60 + 30; t += GRID_STEP) {
    quick.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`)
  }

  const pop = (
    <div
      className="timefield__pop"
      ref={popRef}
      style={{ top: pos.top, left: pos.left }}
      role="dialog"
      aria-label="Choix de l'heure"
    >
      <div className="timefield__steppers">
        <div className="timefield__step">
          <button
            type="button"
            className="timefield__chev timefield__chev--up"
            onClick={() => commit(view.h + 1, view.mi)}
            aria-label="Heure suivante"
          >
            <Icon path={ICONS.chevronDown} size={15} />
          </button>
          <span className="timefield__num">{pad(view.h)}</span>
          <button
            type="button"
            className="timefield__chev"
            onClick={() => commit(view.h - 1, view.mi)}
            aria-label="Heure précédente"
          >
            <Icon path={ICONS.chevronDown} size={15} />
          </button>
          <span className="timefield__unit">Heure</span>
        </div>

        <span className="timefield__colon">:</span>

        <div className="timefield__step">
          <button
            type="button"
            className="timefield__chev timefield__chev--up"
            onClick={() => commit(view.h, view.mi + MIN_STEP)}
            aria-label="Minutes suivantes"
          >
            <Icon path={ICONS.chevronDown} size={15} />
          </button>
          <span className="timefield__num">{pad(view.mi)}</span>
          <button
            type="button"
            className="timefield__chev"
            onClick={() => commit(view.h, view.mi - MIN_STEP)}
            aria-label="Minutes précédentes"
          >
            <Icon path={ICONS.chevronDown} size={15} />
          </button>
          <span className="timefield__unit">Minute</span>
        </div>
      </div>

      <div className="timefield__quick">
        {quick.map((t) => (
          <button
            key={t}
            type="button"
            className={'timefield__chip' + (value === t ? ' timefield__chip--active' : '')}
            onClick={() => {
              onChange(t)
              setOpen(false)
            }}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="timefield__foot">
        <button
          type="button"
          className="timefield__link"
          onClick={() => {
            const d = new Date()
            commit(d.getHours(), d.getMinutes())
          }}
        >
          Maintenant
        </button>
        <button
          type="button"
          className="timefield__link"
          onClick={() => {
            onChange('')
            setOpen(false)
          }}
        >
          Effacer
        </button>
      </div>
    </div>
  )

  return (
    <div className="timefield" ref={anchorRef}>
      <div className="timefield__control">
        <input
          className="input timefield__input"
          type="text"
          inputMode="numeric"
          disabled={disabled}
          placeholder={placeholder}
          value={text}
          aria-label={ariaLabel}
          onChange={(e) => handleType(e.target.value)}
          onFocus={() => {
            if (!open) openPop()
          }}
        />
        <button
          type="button"
          className="timefield__btn"
          disabled={disabled}
          onClick={() => (open ? setOpen(false) : openPop())}
          aria-label="Ouvrir le sélecteur d'heure"
        >
          <Icon path={ICONS.clock} size={17} />
        </button>
      </div>
      {open && createPortal(pop, document.body)}
    </div>
  )
}
