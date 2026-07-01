export type SlotType = 'large' | 'small' | 'stat'

export interface WidgetDef {
  id: string
  label: string
  description: string
  slotTypes: SlotType[]
}

export const ALL_SLOT_IDS = [
  'slot-a', 'slot-b', 'slot-d', 'slot-e', 'slot-f',
  'stat-1', 'stat-2', 'stat-3',
] as const

export type HomeSlotId = (typeof ALL_SLOT_IDS)[number]

export type HomeSlots = Record<HomeSlotId, string>

export const SLOT_TYPE_MAP: Record<HomeSlotId, SlotType> = {
  'slot-a': 'large',
  'slot-b': 'small',
  'slot-d': 'large',
  'slot-e': 'small',
  'slot-f': 'small',
  'stat-1': 'stat',
  'stat-2': 'stat',
  'stat-3': 'stat',
}

export const SLOT_LABEL_MAP: Record<HomeSlotId, string> = {
  'slot-a': 'Top left',
  'slot-b': 'Top right',
  'slot-d': 'Bottom left',
  'slot-e': 'Side, top',
  'slot-f': 'Side, bottom',
  'stat-1': 'Stat 1',
  'stat-2': 'Stat 2',
  'stat-3': 'Stat 3',
}

export const WIDGET_REGISTRY: WidgetDef[] = [
  // ── Large slot widgets ──────────────────────────────────────────────────────
  {
    id: 'ai-agent',
    label: 'AI Agent',
    description: 'Chat with the Checki AI assistant',
    slotTypes: ['large'],
  },
  {
    id: 'my-tasks',
    label: 'My Tasks',
    description: 'Table of tasks currently assigned to you',
    slotTypes: ['large'],
  },
  // ── Small slot widgets ──────────────────────────────────────────────────────
  {
    id: 'need-approval',
    label: 'Need Approval',
    description: 'Tasks waiting for your sign-off',
    slotTypes: ['small'],
  },
  {
    id: 'assigned-by-you',
    label: 'Assigned By You',
    description: 'Status breakdown of tasks you assigned to others',
    slotTypes: ['small'],
  },
  {
    id: 'projects',
    label: 'Projects',
    description: 'Quick list of your active projects',
    slotTypes: ['small'],
  },
  {
    id: 'team-activity',
    label: 'Team Activity',
    description: 'Recent task updates from across your team',
    slotTypes: ['small'],
  },
  {
    id: 'overdue-tasks',
    label: 'Overdue Tasks',
    description: 'Tasks that have passed their due date',
    slotTypes: ['small'],
  },
  // ── Stat tile widgets ───────────────────────────────────────────────────────
  {
    id: 'stat-open-tasks',
    label: 'Open Tasks',
    description: 'Count of tasks currently in progress',
    slotTypes: ['stat'],
  },
  {
    id: 'stat-done-week',
    label: 'Done This Week',
    description: 'Tasks completed in the last 7 days',
    slotTypes: ['stat'],
  },
  {
    id: 'stat-assigned',
    label: 'Assigned By Me',
    description: 'Tasks you have assigned to team members',
    slotTypes: ['stat'],
  },
  {
    id: 'stat-overdue',
    label: 'Overdue',
    description: 'Tasks that have passed their due date',
    slotTypes: ['stat'],
  },
  {
    id: 'stat-projects',
    label: 'Projects',
    description: 'Total number of active projects',
    slotTypes: ['stat'],
  },
  {
    id: 'stat-team',
    label: 'Team Size',
    description: 'Number of people on your team',
    slotTypes: ['stat'],
  },
]

export const DEFAULT_HOME_SLOTS: HomeSlots = {
  'slot-a': 'ai-agent',
  'slot-b': 'need-approval',
  'slot-d': 'my-tasks',
  'slot-e': 'assigned-by-you',
  'slot-f': 'projects',
  'stat-1': 'stat-open-tasks',
  'stat-2': 'stat-done-week',
  'stat-3': 'stat-assigned',
}

export function getWidgetsForSlotType(type: SlotType): WidgetDef[] {
  return WIDGET_REGISTRY.filter(w => w.slotTypes.includes(type))
}

export function getWidgetDef(id: string): WidgetDef | undefined {
  return WIDGET_REGISTRY.find(w => w.id === id)
}
