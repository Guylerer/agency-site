// ─────────────────────────────────────────────────────────────────────────────
// Avatar Figure — config types & palette definitions
// All SVG paths are defined in avatar-figure.tsx
// ─────────────────────────────────────────────────────────────────────────────

export type GlassesStyle = 'none' | 'glasses' | 'sunglasses'

export interface FigureConfig {
  skinTone:   string        // key from SKIN_TONES
  hairStyle:  string        // key from HAIR_STYLES
  hairColor:  string        // key from HAIR_COLORS
  eyeStyle:   string        // key from EYE_STYLES
  browStyle:  string        // key from BROW_STYLES
  mouthStyle: string        // key from MOUTH_STYLES
  topColor:   string        // key from TOP_COLORS
  glasses:    GlassesStyle
  beard:      boolean
  bgPreset:   string        // key from AVATAR_PRESETS (gradient/solid)
}

export const DEFAULT_FIGURE: FigureConfig = {
  skinTone:   'skin-3',
  hairStyle:  'hair-short',
  hairColor:  'hc-brown',
  eyeStyle:   'eye-round',
  browStyle:  'brow-arch',
  mouthStyle: 'mouth-smile',
  topColor:   'top-indigo',
  glasses:    'none',
  beard:      false,
  bgPreset:   'gradient-ocean',
}

// ── Skin tones ──────────────────────────────────────────────────────────────

export const SKIN_TONES: Record<string, { face: string; shadow: string; label: string }> = {
  'skin-1': { face: '#FDDBB4', shadow: '#F0C090', label: 'Ivory'    },
  'skin-2': { face: '#F5C5A3', shadow: '#E0A87A', label: 'Peach'    },
  'skin-3': { face: '#E8A87C', shadow: '#C9855A', label: 'Sand'     },
  'skin-4': { face: '#C68642', shadow: '#A06428', label: 'Tan'      },
  'skin-5': { face: '#8D5524', shadow: '#6B3D10', label: 'Brown'    },
  'skin-6': { face: '#4A2912', shadow: '#331A07', label: 'Deep'     },
}

// ── Hair colors ──────────────────────────────────────────────────────────────

export const HAIR_COLORS: Record<string, { fill: string; label: string }> = {
  'hc-black':  { fill: '#1A1A1A', label: 'Black'  },
  'hc-darkbrown': { fill: '#3B2010', label: 'Dark brown' },
  'hc-brown':  { fill: '#6B3A2A', label: 'Brown'  },
  'hc-auburn': { fill: '#8B3A3A', label: 'Auburn' },
  'hc-blonde': { fill: '#C8A050', label: 'Blonde' },
  'hc-platinum':{ fill: '#E8DDD0', label: 'Platinum'},
  'hc-red':    { fill: '#B03020', label: 'Red'    },
  'hc-pink':   { fill: '#D4608A', label: 'Pink'   },
  'hc-blue':   { fill: '#3A6AB0', label: 'Blue'   },
  'hc-purple': { fill: '#7040A0', label: 'Purple' },
  'hc-grey':   { fill: '#808080', label: 'Grey'   },
  'hc-white':  { fill: '#F0EDE8', label: 'White'  },
}

// ── Top / shirt colors ───────────────────────────────────────────────────────

export const TOP_COLORS: Record<string, { fill: string; label: string }> = {
  'top-indigo':  { fill: '#4F46E5', label: 'Indigo'  },
  'top-slate':   { fill: '#334155', label: 'Slate'   },
  'top-emerald': { fill: '#059669', label: 'Emerald' },
  'top-rose':    { fill: '#E11D48', label: 'Rose'    },
  'top-amber':   { fill: '#D97706', label: 'Amber'   },
  'top-sky':     { fill: '#0284C7', label: 'Sky'     },
  'top-violet':  { fill: '#7C3AED', label: 'Violet'  },
  'top-stone':   { fill: '#78716C', label: 'Stone'   },
  'top-white':   { fill: '#F8FAFC', label: 'White'   },
}

// ── Style keys (shapes defined in avatar-figure.tsx) ─────────────────────────

export const HAIR_STYLE_KEYS = [
  'hair-short', 'hair-long', 'hair-curly', 'hair-afro',
  'hair-bun', 'hair-wavy', 'hair-buzz', 'hair-bald',
] as const

export const EYE_STYLE_KEYS   = ['eye-round', 'eye-almond', 'eye-wide', 'eye-sleepy'] as const
export const BROW_STYLE_KEYS  = ['brow-arch', 'brow-straight', 'brow-thick'] as const
export const MOUTH_STYLE_KEYS = ['mouth-smile', 'mouth-beam', 'mouth-smirk', 'mouth-neutral'] as const

export type HairStyleKey  = typeof HAIR_STYLE_KEYS[number]
export type EyeStyleKey   = typeof EYE_STYLE_KEYS[number]
export type BrowStyleKey  = typeof BROW_STYLE_KEYS[number]
export type MouthStyleKey = typeof MOUTH_STYLE_KEYS[number]

// ── Storage key ──────────────────────────────────────────────────────────────
// Avatar configs are stored as `fig:{json}` in the avatar_url column

export function encodeFigureConfig(cfg: FigureConfig): string {
  return `fig:${JSON.stringify(cfg)}`
}

export function decodeFigureConfig(avatarUrl: string | null | undefined): FigureConfig | null {
  if (!avatarUrl?.startsWith('fig:')) return null
  try {
    const raw = JSON.parse(avatarUrl.slice(4))
    // Backward compat: old glasses was boolean
    if (typeof raw.glasses === 'boolean') {
      raw.glasses = raw.glasses ? 'sunglasses' : 'none'
    }
    if (raw.beard === undefined) raw.beard = false
    return raw as FigureConfig
  } catch { return null }
}

export function isFigureUrl(avatarUrl: string | null | undefined): boolean {
  return !!avatarUrl?.startsWith('fig:')
}
