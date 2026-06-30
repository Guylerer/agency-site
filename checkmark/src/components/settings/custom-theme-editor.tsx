'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { cn } from '@/lib/utils'
import { RotateCcw, ChevronDown } from 'lucide-react'

export interface CustomTheme {
  '--color-canvas':        string
  '--color-surface':       string
  '--color-elevated':      string
  '--color-accent':        string
  '--color-accent-hover':  string
  '--color-ink':           string
  '--color-muted':         string
  '--color-faint':         string
  '--color-line':          string
  '--color-danger':        string
  '--color-success':       string
  '--color-warning':       string
  density:  'comfortable' | 'compact'
  radius:   'rounded' | 'sharp'
}

export const DARK_DEFAULTS: CustomTheme = {
  '--color-canvas':        '#0A0A0C',
  '--color-surface':       '#141418',
  '--color-elevated':      '#1C1C22',
  '--color-accent':        '#6366F1',
  '--color-accent-hover':  '#7E80F4',
  '--color-ink':           '#F5F5F7',
  '--color-muted':         '#9B9BA6',
  '--color-faint':         '#63636E',
  '--color-line':          '#26262E',
  '--color-danger':        '#F87171',
  '--color-success':       '#34D399',
  '--color-warning':       '#FBBF24',
  density: 'comfortable',
  radius:  'rounded',
}

export const LIGHT_DEFAULTS: CustomTheme = {
  '--color-canvas':        '#FEFCF9',
  '--color-surface':       '#FFFFFF',
  '--color-elevated':      '#FAF7F2',
  '--color-accent':        '#C07B95',
  '--color-accent-hover':  '#A8627D',
  '--color-ink':           '#1C1714',
  '--color-muted':         '#6B5E52',
  '--color-faint':         '#A0917F',
  '--color-line':          '#E5DDD2',
  '--color-danger':        '#B85050',
  '--color-success':       '#5A9E80',
  '--color-warning':       '#C4914A',
  density: 'comfortable',
  radius:  'rounded',
}

const QUICK_COLORS = [
  '#6366F1','#8B5CF6','#A855F7','#EC4899','#F43F5E',
  '#F97316','#F59E0B','#10B981','#14B8A6','#0EA5E9',
  '#3B82F6','#FFFFFF','#D1D5DB','#6B7280','#374151',
  '#111827','#0A0A0C','#1C1C22','#000000','#F5F5F7',
]

const TOKEN_GROUPS: { label: string; tokens: { key: keyof CustomTheme; label: string }[] }[] = [
  {
    label: 'Backgrounds',
    tokens: [
      { key: '--color-canvas',   label: 'Canvas' },
      { key: '--color-surface',  label: 'Cards' },
      { key: '--color-elevated', label: 'Elevated' },
    ],
  },
  {
    label: 'Text',
    tokens: [
      { key: '--color-ink',   label: 'Primary text' },
      { key: '--color-muted', label: 'Secondary text' },
      { key: '--color-faint', label: 'Tertiary text' },
    ],
  },
  {
    label: 'Accent',
    tokens: [
      { key: '--color-accent',       label: 'Accent' },
      { key: '--color-accent-hover', label: 'Accent hover' },
    ],
  },
  {
    label: 'Borders & Status',
    tokens: [
      { key: '--color-line',    label: 'Border' },
      { key: '--color-success', label: 'Success' },
      { key: '--color-warning', label: 'Warning' },
      { key: '--color-danger',  label: 'Danger' },
    ],
  },
]

export function applyCustomTheme(theme: CustomTheme) {
  const root = document.documentElement
  const keys: (keyof CustomTheme)[] = [
    '--color-canvas','--color-surface','--color-elevated',
    '--color-accent','--color-accent-hover',
    '--color-ink','--color-muted','--color-faint','--color-line',
    '--color-danger','--color-success','--color-warning',
  ]
  keys.forEach(k => root.style.setProperty(k as string, theme[k] as string))
  root.setAttribute('data-density', theme.density)
  root.setAttribute('data-radius', theme.radius)
}

interface ColorSwatchProps {
  value: string
  onChange: (v: string) => void
  label: string
}

