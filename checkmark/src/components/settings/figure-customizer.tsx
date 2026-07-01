'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Loader2, AlertCircle, ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  FigureConfig, DEFAULT_FIGURE,
  SKIN_TONES, HAIR_COLORS, TOP_COLORS,
  HAIR_STYLE_KEYS, EYE_STYLE_KEYS, BROW_STYLE_KEYS, MOUTH_STYLE_KEYS,
  encodeFigureConfig, decodeFigureConfig, isFigureUrl,
} from '@/lib/avatar-figure'
import { AVATAR_PRESETS, GRADIENT_PRESETS, SOLID_PRESETS } from '@/lib/avatar-presets'
import { AvatarFigure } from '@/components/ui/avatar-figure'
import { updateProfile } from '@/app/actions/profile'

// ── label maps ──────────────────────────────────────────────────────────────

const HAIR_LABELS: Record<string, string> = {
  'hair-short': 'Short', 'hair-long':  'Long',  'hair-curly': 'Curly',
  'hair-afro':  'Afro',  'hair-bun':   'Bun',   'hair-wavy':  'Wavy',
  'hair-buzz':  'Buzz',  'hair-bald':  'Bald',
}
const EYE_LABELS: Record<string, string> = {
  'eye-round': 'Round', 'eye-almond': 'Almond', 'eye-wide': 'Wide', 'eye-sleepy': 'Sleepy',
}
const BROW_LABELS: Record<string, string> = {
  'brow-arch': 'Arch', 'brow-straight': 'Straight', 'brow-thick': 'Thick',
}
const MOUTH_LABELS: Record<string, string> = {
  'mouth-smile': 'Smile', 'mouth-beam': 'Beam', 'mouth-smirk': 'Smirk', 'mouth-neutral': 'Neutral',
}

// ── Section header ────────────────────────────────────────────────────────────

function SectionHead({ label }: { label: string }) {
  return (
    <p className="text-[10px] font-bold uppercase tracking-widest text-faint mb-2.5">{label}</p>
  )
}

// ── Pill option button ────────────────────────────────────────────────────────

function Pill({
  label, selected, onClick,
}: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 border',
        selected
          ? 'bg-accent/12 border-accent/50 text-accent'
          : 'border-line text-muted hover:text-ink hover:border-accent/30 hover:bg-elevated/60'
      )}
    >
      {label}
    </button>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

interface FigureCustomizerProps {
  currentAvatarUrl: string | null
  onSaved:  (newAvatarUrl: string) => void
  onCancel: () => void
  onBack:   () => void
}

