import {
  type HomeSlots,
  type HomeSlotId,
  DEFAULT_HOME_SLOTS,
  ALL_SLOT_IDS,
} from './widget-registry'

export type { HomeSlots, HomeSlotId }

// ─── Preferences shape ────────────────────────────────────────────────────────

export interface UIPreferences {
  hiddenNavGroups: string[]
  navGroupOrder:   string[]
  hiddenNavItems:  string[]
  navItemOrder:    Record<string, string[]>  // per-group sub-page order
  homeSlots:       HomeSlots
  density:         'comfortable' | 'compact'
}

// ─── Defaults ─────────────────────────────────────────────────────────────────

export const DEFAULT_NAV_ORDER = ['home', 'work', 'finance', 'people', 'checki']

export const DEFAULT_UI_PREFS: UIPreferences = {
  hiddenNavGroups: [],
  navGroupOrder:   [...DEFAULT_NAV_ORDER],
  hiddenNavItems:  [],
  navItemOrder:    {},
  homeSlots:       { ...DEFAULT_HOME_SLOTS },
  density:         'comfortable',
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
    // Current format: { 'slot-a': 'ai-agent', ... }
    const saved = r.homeSlots as Record<string, unknown>
    homeSlots = {} as HomeSlots
    for (const slotId of ALL_SLOT_IDS) {
      homeSlots[slotId] = typeof saved[slotId] === 'string'
        ? (saved[slotId] as string)
        : DEFAULT_HOME_SLOTS[slotId]
    }
  } else {
    // Old homeLayout array format or homeWidgets object — just use defaults
    homeSlots = { ...DEFAULT_HOME_SLOTS }
  }

  return {
    hiddenNavGroups: Array.isArray(r.hiddenNavGroups) ? (r.hiddenNavGroups as string[]) : [],
    navGroupOrder:   Array.isArray(r.navGroupOrder)   ? (r.navGroupOrder   as string[]) : [...DEFAULT_NAV_ORDER],
    hiddenNavItems:  Array.isArray(r.hiddenNavItems)  ? (r.hiddenNavItems  as string[]) : [],
    navItemOrder:    (r.navItemOrder && typeof r.navItemOrder === 'object' && !Array.isArray(r.navItemOrder))
      ? r.navItemOrder as Record<string, string[]>
      : {},
    homeSlots,
    density: r.density === 'compact' ? 'compact' : 'comfortable',
  }
}