function ColorSwatch({ value, onChange, label }: ColorSwatchProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [hex, setHex] = useState(value)

  useEffect(() => { setHex(value) }, [value])

  useEffect(() => {
    if (!open) return
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', h)
    document.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k) }
  }, [open])

  const commit = (v: string) => {
    if (/^#[0-9A-Fa-f]{6}$/.test(v)) { setHex(v); onChange(v) }
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-2 w-full px-3 py-2 rounded-xl bg-elevated border border-line-soft hover:border-line transition-colors group"
      >
        <span
          className="h-5 w-5 rounded-full border border-black/20 flex-shrink-0 transition-transform group-hover:scale-110"
          style={{ background: value }}
        />
        <span className="text-xs text-muted flex-1 text-left">{label}</span>
        <span className="text-[10px] font-mono text-faint">{value.toUpperCase()}</span>
        <ChevronDown className={cn('h-3 w-3 text-faint transition-transform flex-shrink-0', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-2 z-50 w-64 bg-surface border border-line rounded-2xl shadow-2xl p-4 space-y-3 animate-slide-up">
          {/* Native color wheel */}
          <div className="flex items-center gap-3">
            <div className="relative h-12 w-12 rounded-xl overflow-hidden border border-line-soft flex-shrink-0">
              <input
                ref={inputRef}
                type="color"
                value={value}
                onChange={e => { setHex(e.target.value); onChange(e.target.value) }}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
              <span className="absolute inset-0 rounded-xl" style={{ background: value }} />
              <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-white/60">
                <svg viewBox="0 0 20 20" className="h-5 w-5 drop-shadow" fill="none">
                  <circle cx="10" cy="10" r="9" stroke="white" strokeWidth="1.5" strokeDasharray="3 2"/>
                </svg>
              </span>
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold text-ink mb-1">{label}</p>
              <div className="flex items-center gap-1.5 bg-elevated border border-line-soft rounded-lg px-2 py-1.5">
                <span className="text-xs text-faint">#</span>
                <input
                  type="text"
                  value={hex.replace('#', '')}
                  onChange={e => { const v = '#' + e.target.value.replace(/[^0-9A-Fa-f]/g,'').slice(0,6); setHex(v); if (v.length === 7) onChange(v) }}
                  onBlur={() => commit(hex)}
                  className="flex-1 text-xs font-mono text-ink bg-transparent outline-none w-full"
                  maxLength={6}
                  placeholder="6366F1"
                />
              </div>
            </div>
          </div>

          {/* Quick presets */}
          <div>
            <p className="text-[10px] text-faint uppercase tracking-wider mb-2">Quick pick</p>
            <div className="grid grid-cols-10 gap-1.5">
              {QUICK_COLORS.map(c => (
                <button
                  key={c}
                  onClick={() => { onChange(c); setHex(c); setOpen(false) }}
                  className={cn(
                    'h-5 w-5 rounded-full border border-black/20 transition-transform hover:scale-125',
                    value === c && 'ring-2 ring-offset-1 ring-accent ring-offset-surface'
                  )}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>

          {/* Open native picker CTA */}
          <button
            onClick={() => inputRef.current?.click()}
            className="w-full py-2 rounded-xl text-xs font-medium text-center text-muted bg-elevated border border-line hover:text-ink transition-colors"
          >
            Open full color wheel ↗
          </button>
        </div>
      )}
    </div>
  )
}

interface CustomThemeEditorProps {
  value: CustomTheme
  onChange: (t: CustomTheme) => void
  onReset: (base: 'dark' | 'light') => void
}

export function CustomThemeEditor({ value, onChange, onReset }: CustomThemeEditorProps) {
  const set = useCallback((k: keyof CustomTheme, v: string) => {
    onChange({ ...value, [k]: v })
  }, [value, onChange])

  return (
    <div className="space-y-5 pt-1">
      {TOKEN_GROUPS.map(group => (
        <div key={group.label}>
          <p className="text-[10px] font-bold text-faint uppercase tracking-wider mb-2">{group.label}</p>
          <div className="space-y-1.5">
            {group.tokens.map(({ key, label }) => (
              <ColorSwatch
                key={key}
                label={label}
                value={value[key] as string}
                onChange={v => set(key, v)}
              />
            ))}
          </div>
        </div>
      ))}

      {/* Layout options */}
      <div>
        <p className="text-[10px] font-bold text-faint uppercase tracking-wider mb-2">Layout</p>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <p className="text-xs text-muted mb-1.5">Density</p>
            <div className="flex bg-elevated border border-line-soft rounded-xl p-0.5 gap-0.5">
              {(['comfortable', 'compact'] as const).map(d => (
                <button
                  key={d}
                  onClick={() => set('density', d)}
                  className={cn(
                    'flex-1 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors',
                    value.density === d ? 'bg-accent text-white' : 'text-muted hover:text-ink'
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs text-muted mb-1.5">Corners</p>
            <div className="flex bg-elevated border border-line-soft rounded-xl p-0.5 gap-0.5">
              {(['rounded', 'sharp'] as const).map(r => (
                <button
                  key={r}
                  onClick={() => set('radius', r)}
                  className={cn(
                    'flex-1 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors',
                    value.radius === r ? 'bg-accent text-white' : 'text-muted hover:text-ink'
                  )}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Reset buttons */}
      <div className="flex gap-2 pt-1">
        <button
          onClick={() => onReset('dark')}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium text-muted bg-elevated border border-line hover:text-ink transition-colors"
        >
          <RotateCcw className="h-3 w-3" /> Reset to Dark
        </button>
        <button
          onClick={() => onReset('light')}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium text-muted bg-elevated border border-line hover:text-ink transition-colors"
        >
          <RotateCcw className="h-3 w-3" /> Reset to Light
        </button>
      </div>
    </div>
  )
}
