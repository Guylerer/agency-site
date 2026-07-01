'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Loader2, AlertCircle, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { AVATAR_PRESETS, GRADIENT_PRESETS, SOLID_PRESETS } from '@/lib/avatar-presets'
import { updateProfile } from '@/app/actions/profile'

interface AvatarCustomizerProps {
  initials: string
  autoColorClass: string
  currentPresetKey: string | null
  onSaved: (newAvatarUrl: string | null) => void
  onCancel: () => void
  onCreateFigure?: () => void
}

const PREVIEW_CONFIGS = [
  { size: 56, textSize: '18px', radius: '12px' },
  { size: 36, textSize: '12px', radius: '10px' },
  { size: 24, textSize: '9px',  radius: '6px'  },
]

export function AvatarCustomizer({
  initials,
  autoColorClass,
  currentPresetKey,
  onSaved,
  onCancel,
  onCreateFigure,
}: AvatarCustomizerProps) {
  const [selected, setSelected] = useState<string | null>(currentPresetKey)
  const [saving, setSaving]     = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const selectedBg = selected
    ? AVATAR_PRESETS.find(p => p.key === selected)?.bg ?? null
    : null

  const handleSave = async () => {
    setSaving(true)
    setErrorMsg(null)
    try {
      const avatarUrl = selected ? `cfg:${selected}` : null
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
      className="bg-surface rounded-xl border border-line p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">Avatar style</h3>
        <span className="text-[10px] text-faint tracking-wide">Preview updates live</span>
      </div>

      {/* Live preview at 3 sizes */}
      <div className="flex items-end gap-3">
        {PREVIEW_CONFIGS.map(({ size, textSize, radius }) => (
          <div
            key={size}
            className={cn(
              'flex items-center justify-center font-bold select-none flex-shrink-0 transition-all duration-300',
              selectedBg ? 'text-white' : autoColorClass
            )}
            style={{
              width: size,
              height: size,
              borderRadius: radius,
              fontSize: textSize,
              fontWeight: 700,
              background: selectedBg ?? undefined,
            }}
          >
            {initials}
          </div>
        ))}
        <span className="text-[10px] text-faint mb-1 ml-1">Preview</span>
      </div>

      {/* Gradient presets */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-faint mb-2.5">Gradient</p>
        <div className="grid grid-cols-6 gap-2">
          {GRADIENT_PRESETS.map(preset => (
            <button
              key={preset.key}
              type="button"
              onClick={() => setSelected(preset.key)}
              title={preset.label}
              aria-label={preset.label}
              className={cn(
                'relative h-10 w-10 rounded-xl transition-all duration-150 ease-out flex items-center justify-center',
                selected === preset.key
                  ? 'scale-110 ring-2 ring-white/70 ring-offset-2 shadow-lg'
                  : 'opacity-75 hover:opacity-100 hover:scale-[1.08] hover:shadow-md'
              )}
              style={{ background: preset.bg }}
            >
              {selected === preset.key && (
                <motion.div
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.15, ease: 'backOut' }}
                  className="flex items-center justify-center h-5 w-5 rounded-full bg-white/30"
                >
                  <Check className="h-3 w-3 text-white" strokeWidth={3} />
                </motion.div>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Solid presets */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-faint mb-2.5">Solid</p>
        <div className="grid grid-cols-6 gap-2">
          {SOLID_PRESETS.map(preset => (
            <button
              key={preset.key}
              type="button"
              onClick={() => setSelected(preset.key)}
              title={preset.label}
              aria-label={preset.label}
              className={cn(
                'relative h-10 w-10 rounded-xl transition-all duration-150 ease-out flex items-center justify-center',
                selected === preset.key
                  ? 'scale-110 ring-2 ring-white/70 ring-offset-2 shadow-lg'
                  : 'opacity-75 hover:opacity-100 hover:scale-[1.08] hover:shadow-md'
              )}
              style={{ background: preset.bg }}
            >
              {selected === preset.key && (
                <motion.div
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.15, ease: 'backOut' }}
                  className="flex items-center justify-center h-5 w-5 rounded-full bg-white/30"
                >
                  <Check className="h-3 w-3 text-white" strokeWidth={3} />
                </motion.div>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Default / auto option */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-faint mb-2.5">Default</p>
        <button
          type="button"
          onClick={() => setSelected(null)}
          className={cn(
            'flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs font-medium transition-all duration-150',
            selected === null
              ? 'border-accent/40 bg-accent/8 text-accent'
              : 'border-line text-muted hover:text-ink hover:border-accent/30 hover:bg-elevated/60'
          )}
        >
          <div
            className={cn(
              'h-6 w-6 rounded-lg flex items-center justify-center font-bold flex-shrink-0',
              autoColorClass
            )}
            style={{ fontSize: '9px' }}
          >
            {initials}
          </div>
          Auto-color (based on your name)
          {selected === null && <Check className="h-3.5 w-3.5 ml-1 flex-shrink-0" />}
        </button>
      </div>

      {/* Figure avatar entry point */}
      {onCreateFigure && (
        <div className="border-t border-line pt-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-faint mb-2.5">Illustrated</p>
          <button
            type="button"
            onClick={onCreateFigure}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-dashed border-accent/40 bg-accent/5 hover:bg-accent/10 text-accent transition-colors group"
          >
            <Sparkles className="h-4 w-4 flex-shrink-0" />
            <div className="text-left flex-1">
              <p className="text-sm font-semibold">Create figure avatar</p>
              <p className="text-xs opacity-70">Build a custom illustrated character</p>
            </div>
            <Check className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity" />
          </button>
        </div>
      )}

      {/* Error message */}
      {errorMsg && (
        <div className="flex items-center gap-2 text-sm text-danger">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          {errorMsg}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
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
