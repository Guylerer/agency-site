export interface AvatarPreset {
  key: string
  label: string
  bg: string
  type: 'gradient' | 'solid'
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  // Gradients
  { key: 'gradient-purple',   label: 'Purple',   type: 'gradient', bg: 'linear-gradient(135deg, #7C6DFA 0%, #C4B5FD 100%)' },
  { key: 'gradient-ocean',    label: 'Ocean',    type: 'gradient', bg: 'linear-gradient(135deg, #0EA5E9 0%, #6366F1 100%)' },
  { key: 'gradient-aurora',   label: 'Aurora',   type: 'gradient', bg: 'linear-gradient(135deg, #10B981 0%, #06B6D4 100%)' },
  { key: 'gradient-sunset',   label: 'Sunset',   type: 'gradient', bg: 'linear-gradient(135deg, #F97316 0%, #EF4444 100%)' },
  { key: 'gradient-candy',    label: 'Candy',    type: 'gradient', bg: 'linear-gradient(135deg, #EC4899 0%, #8B5CF6 100%)' },
  { key: 'gradient-dawn',     label: 'Dawn',     type: 'gradient', bg: 'linear-gradient(135deg, #F59E0B 0%, #EF4444 100%)' },
  { key: 'gradient-forest',   label: 'Forest',   type: 'gradient', bg: 'linear-gradient(135deg, #22C55E 0%, #14B8A6 100%)' },
  { key: 'gradient-midnight', label: 'Midnight', type: 'gradient', bg: 'linear-gradient(135deg, #1E2438 0%, #6366F1 100%)' },
  { key: 'gradient-rose',     label: 'Rose',     type: 'gradient', bg: 'linear-gradient(135deg, #F43F5E 0%, #FB923C 100%)' },
  { key: 'gradient-glacier',  label: 'Glacier',  type: 'gradient', bg: 'linear-gradient(135deg, #06B6D4 0%, #0EA5E9 100%)' },
  { key: 'gradient-lavender', label: 'Lavender', type: 'gradient', bg: 'linear-gradient(135deg, #A78BFA 0%, #EC4899 100%)' },
  { key: 'gradient-space',    label: 'Space',    type: 'gradient', bg: 'linear-gradient(135deg, #0F172A 0%, #7C6DFA 100%)' },
  // Solid
  { key: 'solid-graphite', label: 'Graphite', type: 'solid', bg: '#374151' },
  { key: 'solid-navy',     label: 'Navy',     type: 'solid', bg: '#1E3A5F' },
  { key: 'solid-forest',   label: 'Forest',   type: 'solid', bg: '#166534' },
  { key: 'solid-wine',     label: 'Wine',     type: 'solid', bg: '#881337' },
  { key: 'solid-plum',     label: 'Plum',     type: 'solid', bg: '#4C1D95' },
  { key: 'solid-teal',     label: 'Teal',     type: 'solid', bg: '#0F766E' },
]

export const GRADIENT_PRESETS = AVATAR_PRESETS.filter(p => p.type === 'gradient')
export const SOLID_PRESETS    = AVATAR_PRESETS.filter(p => p.type === 'solid')

/**
 * Returns the CSS `background` value for a `cfg:` avatar URL, or null otherwise.
 * Usage: store presets as `cfg:gradient-ocean` in the `avatar_url` column.
 */
export function getPresetBackground(avatarUrl: string | null | undefined): string | null {
  if (!avatarUrl?.startsWith('cfg:')) return null
  const key = avatarUrl.slice(4)
  return AVATAR_PRESETS.find(p => p.key === key)?.bg ?? null
}

/** True if the avatar_url is a real photo URL (not a cfg:, fig:, or null value). */
export function isPhotoUrl(avatarUrl: string | null | undefined): boolean {
  return !!avatarUrl && !avatarUrl.startsWith('cfg:') && !avatarUrl.startsWith('fig:')
}
