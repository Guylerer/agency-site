// ─── Widget types ─────────────────────────────────────────────────────────────

export const ALL_WIDGET_IDS = [
  'ai-agent', 'need-approval', 'stats', 'my-tasks', 'assigned-by-you', 'projects',
] as const

export type WidgetId = (typeof ALL_WIDGET_IDS)[number]

export interface HomeLayoutWidget {
  id: string
  visible: boolean
  size: 'third' | 'two-thirds' | 'full'
}

// ─── Preferences shape ────────────────────────────────────────────────────────

export interface UIPreferences {
  hiddenNavGroups: string[]          // nav group IDs hidden from sidebar
  navGroupOrder:   string[]          // ordered list of nav group IDs
  hiddenNavItems:  string[]          // hrefs of hidden sub-nav pages
  homeLayout:      HomeLayoutWidget[] // ordered list of home-page widgets
  density:         'comfortable' | 'compact'
}

// ─── Defaults ─────────────────────────────────────────────────────────────────

export const DEFAULT_NAV_ORDER = ['home', 'work', 'finance', 'people', 'checki']

export const DEFAULT_HOME_LAYOUT: HomeLayoutWidget[] = [
  { id: 'ai-agent',        visible: true, size: 'two-thirds' },
  { id: 'need-approval',   visible: true, size: 'third' },
  { id: 'stats',           visible: true, size: 'full' },
  { id: 'my-tasks',        visible: true, size: 'two-thirds' },
  { id: 'assigned-by-you', visible: true, size: 'third' },
  { id: 'projects',        visible: true, size: 'full' },
]

export const DEFAULT_UI_PREFS: UIPreferences = {
  hiddenNavGroups: [],
  navGroupOrder:   [...DEFAULT_NAV_ORDER],
  hiddenNavItems:  [],
  homeLayout:      [...DEFAULT_HOME_LAYOUT],
  density:         'comfortable',
}

// ─── Legacy migration ─────────────────────────────────────────────────────────

const LEGACY_KEY_MAP: Record<string, string> = {
  aiAgent: 'ai-agent', needApproval: 'need-approval', stats: 'stats',
  myTasks: 'my-tasks', assignedByYou: 'assigned-by-you', projects: 'projects',
}

function legacyToLayout(hw: Record<string, unknown>): HomeLayoutWidget[] {
  return DEFAULT_HOME_LAYOUT.map(def => {
    const legacyKey = Object.keys(LEGACY_KEY_MAP).find(k => LEGACY_KEY_MAP[k] === def.id)
    return {
      ...def, // includes the correct default size
      visible: legacyKey !== undefined && typeof hw[legacyKey] === 'boolean'
        ? (hw[legacyKey] as boolean)
        : def.visible,
    }
  })
}

// ─── Decoder (handles new format + legacy migration) ──────────────────────────

export function decodeUIPrefs(raw: unknown): UIPreferences {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_UI_PREFS, homeLayout: [...DEFAULT_HOME_LAYOUT] }
  }
  const r = raw as Record<string, unknown>

  let homeLayout: HomeLayoutWidget[]

  if (Array.isArray(r.homeLayout) && r.homeLayout.length > 0) {
    const saved = r.homeLayout as HomeLayoutWidget[]
    const savedIds = new Set(saved.map(w => w.id))
    const VALID_SIZES = new Set<string>(['third', 'two-thirds', 'full'])
    const validated = saved.map(w => {
      const def = DEFAULT_HOME_LAYOUT.find(d => d.id === w.id)
      return {
        id: w.id,
        visible: typeof w.visible === 'boolean' ? w.visible : true,
        // Keep valid sizes; fall back to this specific widget's default size (not a generic fallback)
        // This correctly migrates e.g. need-approval 'half' → 'third', ai-agent 'half' → 'two-thirds'
        size: (VALID_SIZES.has(w.size as string) ? w.size : (def?.size ?? 'two-thirds')) as HomeLayoutWidget['size'],
      }
    })
    // Append new default widgets not yet in the user's saved layout
    const newWidgets = DEFAULT_HOME_LAYOUT.filter(d => !savedIds.has(d.id))
    homeLayout = [...validated, ...newWidgets]
  } else if (r.homeWidgets && typeof r.homeWidgets === 'object') {
    // Migrate from the old { aiAgent: bool, ... } format
    homeLayout = legacyToLayout(r.homeWidgets as Record<string, unknown>)
  } else {
    homeLayout = [...DEFAULT_HOME_LAYOUT]
  }

  return {
    hiddenNavGroups: Array.isArray(r.hiddenNavGroups) ? (r.hiddenNavGroups as string[]) : [],
    navGroupOrder:   Array.isArray(r.navGroupOrder)   ? (r.navGroupOrder   as string[]) : [...DEFAULT_NAV_ORDER],
    hiddenNavItems:  Array.isArray(r.hiddenNavItems)  ? (r.hiddenNavItems  as string[]) : [],
    homeLayout,
    density: r.density === 'compact' ? 'compact' : 'comfortable',
  }
}
