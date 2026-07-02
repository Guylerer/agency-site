export type SlotType = 'large' | 'small' | 'stat'
export type WidgetCategory = 'work' | 'finance' | 'people' | 'planning'

export interface WidgetDef {
  id: string
  label: string
  description: string
  slotTypes: SlotType[]
  category: WidgetCategory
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
  'slot-a': 'Top left (large)',
  'slot-b': 'Top right',
  'slot-d': 'Bottom left (large)',
  'slot-e': 'Side, top',
  'slot-f': 'Side, bottom',
  'stat-1': 'Stat 1',
  'stat-2': 'Stat 2',
  'stat-3': 'Stat 3',
}

export const CATEGORY_LABELS: Record<WidgetCategory, string> = {
  work:     'Work',
  finance:  'Finance',
  people:   'People',
  planning: 'Planning',
}

export const WIDGET_REGISTRY: WidgetDef[] = [

  // ── LARGE widgets ─────────────────────────────────────────────────────────
  // Work
  {
    id: 'ai-agent',
    label: 'AI Agent',
    description: 'Chat with the Checki AI assistant directly from your home page',
    slotTypes: ['large'],
    category: 'work',
  },
  {
    id: 'my-tasks',
    label: 'My Tasks',
    description: 'Tasks currently assigned to you, capped at 8 rows',
    slotTypes: ['large'],
    category: 'work',
  },
  {
    id: 'all-tasks',
    label: 'All Tasks',
    description: 'Company-wide task board showing the most recently updated tasks',
    slotTypes: ['large'],
    category: 'work',
  },
  {
    id: 'task-completion-chart',
    label: 'Task Chart',
    description: 'Bar chart showing tasks completed per day over the past two weeks',
    slotTypes: ['large'],
    category: 'work',
  },
  {
    id: 'sprint-board',
    label: 'Sprint Board',
    description: 'Kanban-style board for the current sprint: To Do, In Progress, Done',
    slotTypes: ['large'],
    category: 'work',
  },
  {
    id: 'recent-activity',
    label: 'Recent Activity',
    description: 'Live feed of the latest task updates and comments across your team',
    slotTypes: ['large'],
    category: 'work',
  },
  {
    id: 'hours-overview',
    label: 'Hours Overview',
    description: 'Team-wide hours logged this week, sorted by member',
    slotTypes: ['large'],
    category: 'work',
  },
  // People
  {
    id: 'team-overview',
    label: 'Team Overview',
    description: 'All team members with their role and current active task count',
    slotTypes: ['large'],
    category: 'people',
  },
  {
    id: 'salary-overview',
    label: 'Salary Overview',
    description: 'Team salary table — monthly pay, position, and status for each member',
    slotTypes: ['large'],
    category: 'people',
  },
  {
    id: 'reports-hub',
    label: 'Reports Hub',
    description: 'Quick access to all HR and operational reports in one place',
    slotTypes: ['large'],
    category: 'people',
  },
  // Finance
  {
    id: 'finance-summary',
    label: 'Finance Summary',
    description: 'Quick-access hub for all finance sections: cash flow, invoices, budget and more',
    slotTypes: ['large'],
    category: 'finance',
  },
  {
    id: 'revenue-chart',
    label: 'Revenue Chart',
    description: 'Monthly revenue vs. expenses bar chart for the current financial year',
    slotTypes: ['large'],
    category: 'finance',
  },
  {
    id: 'cash-flow-detail',
    label: 'Cash Flow',
    description: 'Detailed income vs. expense chart with running balance over the last 90 days',
    slotTypes: ['large'],
    category: 'finance',
  },
  {
    id: 'invoices-list',
    label: 'Invoices',
    description: 'Invoice table showing client, amount, due date and status',
    slotTypes: ['large'],
    category: 'finance',
  },
  {
    id: 'budget-overview',
    label: 'Budget Overview',
    description: 'All budget categories with spend vs. budget progress bars and totals',
    slotTypes: ['large'],
    category: 'finance',
  },
  {
    id: 'transactions-list',
    label: 'Transactions',
    description: 'Recent financial transactions with category, amount and date',
    slotTypes: ['large'],
    category: 'finance',
  },
  // Planning
  {
    id: 'calendar-view',
    label: 'Calendar',
    description: 'Mini monthly calendar grid with upcoming events highlighted',
    slotTypes: ['large'],
    category: 'planning',
  },
  {
    id: 'notes-list',
    label: 'Notes',
    description: 'Scrollable list of your recent notes with title and preview text',
    slotTypes: ['large'],
    category: 'planning',
  },
  {
    id: 'announcements',
    label: 'Announcements',
    description: 'Company-wide pinned announcements and notices from your admin team',
    slotTypes: ['large'],
    category: 'planning',
  },

  // ── SMALL widgets ─────────────────────────────────────────────────────────
  // Work
  {
    id: 'need-approval',
    label: 'Need Approval',
    description: 'Tasks waiting for your sign-off',
    slotTypes: ['small'],
    category: 'work',
  },
  {
    id: 'assigned-by-you',
    label: 'Assigned By You',
    description: 'Status breakdown of tasks you assigned to others',
    slotTypes: ['small'],
    category: 'work',
  },
  {
    id: 'projects',
    label: 'Projects',
    description: 'Quick list of your active projects with scroll',
    slotTypes: ['small'],
    category: 'work',
  },
  {
    id: 'team-activity',
    label: 'Team Activity',
    description: 'Recent task updates from across your team',
    slotTypes: ['small'],
    category: 'work',
  },
  {
    id: 'overdue-tasks',
    label: 'Overdue Tasks',
    description: 'Tasks that have passed their due date',
    slotTypes: ['small'],
    category: 'work',
  },
  {
    id: 'working-hours',
    label: 'Working Hours',
    description: 'Your logged hours summary with a link to the full hours page',
    slotTypes: ['small'],
    category: 'work',
  },
  {
    id: 'quick-create-task',
    label: 'Quick Create',
    description: 'Instantly add a new task without leaving the home page',
    slotTypes: ['small'],
    category: 'work',
  },
  {
    id: 'mentions',
    label: 'My Mentions',
    description: 'Recent comments and tasks where you were @mentioned',
    slotTypes: ['small'],
    category: 'work',
  },
  {
    id: 'active-timer',
    label: 'Active Timer',
    description: 'Start, stop and view your running work timer from the home page',
    slotTypes: ['small'],
    category: 'work',
  },
  {
    id: 'hours-team',
    label: 'Team Hours',
    description: 'Summary of hours logged by each team member this week',
    slotTypes: ['small'],
    category: 'work',
  },
  {
    id: 'task-stats',
    label: 'Task Stats',
    description: 'Quick snapshot: open, completed, and overdue task counts at a glance',
    slotTypes: ['small'],
    category: 'work',
  },
  // People
  {
    id: 'team-members',
    label: 'Team Members',
    description: 'Quick list of all team members and their roles',
    slotTypes: ['small'],
    category: 'people',
  },
  {
    id: 'team-birthdays',
    label: 'Team Birthdays',
    description: 'Upcoming birthdays and work anniversaries for your team',
    slotTypes: ['small'],
    category: 'people',
  },
  {
    id: 'department-summary',
    label: 'Departments',
    description: 'Breakdown of team members by department with headcount',
    slotTypes: ['small'],
    category: 'people',
  },
  {
    id: 'payroll-summary',
    label: 'Payroll',
    description: "This month's payroll status: approved, pending, and total cost",
    slotTypes: ['small'],
    category: 'people',
  },
  {
    id: 'hr-reports',
    label: 'HR Reports',
    description: 'Quick links to headcount, attendance, and performance reports',
    slotTypes: ['small'],
    category: 'people',
  },
  // Finance
  {
    id: 'pending-invoices',
    label: 'Pending Invoices',
    description: 'Invoices awaiting payment or review from the finance section',
    slotTypes: ['small'],
    category: 'finance',
  },
  {
    id: 'cash-flow',
    label: 'Cash Flow',
    description: 'Income vs. expenses overview with a link to the full cash flow page',
    slotTypes: ['small'],
    category: 'finance',
  },
  {
    id: 'budget-status',
    label: 'Budget Status',
    description: 'Progress bars showing spend vs. budget across your main categories',
    slotTypes: ['small'],
    category: 'finance',
  },
  {
    id: 'revenue-summary',
    label: 'Revenue',
    description: 'Month-to-date revenue with trend indicator vs. last month',
    slotTypes: ['small'],
    category: 'finance',
  },
  {
    id: 'recent-transactions',
    label: 'Transactions',
    description: 'Latest 5 financial transactions with amount and category',
    slotTypes: ['small'],
    category: 'finance',
  },
  {
    id: 'finance-reports',
    label: 'Finance Reports',
    description: 'Quick links to P&L, balance sheet, cash flow and other reports',
    slotTypes: ['small'],
    category: 'finance',
  },
  // Planning
  {
    id: 'upcoming-events',
    label: 'Upcoming Events',
    description: 'Your next scheduled calendar events',
    slotTypes: ['small'],
    category: 'planning',
  },
  {
    id: 'calendar-today',
    label: "Today's Events",
    description: "All events scheduled for today in chronological order",
    slotTypes: ['small'],
    category: 'planning',
  },
  {
    id: 'recent-notes',
    label: 'Recent Notes',
    description: 'Your most recently edited notes',
    slotTypes: ['small'],
    category: 'planning',
  },
  {
    id: 'pinned-notes',
    label: 'Pinned Notes',
    description: 'Your starred and pinned notes for quick reference',
    slotTypes: ['small'],
    category: 'planning',
  },
  {
    id: 'my-schedule',
    label: 'My Schedule',
    description: "Today's agenda: meetings, deadlines, and time blocks at a glance",
    slotTypes: ['small'],
    category: 'planning',
  },
  {
    id: 'recent-files',
    label: 'Recent Files',
    description: 'Files recently uploaded or shared across your projects',
    slotTypes: ['small'],
    category: 'planning',
  },

  // ── STAT tile widgets ──────────────────────────────────────────────────────
  // Work stats
  {
    id: 'stat-open-tasks',
    label: 'Open Tasks',
    description: 'Count of tasks currently in progress across the company',
    slotTypes: ['stat'],
    category: 'work',
  },
  {
    id: 'stat-done-week',
    label: 'Done This Week',
    description: 'Tasks completed in the last 7 days',
    slotTypes: ['stat'],
    category: 'work',
  },
  {
    id: 'stat-assigned',
    label: 'Assigned By Me',
    description: 'Total tasks you have assigned to team members',
    slotTypes: ['stat'],
    category: 'work',
  },
  {
    id: 'stat-overdue',
    label: 'Overdue',
    description: 'Tasks that have passed their due date',
    slotTypes: ['stat'],
    category: 'work',
  },
  {
    id: 'stat-projects',
    label: 'Active Projects',
    description: 'Total number of active projects',
    slotTypes: ['stat'],
    category: 'work',
  },
  {
    id: 'stat-pending-approvals',
    label: 'Need Approval',
    description: 'Total tasks pending your approval right now',
    slotTypes: ['stat'],
    category: 'work',
  },
  {
    id: 'stat-mentions',
    label: 'New Mentions',
    description: 'Unread @mentions in tasks and comments since last visit',
    slotTypes: ['stat'],
    category: 'work',
  },
  {
    id: 'stat-hours',
    label: 'Hours This Week',
    description: 'Total hours you have logged in the current week',
    slotTypes: ['stat'],
    category: 'work',
  },
  {
    id: 'stat-hours-today',
    label: 'Hours Today',
    description: 'Hours logged so far today',
    slotTypes: ['stat'],
    category: 'work',
  },
  // People stats
  {
    id: 'stat-team',
    label: 'Team Size',
    description: 'Number of people on your team',
    slotTypes: ['stat'],
    category: 'people',
  },
  {
    id: 'stat-salary-total',
    label: 'Monthly Payroll',
    description: 'Total monthly salary cost across all team members',
    slotTypes: ['stat'],
    category: 'people',
  },
  {
    id: 'stat-departments',
    label: 'Departments',
    description: 'Number of active departments in your organization',
    slotTypes: ['stat'],
    category: 'people',
  },
  // Finance stats
  {
    id: 'stat-invoices',
    label: 'Pending Invoices',
    description: 'Number of invoices currently waiting on action',
    slotTypes: ['stat'],
    category: 'finance',
  },
  {
    id: 'stat-invoices-paid',
    label: 'Paid This Month',
    description: 'Invoices paid and cleared so far this month',
    slotTypes: ['stat'],
    category: 'finance',
  },
  {
    id: 'stat-revenue',
    label: 'Revenue (Month)',
    description: 'Total revenue recorded for the current calendar month',
    slotTypes: ['stat'],
    category: 'finance',
  },
  {
    id: 'stat-expenses',
    label: 'Expenses (Month)',
    description: 'Total expenses recorded for the current calendar month',
    slotTypes: ['stat'],
    category: 'finance',
  },
  {
    id: 'stat-budget',
    label: 'Budget Left',
    description: 'Remaining budget across all active categories this month',
    slotTypes: ['stat'],
    category: 'finance',
  },
  {
    id: 'stat-budget-used',
    label: 'Budget Used %',
    description: 'Percentage of monthly budget consumed so far',
    slotTypes: ['stat'],
    category: 'finance',
  },
  {
    id: 'stat-transactions',
    label: 'Transactions',
    description: 'Number of transactions recorded this month',
    slotTypes: ['stat'],
    category: 'finance',
  },
  // Planning stats
  {
    id: 'stat-notes',
    label: 'Notes',
    description: 'Total number of your saved notes',
    slotTypes: ['stat'],
    category: 'planning',
  },
  {
    id: 'stat-pinned-notes',
    label: 'Pinned Notes',
    description: 'Number of notes you have pinned for quick access',
    slotTypes: ['stat'],
    category: 'planning',
  },
  {
    id: 'stat-events',
    label: 'Events This Week',
    description: 'Number of calendar events scheduled for the current week',
    slotTypes: ['stat'],
    category: 'planning',
  },
  {
    id: 'stat-today-events',
    label: 'Events Today',
    description: 'How many events are on your calendar for today',
    slotTypes: ['stat'],
    category: 'planning',
  },
  {
    id: 'stat-files',
    label: 'Files Uploaded',
    description: 'Total files uploaded to your projects this month',
    slotTypes: ['stat'],
    category: 'planning',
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

export function getWidgetsByCategory(type: SlotType): Partial<Record<WidgetCategory, WidgetDef[]>> {
  const result: Partial<Record<WidgetCategory, WidgetDef[]>> = {}
  for (const w of WIDGET_REGISTRY.filter(w => w.slotTypes.includes(type))) {
    if (!result[w.category]) result[w.category] = []
    result[w.category]!.push(w)
  }
  return result
}

export function getWidgetDef(id: string): WidgetDef | undefined {
  return WIDGET_REGISTRY.find(w => w.id === id)
}