export function FigureCustomizer({
  currentAvatarUrl,
  onSaved,
  onCancel,
  onBack,
}: FigureCustomizerProps) {
  const [cfg, setCfg] = useState<FigureConfig>(() =>
    (isFigureUrl(currentAvatarUrl) ? decodeFigureConfig(currentAvatarUrl) : null) ?? DEFAULT_FIGURE
  )
  const [saving, setSaving]     = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const set = <K extends keyof FigureConfig>(k: K, v: FigureConfig[K]) =>
    setCfg(prev => ({ ...prev, [k]: v }))

  const handleSave = async () => {
    setSaving(true)
    setErrorMsg(null)
    try {
      const avatarUrl = encodeFigureConfig(cfg)
      await updateProfile({ avatar_url: avatarUrl })
      window.dispatchEvent(new CustomEvent('avatar-updated', { detail: { avatarUrl } }))
      onSaved(avatarUrl)
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
      className="bg-surface rounded-xl border border-line overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-line">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-faint hover:text-ink hover:bg-elevated transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h3 className="text-sm font-semibold text-ink">Figure avatar</h3>
        </div>
        <span className="text-[10px] text-faint tracking-wide">Preview updates live</span>
      </div>

      {/* Scrollable body */}
      <div className="overflow-y-auto max-h-[540px]">
        <div className="px-6 py-5 space-y-5">

          {/* ── Live preview ── */}
          <div className="flex items-end gap-3">
            <div className="overflow-hidden rounded-2xl flex-shrink-0 shadow-md">
              <AvatarFigure config={cfg} size={72} crop />
            </div>
            <div className="overflow-hidden rounded-xl flex-shrink-0">
              <AvatarFigure config={cfg} size={44} crop />
            </div>
            <div className="overflow-hidden rounded-lg flex-shrink-0">
              <AvatarFigure config={cfg} size={30} crop />
            </div>
            <span className="text-[10px] text-faint mb-1 ml-1">Preview</span>
          </div>

          {/* ── Background ── */}
          <div>
            <SectionHead label="Background" />
            <div className="grid grid-cols-9 gap-1.5 mb-1.5">
              {GRADIENT_PRESETS.map(p => (
                <button
                  key={p.key}
                  type="button"
                  title={p.label}
                  onClick={() => set('bgPreset', p.key)}
                  className={cn(
                    'relative h-8 w-8 rounded-lg transition-all duration-150 flex items-center justify-center',
                    cfg.bgPreset === p.key
                      ? 'scale-110 ring-2 ring-white/70 ring-offset-1 shadow-md'
                      : 'opacity-70 hover:opacity-100 hover:scale-[1.08]'
                  )}
                  style={{ background: p.bg }}
                >
                  {cfg.bgPreset === p.key && (
                    <div className="flex items-center justify-center h-4 w-4 rounded-full bg-white/30">
                      <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />
                    </div>
                  )}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-9 gap-1.5">
              {SOLID_PRESETS.map(p => (
                <button
                  key={p.key}
                  type="button"
                  title={p.label}
                  onClick={() => set('bgPreset', p.key)}
                  className={cn(
                    'relative h-8 w-8 rounded-lg transition-all duration-150 flex items-center justify-center',
                    cfg.bgPreset === p.key
                      ? 'scale-110 ring-2 ring-white/70 ring-offset-1 shadow-md'
                      : 'opacity-70 hover:opacity-100 hover:scale-[1.08]'
                  )}
                  style={{ background: p.bg }}
                >
                  {cfg.bgPreset === p.key && (
                    <div className="flex items-center justify-center h-4 w-4 rounded-full bg-white/30">
                      <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* ── Skin tone ── */}
          <div>
            <SectionHead label="Skin tone" />
            <div className="flex gap-2">
              {Object.entries(SKIN_TONES).map(([key, tone]) => (
                <button
                  key={key}
                  type="button"
                  title={tone.label}
                  onClick={() => set('skinTone', key)}
                  className={cn(
                    'h-9 w-9 rounded-full transition-all duration-150 border-2 flex-shrink-0',
                    cfg.skinTone === key
                      ? 'border-white scale-110 shadow-lg ring-2 ring-accent/50 ring-offset-1'
                      : 'border-transparent hover:scale-[1.08] hover:border-white/30'
                  )}
                  style={{ background: tone.face }}
                />
              ))}
            </div>
          </div>

          {/* ── Hair style ── */}
          <div>
            <SectionHead label="Hair style" />
            <div className="grid grid-cols-4 gap-2">
              {HAIR_STYLE_KEYS.map(hs => (
                <button
                  key={hs}
                  type="button"
                  onClick={() => set('hairStyle', hs)}
                  className={cn(
                    'flex flex-col items-center gap-1 py-1.5 px-1 rounded-xl border transition-all duration-150',
                    cfg.hairStyle === hs
                      ? 'border-accent/50 bg-accent/8 ring-1 ring-accent/30'
                      : 'border-line hover:border-accent/30 hover:bg-elevated/60'
                  )}
                >
                  <div className="overflow-hidden rounded-lg w-11 h-11 flex-shrink-0">
                    <AvatarFigure config={{ ...cfg, hairStyle: hs }} size={44} crop />
                  </div>
                  <span className="text-[10px] text-faint font-medium leading-tight">{HAIR_LABELS[hs]}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ── Hair color ── */}
          <div>
            <SectionHead label="Hair color" />
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(HAIR_COLORS).map(([key, col]) => (
                <button
                  key={key}
                  type="button"
                  title={col.label}
                  onClick={() => set('hairColor', key)}
                  className={cn(
                    'h-8 w-8 rounded-full transition-all duration-150 border-2 flex-shrink-0',
                    cfg.hairColor === key
                      ? 'border-white scale-110 shadow-md ring-2 ring-accent/40 ring-offset-1'
                      : 'border-transparent hover:scale-[1.08] hover:border-white/30'
                  )}
                  style={{ background: col.fill }}
                />
              ))}
            </div>
          </div>

          {/* ── Face features ── */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <SectionHead label="Eyes" />
              <div className="flex flex-col gap-1.5">
                {EYE_STYLE_KEYS.map(k => (
                  <Pill key={k} label={EYE_LABELS[k]} selected={cfg.eyeStyle === k} onClick={() => set('eyeStyle', k)} />
                ))}
              </div>
            </div>
            <div>
              <SectionHead label="Brows" />
              <div className="flex flex-col gap-1.5">
                {BROW_STYLE_KEYS.map(k => (
                  <Pill key={k} label={BROW_LABELS[k]} selected={cfg.browStyle === k} onClick={() => set('browStyle', k)} />
                ))}
              </div>
            </div>
            <div>
              <SectionHead label="Mouth" />
              <div className="flex flex-col gap-1.5">
                {MOUTH_STYLE_KEYS.map(k => (
                  <Pill key={k} label={MOUTH_LABELS[k]} selected={cfg.mouthStyle === k} onClick={() => set('mouthStyle', k)} />
                ))}
              </div>
            </div>
          </div>

          {/* ── Top / shirt color ── */}
          <div>
            <SectionHead label="Top color" />
            <div className="flex flex-wrap gap-2">
              {Object.entries(TOP_COLORS).map(([key, col]) => (
                <button
                  key={key}
                  type="button"
                  title={col.label}
                  onClick={() => set('topColor', key)}
                  className={cn(
                    'h-8 w-8 rounded-lg transition-all duration-150 border-2 flex-shrink-0',
                    cfg.topColor === key
                      ? 'border-white scale-110 shadow-md ring-2 ring-accent/40 ring-offset-1'
                      : 'border-transparent hover:scale-[1.08] hover:border-white/30'
                  )}
                  style={{ background: col.fill }}
                />
              ))}
            </div>
          </div>

          {/* ── Glasses ── */}
          <div>
            <SectionHead label="Glasses" />
            <div className="flex gap-2">
              {(['none', 'glasses', 'sunglasses'] as const).map(g => (
                <Pill
                  key={g}
                  label={g === 'none' ? 'None' : g === 'glasses' ? 'Glasses' : 'Sunglasses'}
                  selected={cfg.glasses === g}
                  onClick={() => set('glasses', g)}
                />
              ))}
            </div>
          </div>

          {/* ── Beard ── */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-ink">Beard</p>
              <p className="text-xs text-faint">Add a beard to your avatar</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={cfg.beard}
              onClick={() => set('beard', !cfg.beard)}
              className={cn(
                'relative h-6 w-11 rounded-full flex-shrink-0 transition-colors duration-200',
                cfg.beard ? 'bg-accent' : 'bg-elevated border border-line'
              )}
            >
              <span className={cn(
                'absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200',
                cfg.beard ? 'translate-x-5' : 'translate-x-0'
              )} />
            </button>
          </div>

          {/* Error */}
          {errorMsg && (
            <div className="flex items-center gap-2 text-sm text-danger">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              {errorMsg}
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-line bg-surface">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-lg text-sm text-muted border border-line hover:bg-elevated hover:text-ink transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold bg-accent text-white hover:bg-accent-hover disabled:opacity-60 transition-colors"
        >
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Save avatar
        </button>
      </div>
    </motion.div>
  )
}
