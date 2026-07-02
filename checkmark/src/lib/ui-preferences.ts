import {
  type HomeSlots,
  type HomeSlotId,
  DEFAULT_HOME_SLOTS,
  ALL_SLOT_IDS,
} from './widget-registry'

export type { HomeSlots, HomeSlotId }

// ─── Saved layout ─────────────────────────────────────────────────────────────

export interface SavedHomeLayout {
  id: string
  name: string
  slots: HomeSlots
  savedAt: string
}

// ─── Preferences shape ────────────────────────────────────────────────────────

export interface UIPreferences {
  hiddenNavGroups:   string[]
  navGroupOrder:     string[]
  hiddenNavItems:    string[]
  navItemOrder:      Record<string, string[]>
  homeSlots:         HomeSlots
  savedHomeLayouts:  SavedHomeLayout[]
  density:           'comfortable' | 'compact'
}

// ─── Defaults ─────────────────────────────────────────────────────────────────

export const DEFAULT_NAV_ORDER = ['home', 'work', 'finance', 'people', 'checki']

export const DEFAULT_UI_PREFS: UIPreferences = {
  hiddenNavGroups:   [],
  navGroupOrder:     [...DEFAULT_NAV_ORDER],
  hiddenNavItems:    [],
  navItemOrder:      {},
  homeSlots:         { ...DEFAULT_HOME_SLOTS },
  savedHomeLayouts:  [],
  density:           'comfortable',
}

// ─── Decoder (handles current format + all legacy formats) ────────────────────

export function decodeUIPrefs(raw: unknown): UIPreferences {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_UI_PREFS, homeSlots: { ...DEFAULT_HOME_SLOTS } }
  }
  const r = raw as Record<string, unknown>

  // ── homeSlots migration ──
  let homeSlots: HomeSlots

  if (r.homeSlots && typeof r.homeSlots === 'object' && !Array.isArray(r.homeSlots)) {
    const saved = r.homeSlots as Record<string, unknown>
    homeSlots = {} as HomeSlots
    for (const slotId of ALL_SLOT_IDS) {
      homeSlots[slotId] = typeof saved[slotId] === 'string'
        ? (saved[slotId] as string)
        : DEFAULT_HOME_SLOTS[slotId]
    }
  } else {
    homeSlots = { ...DEFAULT_HOME_SLOTS }
  }

  // ── savedHomeLayouts migration ──
  const savedHomeLayouts: SavedHomeLayout[] = Array.isArray(r.savedHomeLayouts)
    ? (r.savedHomeLayouts as unknown[]).filter(
        (l): l is SavedHomeLayout =>
          !!l && typeof l === 'object' &&
          typeof (l as Record<string, unknown>).id === 'string' &&
          typeof (l as Record<string, unknown>).name === 'string' &&
          typeof (l as Record<string, unknown>).slots === 'object' &&
          typeof (l as Record<string, unknown>).savedAt === 'string'
      )
    : []

  return {
    hiddenNavGroups:  Array.isArray(r.hiddenNavGroups) ? (r.hiddenNavGroups as string[]) : [],
    navGroupOrder:    Array.isArray(r.navGroupOrder)   ? (r.navGroupOrder   as string[]) : [...DEFAULT_NAV_ORDER],
    hiddenNavItems:   Array.isArray(r.hiddenNavItems)  ? (r.hiddenNavItems  as string[]) : [],
    navItemOrder:     (r.navItemOrder && typeof r.navItemOrder === 'object' && !Array.isArray(r.navItemOrder))
      ? r.navItemOrder as Record<string, string[]>
      : {},
    homeSlots,
    savedHomeLayouts,
    density: r.density === 'compact' ? 'compact' : 'comfortable',
  }
}
