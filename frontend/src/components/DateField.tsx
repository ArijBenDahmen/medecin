import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ICONS, Icon } from './Icon'
import './DateField.css'

const MONTHS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'
]

const WEEK = ['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di']

const pad = (n: number) => String(n).padStart(2, '0')
const toIso = (y: number, mo: number, d: number) => `${y}-${pad(mo)}-${pad(d)}`

function parseIso(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null
  return { y, mo, d }
}

function systemToday() {
  const t = new Date()
  return { y: t.getFullYear(), mo: t.getMonth() + 1, d: t.getDate() }
}

type Props = {
  value: string
  onChange: (iso: string) => void
  placeholder?: string
  disabled?: boolean
  min?: string
  max?: string
  ariaLabel?: string
}

export default function DateField({
  value,
  onChange,
  placeholder = 'jj/mm/aaaa',
  disabled,
  min,
  max,
  ariaLabel
}: Props) {
  const today = useMemo(systemToday, [])
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const [text, setText] = useState('')
  const [view, setView] = useState({ y: today.y, mo: today.mo })

  const anchorRef = useRef<HTMLDivElement>(null)
  const popRef = useRef<HTMLDivElement>(null)

  /* synchronise le texte affiché avec la valeur ISO */
  useEffect(() => {
    const p = parseIso(value)
    setText(p ? `${pad(p.d)}/${pad(p.mo)}/${p.y}` : '')
    if (p) setView({ y: p.y, mo: p.mo })
  }, [value])

  const openCalendar = () => {
    const r = anchorRef.current?.getBoundingClientRect()
    if (r) {
      const width = 336
      const height = 388
      const left = Math.min(Math.max(12, r.left), Math.max(12, window.innerWidth - width - 12))
      const top = window.innerHeight - r.bottom > height ? r.bottom + 8 : Math.max(12, r.top - height - 8)
      setPos({ top, left })
    }
    setOpen(true)
  }

  /* fermeture au clic extérieur, à la touche Échap et au défilement */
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

  const blocked = (iso: string) => (min ? iso < min : false) || (max ? iso > max : false)

  const handleType = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 8)
    let out = digits
    if (digits.length > 4) out = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
    else if (digits.length > 2) out = `${digits.slice(0, 2)}/${digits.slice(2)}`
    setText(out)

    if (digits.length === 8) {
      const d = Number(digits.slice(0, 2))
      const mo = Number(digits.slice(2, 4))
      const y = Number(digits.slice(4))
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        const iso = toIso(y, mo, d)
        if (!blocked(iso)) {
          onChange(iso)
          setView({ y, mo })
        }
      }
    } else if (digits.length === 0) {
      onChange('')
    }
  }

  const pick = (y: number, mo: number, d: number) => {
    onChange(toIso(y, mo, d))
    setOpen(false)
  }

  const shiftMonth = (delta: number) => {
    setView((v) => {
      const m = v.mo + delta
      if (m < 1) return { y: v.y - 1, mo: 12 }
      if (m > 12) return { y: v.y + 1, mo: 1 }
      return { y: v.y, mo: m }
    })
  }

  const firstDow = (new Date(view.y, view.mo - 1, 1).getDay() + 6) % 7
  const daysInMonth = new Date(view.y, view.mo, 0).getDate()
  const selected = parseIso(value)
  const years = Array.from({ length: 122 }, (_, i) => today.y - 111 + i)

  const calendar = (
    <div
      className="datefield__pop"
      ref={popRef}
      style={{ top: pos.top, left: pos.left }}
      role="dialog"
      aria-label="Calendrier"
    >
      <div className="datefield__calhead">
        <button type="button" className="datefield__nav" onClick={() => shiftMonth(-1)} aria-label="Mois précédent">
          <Icon path={ICONS.chevronLeft} size={16} />
        </button>
        <select
          className="datefield__select"
          value={view.mo}
          onChange={(e) => setView((v) => ({ ...v, mo: Number(e.target.value) }))}
          aria-label="Mois"
        >
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </select>
        <select
          className="datefield__select datefield__select--year"
          value={view.y}
          onChange={(e) => setView((v) => ({ ...v, y: Number(e.target.value) }))}
          aria-label="Année"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        <button type="button" className="datefield__nav" onClick={() => shiftMonth(1)} aria-label="Mois suivant">
          <Icon path={ICONS.chevronRight} size={16} />
        </button>
      </div>

      <div className="datefield__week">
        {WEEK.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>

      <div className="datefield__grid">
        {Array.from({ length: firstDow }).map((_, i) => (
          <span key={`e${i}`} className="datefield__blank" />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
          const iso = toIso(view.y, view.mo, d)
          const isSelected = !!selected && selected.y === view.y && selected.mo === view.mo && selected.d === d
          const isToday = today.y === view.y && today.mo === view.mo && today.d === d
          const off = blocked(iso)
          return (
            <button
              key={d}
              type="button"
              disabled={off}
              className={
                'datefield__day' +
                (isSelected ? ' datefield__day--selected' : '') +
                (isToday && !isSelected ? ' datefield__day--today' : '')
              }
              onClick={() => pick(view.y, view.mo, d)}
            >
              {d}
            </button>
          )
        })}
      </div>

      <div className="datefield__calfoot">
        <button
          type="button"
          className="datefield__link"
          onClick={() => {
            setView({ y: today.y, mo: today.mo })
            pick(today.y, today.mo, today.d)
          }}
        >
          Aujourd'hui
        </button>
        <button
          type="button"
          className="datefield__link"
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
    <div className="datefield" ref={anchorRef}>
      <div className="datefield__control">
        <input
          className="input datefield__input"
          type="text"
          inputMode="numeric"
          disabled={disabled}
          placeholder={placeholder}
          value={text}
          aria-label={ariaLabel}
          onChange={(e) => handleType(e.target.value)}
          onFocus={() => {
            if (!open) openCalendar()
          }}
        />
        <button
          type="button"
          className="datefield__btn"
          disabled={disabled}
          onClick={() => (open ? setOpen(false) : openCalendar())}
          aria-label="Ouvrir le calendrier"
        >
          <Icon path={ICONS.calendar} size={17} />
        </button>
      </div>
      {open && createPortal(calendar, document.body)}
    </div>
  )
}
