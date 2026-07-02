'use client'

import { useCallback, useState } from 'react'
import {
  DndContext, closestCenter,
  KeyboardSensor, PointerSensor,
  useSensor, useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove, SortableContext,
  sortableKeyboardCoordinates,
  useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  Home, Briefcase, TrendingUp, Users2, Sparkles,
  GripVertical, ChevronDown, ChevronRight, Gauge, ArrowLeft,
  Brain, BellRing, BarChart3, ListTodo, Folder, ClipboardList,
  LayoutDashboard, CalendarDays, FileText, CheckSquare, ClipboardCheck,
  Clock, Activity, Receipt, Target, ArrowLeftRight, Users, DollarSign,
  Eye, MessageSquare, History, AlertTriangle, CheckCircle2,
  Save, X, BookOpen, Search, LayoutGrid, LineChart, Columns,
  Megaphone, PlusCircle, AtSign, Timer, PieChart, Wallet,
  Gift, CalendarCheck, Files, BarChart2, Bookmark, Building2,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { useUIPreferences } from '@/context/ui-preferences-context'
import {
  type HomeSlotId,
  type HomeSlots,
  type SlotType,
  type WidgetCategory,
  SLOT_TYPE_MAP,
  SLOT_LABEL_MAP,
  CATEGORY_LABELS,
  getWidgetsForSlotType,
  getWidgetDef,
} from '@/lib/widget-registry'
import type { SavedHomeLayout } from '@/lib/ui-preferences'

// ─── Nav metadata ─────────────────────────────────────────────────────────────

const NAV_META: Record<string, {
  label: string; sub: string; icon: React.ElementType
  items: { href: string; label: string; icon: React.ElementType }[]
}> = {
  home: {
    label: 'Home', sub: 'Calendar, notes, overview', icon: Home,
    items: [
      { href: '/overview',  label: 'Overview', icon: LayoutDashboard },
      { href: '/calendar',  label: 'Calendar', icon: CalendarDays },
      { href: '/notes',     label: 'Notes',    icon: FileText },
    ],
  },
  work: {
    label: 'Work', sub: 'Tasks, projects, hours', icon: Briefcase,
    items: [
      { href: '/tasks',     label: 'Tasks',    icon: CheckSquare },
      { href: '/my-tasks',  label: 'My Tasks', icon: ClipboardCheck },
      { href: '/projects',  label: 'Projects', icon: Folder },
      { href: '/salary/me', label: 'My Hours', icon: Clock },
    ],
  },
  finance: {
    label: 'Finance', sub: 'Cash flow, invoices, budget', icon: TrendingUp,
    items: [
      { href: '/finance',              label: 'Overview',      icon: TrendingUp },
      { href: '/finance/cashflow',     label: 'Cash Flow',     icon: Activity },
      { href: '/finance/invoices',     label: 'Invoices',      icon: Receipt },
      { href: '/finance/budget',       label: 'Budget',        icon: Target },
      { href: '/finance/transactions', label: 'Transactions',  icon: ArrowLeftRight },
      { href: '/finance/reports',      label: 'Reports',       icon: FileText },
    ],
  },
  people: {
    label: 'People', sub: 'Team, salary, reports', icon: Users2,
    items: [
      { href: '/team',     label: 'Team',    icon: Users },
      { href: '/salary',   label: 'Salary',  icon: DollarSign },
      { href: '/reports',  label: 'Reports', icon: BarChart3 },
      { href: '/preview',  label: 'Preview', icon: Eye },
    ],
  },
  checki: {
    label: 'Checki', sub: 'AI assistant and chat history', icon: Sparkles,
    items: [
      { href: '/checki',           label: 'Chat',    icon: MessageSquare },
      { href: '/checki?history=1', label: 'History', icon: History },
    ],
  },
}

const ALL_NAV_IDS = ['home', 'work', 'finance', 'people', 'checki']

// ─── Widget icon map ──────────────────────────────────────────────────────────

const WIDGET_ICONS: Record<string, React.ElementType> = {
  // large – work
  'ai-agent':               Brain,
  'my-tasks':               ListTodo,
  'all-tasks':              ClipboardList,
  'task-completion-chart':  BarChart2,
  'sprint-board':           Columns,
  'recent-activity':        Activity,
  'hours-overview':         Clock,
  // large – people
  'team-overview':          Users2,
  'salary-overview':        DollarSign,
  'reports-hub':            BarChart3,
  // large – finance
  'finance-summary':        TrendingUp,
  'revenue-chart':          LineChart,
  'cash-flow-detail':       Activity,
  'invoices-list':          Receipt,
  'budget-overview':        Target,
  'transactions-list':      ArrowLeftRight,
  // large – planning
  'calendar-view':          CalendarDays,
  'notes-list':             FileText,
  'announcements':          Megaphone,
  // small – work
  'need-approval':          BellRing,
  'assigned-by-you':        ClipboardList,
  'projects':               Folder,
  'team-activity':          Activity,
  'overdue-tasks':          AlertTriangle,
  'working-hours':          Clock,
  'quick-create-task':      PlusCircle,
  'mentions':               AtSign,
  'active-timer':           Timer,
  'hours-team':             Users,
  'task-stats':             CheckCircle2,
  // small – people
  'team-members':           Users,
  'team-birthdays':         Gift,
  'department-summary':     Building2,
  'payroll-summary':        DollarSign,
  'hr-reports':             BarChart3,
  // small – finance
  'pending-invoices':       Receipt,
  'cash-flow':              Activity,
  'budget-status':          PieChart,
  'revenue-summary':        DollarSign,
  'recent-transactions':    ArrowLeftRight,
  'finance-reports':        FileText,
  // small – planning
  'upcoming-events':        CalendarDays,
  'calendar-today':         CalendarDays,
  'recent-notes':           FileText,
  'pinned-notes':           Bookmark,
  'my-schedule':            CalendarCheck,
  'recent-files':           Files,
  // stat – work
  'stat-open-tasks':        ListTodo,
  'stat-done-week':         CheckCircle2,
  'stat-assigned':          ClipboardList,
  'stat-overdue':           AlertTriangle,
  'stat-projects':          Folder,
  'stat-pending-approvals': BellRing,
  'stat-mentions':          AtSign,
  'stat-hours':             Clock,
  'stat-hours-today':       Timer,
  // stat – people
  'stat-team':              Users,
  'stat-salary-total':      DollarSign,
  'stat-departments':       Building2,
  // stat – finance
  'stat-invoices':          Receipt,
  'stat-invoices-paid':     CheckCircle2,
  'stat-revenue':           DollarSign,
  'stat-expenses':          TrendingUp,
  'stat-budget':            Wallet,
  'stat-budget-used':       PieChart,
  'stat-transactions':      ArrowLeftRight,
  // stat – planning
  'stat-notes':             BookOpen,
  'stat-pinned-notes':      Bookmark,
  'stat-events':            CalendarDays,
  'stat-today-events':      CalendarDays,
  'stat-files':             Files,
}

const CATEGORY_ORDER: WidgetCategory[] = ['work', 'people', 'finance', 'planning']

const CATEGORY_ICONS: Record<WidgetCategory, React.ElementType> = {
  work:     Briefcase,
  finance:  TrendingUp,
  people:   Users2,
  planning: CalendarDays,
}

const SLIDE_TRANSITION = { duration: 0.18, ease: 'easeOut' as const }

// ─── Shared toggle ────────────────────────────────────────────────────────────

function Toggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={e => { e.stopPropagation(); onToggle() }}
      className={cn(
        'relative flex-shrink-0 h-5 w-9 rounded-full cursor-pointer transition-colors duration-200 outline-none',
        'focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
        on ? 'bg-accent' : 'bg-elevated border border-line',
      )}
    >
      <span className={cn(
        'absolute top-[2px] left-[2px] h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200',
        on ? 'translate-x-4' : 'translate-x-0',
      )} />
    </button>
  )
}

// ─── Section wrapper ──────────────────────────────────────────────────────────

function Section({ title, description, children }: {
  title: string; description?: string; children: React.ReactNode
}) {
  return (
    <div>
      <div className="mb-3">
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-faint">{title}</h3>
        {description && <p className="text-[11px] text-muted mt-0.5 leading-snug">{description}</p>}
      </div>
      {children}
    </div>
  )
}

// ─── Realistic widget thumbnail ───────────────────────────────────────────────

function WidgetThumbnail({ widgetId, slotType }: { widgetId: string; slotType: SlotType }) {
  const Icon = WIDGET_ICONS[widgetId] ?? Brain
  const label = getWidgetDef(widgetId)?.label ?? widgetId

  if (slotType === 'stat') {
    return (
      <div className="h-full flex items-center gap-1.5 px-2">
        <div className="flex h-4 w-4 items-center justify-center rounded-[3px] bg-elevated flex-shrink-0">
          <Icon className="h-2 w-2 text-faint" />
        </div>
        <div className="min-w-0">
          <div className="text-[10px] font-bold text-ink leading-none">—</div>
          <div className="text-[7px] text-faint leading-none mt-0.5 truncate">{label}</div>
        </div>
      </div>
    )
  }

  const Header = () => (
    <div className="flex items-center gap-1 px-1.5 py-1 border-b border-line/40 flex-shrink-0">
      <Icon className="h-2 w-2 text-faint flex-shrink-0" />
      <span className="text-[7px] font-medium text-muted truncate leading-none">{label}</span>
    </div>
  )

  switch (widgetId) {

    case 'ai-agent':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 p-1.5 flex flex-col justify-end gap-1 overflow-hidden">
            <div className="flex"><div className="h-[5px] w-[58%] rounded-full bg-elevated" /></div>
            <div className="flex justify-end"><div className="h-[5px] w-[44%] rounded-full bg-accent/25" /></div>
            <div className="flex"><div className="h-[5px] w-[62%] rounded-full bg-elevated" /></div>
            <div className="flex justify-end"><div className="h-[5px] w-[38%] rounded-full bg-accent/25" /></div>
          </div>
        </div>
      )

    case 'my-tasks':
    case 'all-tasks':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1.5 py-1 flex flex-col gap-0.5 overflow-hidden">
            <div className="flex gap-1 pb-0.5 border-b border-line/30 mb-0.5">
              <div className="h-[3px] rounded-full bg-line/60 flex-1" />
              <div className="h-[3px] rounded-full bg-line/30 w-5" />
              <div className="h-[3px] rounded-full bg-line/25 w-4" />
            </div>
            {[78, 60, 72, 52, 68, 45].map((w, i) => (
              <div key={i} className="flex items-center gap-1">
                <div className="h-[3px] w-[3px] rounded-full border border-line/50 flex-shrink-0" />
                <div className="h-[3px] rounded-full bg-line/40 flex-1" style={{ maxWidth: `${w}%` }} />
                <div className="h-[3px] w-4 rounded-full bg-accent/20 flex-shrink-0" />
              </div>
            ))}
          </div>
        </div>
      )

    case 'task-completion-chart':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 flex items-end gap-0.5 px-1.5 pb-1.5 pt-1 overflow-hidden">
            {[45, 62, 38, 75, 58, 82, 66, 90, 72, 55, 88, 70].map((h, i) => (
              <div key={i} className="flex-1 rounded-t overflow-hidden"
                style={{ height: `${h}%`, background: i >= 8 ? 'rgba(var(--color-accent, 99 102 241)/0.5)' : 'rgba(var(--color-line, 148 163 184)/0.4)' }} />
            ))}
          </div>
        </div>
      )

    case 'sprint-board':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 flex gap-1 p-1.5 overflow-hidden">
            {[
              { n: 3 },
              { n: 2 },
              { n: 4 },
            ].map((col, ci) => (
              <div key={ci} className="flex-1 flex flex-col gap-0.5">
                <div className="h-[3px] rounded-full bg-line/50 w-3/4 mb-0.5" />
                {Array.from({ length: col.n }).map((_, i) => (
                  <div key={i} className="rounded-[2px] border border-line/40 bg-elevated/50 h-[14px] px-1 flex items-center">
                    <div className="h-[2px] rounded-full bg-line/40 w-full" />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )

    case 'recent-activity':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1.5 py-1 flex flex-col gap-1 overflow-hidden">
            {[70, 60, 75, 55, 65, 50].map((w, i) => (
              <div key={i} className="flex items-start gap-1">
                <div className="h-3 w-3 rounded-full bg-elevated flex-shrink-0 mt-0.5" />
                <div className="flex flex-col gap-0.5 flex-1">
                  <div className="h-[3px] rounded-full bg-line/50" style={{ width: `${w}%` }} />
                  <div className="h-[2px] rounded-full bg-line/25" style={{ width: `${w - 20}%` }} />
                </div>
                <div className="h-[2px] rounded-full bg-line/30 w-4 flex-shrink-0 mt-1" />
              </div>
            ))}
          </div>
        </div>
      )

    case 'team-overview':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1.5 py-1 flex flex-col gap-1 overflow-hidden">
            <div className="flex gap-1 pb-0.5 border-b border-line/30 mb-0.5">
              <div className="h-[3px] rounded-full bg-line/50 flex-1" />
              <div className="h-[3px] rounded-full bg-line/25 w-8" />
              <div className="h-[3px] rounded-full bg-line/25 w-5" />
            </div>
            {[72, 56, 80, 61, 68].map((w, i) => (
              <div key={i} className="flex items-center gap-1">
                <div className="h-3 w-3 rounded-full bg-elevated flex-shrink-0" />
                <div className="h-[3px] rounded-full bg-line/40 flex-1" style={{ maxWidth: `${w}%` }} />
                <div className="h-[3px] w-3 rounded-full bg-blue-400/30 flex-shrink-0" />
              </div>
            ))}
          </div>
        </div>
      )

    case 'finance-summary':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 p-1.5 grid grid-cols-2 gap-1 overflow-hidden">
            {[TrendingUp, Activity, Receipt, Target, ArrowLeftRight, FileText].map((Ico, i) => (
              <div key={i} className="rounded-[3px] border border-line/40 bg-elevated/30 flex items-center gap-1 px-1 py-0.5">
                <div className="flex h-2.5 w-2.5 items-center justify-center rounded-[2px] bg-elevated flex-shrink-0">
                  <Ico className="h-1.5 w-1.5 text-faint" />
                </div>
                <div className="h-[3px] rounded-full bg-line/40 flex-1" />
              </div>
            ))}
          </div>
        </div>
      )

    case 'revenue-chart':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 relative overflow-hidden px-1.5 py-1">
            <div className="absolute inset-x-1.5 h-px bg-line/25 top-1/4" />
            <div className="absolute inset-x-1.5 h-px bg-line/25 top-1/2" />
            <div className="absolute inset-x-1.5 h-px bg-line/25 top-3/4" />
            <div className="absolute inset-1.5 flex items-end gap-0.5">
              {[38, 52, 44, 68, 58, 82, 74, 88, 70, 92, 80, 95].map((h, i) => (
                <div key={i} className="flex-1 rounded-t"
                  style={{
                    height: `${h}%`,
                    background: i >= 6
                      ? 'rgba(52,211,153,0.45)'
                      : 'rgba(148,163,184,0.3)',
                  }} />
              ))}
            </div>
          </div>
        </div>
      )

    case 'announcements':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 p-1.5 flex flex-col gap-1 overflow-hidden">
            {[80, 65, 72].map((w, i) => (
              <div key={i} className="rounded-[3px] border border-line/40 bg-elevated/30 px-1.5 py-1 flex flex-col gap-0.5">
                <div className="h-[3px] rounded-full bg-line/60" style={{ width: `${w}%` }} />
                <div className="h-[2px] rounded-full bg-line/30" style={{ width: `${w - 22}%` }} />
                <div className="h-[2px] rounded-full bg-line/20" style={{ width: `${w - 30}%` }} />
              </div>
            ))}
          </div>
        </div>
      )

    case 'need-approval':
    case 'team-activity':
    case 'overdue-tasks':
    case 'team-members':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1 py-0.5 flex flex-col overflow-hidden">
            {[75, 58, 82, 64].map((w, i) => (
              <div key={i} className="flex items-center gap-1 py-1 border-b border-line/20 last:border-0">
                <div className="h-3.5 w-3.5 rounded-full bg-elevated flex-shrink-0" />
                <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                  <div className="h-[3px] rounded-full bg-line/50" style={{ width: `${w}%` }} />
                  <div className="h-[2px] rounded-full bg-line/25" style={{ width: `${w - 22}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )

    case 'assigned-by-you':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1.5 py-1 flex flex-col gap-1 justify-center overflow-hidden">
            {[
              { color: 'bg-blue-400/35',    w: 16 },
              { color: 'bg-amber-400/35',   w: 10 },
              { color: 'bg-emerald-400/35', w: 14 },
            ].map((row, i) => (
              <div key={i} className="flex items-center gap-1">
                <div className="h-[3px] rounded-full bg-line/40 flex-1" />
                <div className={cn('h-3.5 rounded-full flex-shrink-0', row.color)} style={{ width: row.w }} />
              </div>
            ))}
            <div className="flex items-center justify-between pt-0.5 border-t border-line/20 mt-0.5">
              <div className="h-[3px] rounded-full bg-line/50 w-8" />
              <div className="h-[3px] rounded-full bg-line/60 w-4" />
            </div>
          </div>
        </div>
      )

    case 'projects':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1.5 py-1 flex flex-col gap-1 overflow-hidden">
            {[
              { color: 'bg-indigo-400',  w: 80 },
              { color: 'bg-emerald-400', w: 64 },
              { color: 'bg-amber-400',   w: 74 },
              { color: 'bg-violet-400',  w: 54 },
              { color: 'bg-sky-400',     w: 68 },
            ].map((p, i) => (
              <div key={i} className="flex items-center gap-1">
                <div className={cn('h-1.5 w-1.5 rounded-full flex-shrink-0', p.color)} />
                <div className="h-[3px] rounded-full bg-line/40 flex-1" style={{ maxWidth: `${p.w}%` }} />
              </div>
            ))}
          </div>
        </div>
      )

    case 'quick-create-task':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 flex flex-col items-center justify-center gap-2 px-2 py-1.5">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-accent/15">
              <PlusCircle className="h-3.5 w-3.5 text-accent/70" />
            </div>
            <div className="w-full space-y-1">
              <div className="h-4 w-full rounded border border-line/50 bg-elevated/40" />
              <div className="h-3 w-2/3 rounded border border-line/30 bg-elevated/20" />
            </div>
          </div>
        </div>
      )

    case 'mentions':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1 py-0.5 flex flex-col overflow-hidden">
            {[70, 55, 80].map((w, i) => (
              <div key={i} className="flex items-center gap-1 py-1 border-b border-line/20 last:border-0">
                <div className="h-3 w-3 rounded-full bg-elevated flex-shrink-0" />
                <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                  <div className="flex items-center gap-0.5">
                    <div className="h-[3px] rounded-full bg-accent/40 w-5" />
                    <div className="h-[3px] rounded-full bg-line/40 flex-1" style={{ maxWidth: `${w - 20}%` }} />
                  </div>
                  <div className="h-[2px] rounded-full bg-line/25" style={{ width: `${w - 15}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )

    case 'active-timer':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 flex flex-col items-center justify-center gap-1.5 pb-1">
            <div className="text-[13px] font-bold text-ink tabular-nums tracking-tight">02:34:17</div>
            <div className="h-1.5 w-3/4 rounded-full bg-elevated overflow-hidden">
              <div className="h-full w-2/3 rounded-full bg-accent/40" />
            </div>
            <div className="h-[3px] rounded-full bg-line/30 w-1/2" />
          </div>
        </div>
      )

    case 'budget-status':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-2 py-1 flex flex-col gap-1 justify-center overflow-hidden">
            {[
              { pct: 75, color: 'bg-amber-400/40' },
              { pct: 48, color: 'bg-accent/40' },
              { pct: 91, color: 'bg-red-400/40' },
            ].map((b, i) => (
              <div key={i} className="flex items-center gap-1">
                <div className="h-[3px] rounded-full bg-line/35 w-8 flex-shrink-0" />
                <div className="flex-1 h-1.5 rounded-full bg-elevated overflow-hidden">
                  <div className="h-full rounded-full transition-all" style={{ width: `${b.pct}%` }}>
                    <div className={cn('h-full w-full rounded-full', b.color)} />
                  </div>
                </div>
                <div className="text-[6px] text-faint w-4 text-right flex-shrink-0">{b.pct}%</div>
              </div>
            ))}
          </div>
        </div>
      )

    case 'revenue-summary':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 flex flex-col px-2 py-1 overflow-hidden">
            <div className="text-[9px] font-bold text-emerald-400 mb-1">+12.4%</div>
            <div className="flex-1 flex items-end gap-0.5">
              {[28, 44, 33, 58, 48, 70, 52].map((h, i) => (
                <div key={i} className="flex-1 rounded-t bg-emerald-400/25" style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
        </div>
      )

    case 'team-birthdays':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1.5 py-0.5 flex flex-col overflow-hidden">
            {[65, 78, 55].map((w, i) => (
              <div key={i} className="flex items-center gap-1 py-1 border-b border-line/20 last:border-0">
                <div className="h-3.5 w-3.5 rounded-full bg-elevated flex-shrink-0" />
                <div className="flex-1 flex flex-col gap-0.5 min-w-0">
                  <div className="h-[3px] rounded-full bg-line/50" style={{ width: `${w}%` }} />
                  <div className="h-[2px] rounded-full bg-amber-400/40" style={{ width: `${w - 18}%` }} />
                </div>
                <Gift className="h-2.5 w-2.5 text-amber-400/50 flex-shrink-0" />
              </div>
            ))}
          </div>
        </div>
      )

    case 'my-schedule':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1.5 py-1 flex flex-col gap-0.5 overflow-hidden">
            {[
              { color: 'border-accent/50', w: 70 },
              { color: 'border-blue-400/40', w: 60 },
              { color: 'border-emerald-400/40', w: 75 },
              { color: 'border-violet-400/40', w: 55 },
            ].map((item, i) => (
              <div key={i} className={cn('border-l-2 pl-1.5 py-0.5', item.color)}>
                <div className="h-[3px] rounded-full bg-line/50" style={{ width: `${item.w}%` }} />
                <div className="h-[2px] rounded-full bg-line/25 mt-0.5" style={{ width: `${item.w - 20}%` }} />
              </div>
            ))}
          </div>
        </div>
      )

    case 'recent-files':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1 py-0.5 flex flex-col overflow-hidden">
            {[75, 60, 80, 55].map((w, i) => (
              <div key={i} className="flex items-center gap-1 py-0.5 border-b border-line/20 last:border-0">
                <div className="h-3.5 w-2.5 rounded-[2px] border border-line/40 bg-elevated/50 flex-shrink-0" />
                <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                  <div className="h-[3px] rounded-full bg-line/50" style={{ width: `${w}%` }} />
                  <div className="h-[2px] rounded-full bg-line/25" style={{ width: `${w - 25}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )

    // ── New large widgets ────────────────────────────────────────────────────

    case 'hours-overview':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1.5 py-1 flex flex-col gap-0.5 overflow-hidden">
            {[
              { w: 88 }, { w: 72 }, { w: 65 }, { w: 54 }, { w: 80 }, { w: 46 },
            ].map(({ w }, i) => (
              <div key={i} className="flex items-center gap-1">
                <div className="h-3 w-3 rounded-full bg-elevated flex-shrink-0" />
                <div className="flex-1 h-1.5 rounded-full bg-elevated overflow-hidden">
                  <div className="h-full rounded-full bg-accent/35" style={{ width: `${w}%` }} />
                </div>
                <div className="text-[6px] text-faint w-5 text-right flex-shrink-0">{Math.round(w * 0.45)}h</div>
              </div>
            ))}
          </div>
        </div>
      )

    case 'salary-overview':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1.5 py-1 flex flex-col gap-0.5 overflow-hidden">
            <div className="flex gap-1 pb-0.5 border-b border-line/30 mb-0.5">
              <div className="h-[3px] rounded-full bg-line/50 flex-1" />
              <div className="h-[3px] rounded-full bg-line/35 w-8" />
              <div className="h-[3px] rounded-full bg-emerald-400/40 w-6" />
            </div>
            {[68, 55, 78, 62, 70].map((w, i) => (
              <div key={i} className="flex items-center gap-1">
                <div className="h-3 w-3 rounded-full bg-elevated flex-shrink-0" />
                <div className="h-[3px] rounded-full bg-line/40 flex-1" style={{ maxWidth: `${w}%` }} />
                <div className="h-[3px] rounded-full bg-emerald-400/30 w-7 flex-shrink-0" />
              </div>
            ))}
          </div>
        </div>
      )

    case 'reports-hub':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 p-1.5 grid grid-cols-2 gap-1 overflow-hidden">
            {[BarChart3, Users, DollarSign, Clock, FileText, BarChart2].map((Ico, i) => (
              <div key={i} className="rounded-[3px] border border-line/40 bg-elevated/30 flex items-center gap-1 px-1 py-0.5">
                <div className="flex h-2.5 w-2.5 items-center justify-center rounded-[2px] bg-elevated flex-shrink-0">
                  <Ico className="h-1.5 w-1.5 text-faint" />
                </div>
                <div className="h-[3px] rounded-full bg-line/40 flex-1" />
              </div>
            ))}
          </div>
        </div>
      )

    case 'cash-flow-detail':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 flex items-end gap-0.5 px-1.5 pb-1.5 pt-1 overflow-hidden">
            {[
              [55, 38], [62, 44], [48, 30], [75, 52], [68, 40], [82, 58], [70, 46],
              [88, 60], [78, 50], [92, 64], [84, 56], [95, 70],
            ].map(([inc, exp], i) => (
              <div key={i} className="flex-1 flex flex-col-reverse gap-[1px]">
                <div className="rounded-t bg-emerald-400/40" style={{ height: `${inc}%` }} />
                <div className="rounded-t bg-red-400/30" style={{ height: `${exp}%` }} />
              </div>
            ))}
          </div>
        </div>
      )

    case 'invoices-list':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1.5 py-1 flex flex-col gap-0.5 overflow-hidden">
            <div className="flex gap-1 pb-0.5 border-b border-line/30 mb-0.5">
              <div className="h-[3px] rounded-full bg-line/50 flex-1" />
              <div className="h-[3px] rounded-full bg-line/35 w-6" />
              <div className="h-[3px] rounded-full bg-line/35 w-8" />
            </div>
            {[
              { status: 'bg-emerald-400/50' },
              { status: 'bg-amber-400/50' },
              { status: 'bg-emerald-400/50' },
              { status: 'bg-red-400/50' },
              { status: 'bg-amber-400/50' },
            ].map(({ status }, i) => (
              <div key={i} className="flex items-center gap-1">
                <div className="h-[3px] rounded-full bg-line/40 flex-1" />
                <div className="h-[3px] rounded-full bg-line/40 w-6 flex-shrink-0" />
                <div className={cn('h-1.5 w-1.5 rounded-full flex-shrink-0', status)} />
              </div>
            ))}
          </div>
        </div>
      )

    case 'budget-overview':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1.5 py-1 flex flex-col gap-1 justify-center overflow-hidden">
            {[
              { pct: 85, color: 'bg-amber-400/40', label: 'Salaries' },
              { pct: 52, color: 'bg-accent/40',    label: 'Marketing' },
              { pct: 38, color: 'bg-blue-400/40',  label: 'Software' },
              { pct: 91, color: 'bg-red-400/40',   label: 'Operations' },
              { pct: 24, color: 'bg-emerald-400/40', label: 'Travel' },
            ].map((b, i) => (
              <div key={i} className="flex items-center gap-1">
                <div className="text-[5px] text-faint w-8 flex-shrink-0 truncate">{b.label}</div>
                <div className="flex-1 h-1.5 rounded-full bg-elevated overflow-hidden">
                  <div className={cn('h-full rounded-full', b.color)} style={{ width: `${b.pct}%` }} />
                </div>
                <div className="text-[5px] text-faint w-4 text-right flex-shrink-0">{b.pct}%</div>
              </div>
            ))}
          </div>
        </div>
      )

    case 'transactions-list':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1.5 py-1 flex flex-col gap-0.5 overflow-hidden">
            {[
              { color: 'text-emerald-400' },
              { color: 'text-red-400' },
              { color: 'text-emerald-400' },
              { color: 'text-red-400' },
              { color: 'text-red-400' },
              { color: 'text-emerald-400' },
            ].map(({ color }, i) => (
              <div key={i} className="flex items-center gap-1 py-0.5 border-b border-line/20 last:border-0">
                <div className="h-3 w-3 rounded-full bg-elevated flex-shrink-0" />
                <div className="h-[3px] rounded-full bg-line/40 flex-1" />
                <div className={cn('text-[6px] font-semibold flex-shrink-0 w-5 text-right', color)}>$</div>
              </div>
            ))}
          </div>
        </div>
      )

    case 'calendar-view':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 p-1.5 flex flex-col gap-0.5 overflow-hidden">
            {/* Day headers */}
            <div className="grid grid-cols-7 gap-0.5 mb-0.5">
              {['S','M','T','W','T','F','S'].map((d, i) => (
                <div key={i} className="text-[5px] text-faint text-center font-semibold">{d}</div>
              ))}
            </div>
            {/* 5 weeks × 7 days */}
            {[
              [0,0,0,1,2,3,4],
              [5,6,7,8,9,10,11],
              [12,13,14,15,16,17,18],
              [19,20,21,22,23,24,25],
              [26,27,28,29,30,0,0],
            ].map((week, wi) => (
              <div key={wi} className="grid grid-cols-7 gap-0.5">
                {week.map((d, di) => (
                  <div key={di} className={cn(
                    'h-3 rounded-[2px] flex items-center justify-center',
                    d === 0 && 'opacity-0',
                    d === 15 && 'bg-accent text-white',
                    (d === 18 || d === 22) && 'bg-accent/20',
                  )}>
                    {d > 0 && <span className={cn('text-[5px]', d === 15 ? 'text-white' : 'text-faint')}>{d}</span>}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )

    case 'notes-list':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 p-1.5 flex flex-col gap-1 overflow-hidden">
            {[72, 58, 80].map((w, i) => (
              <div key={i} className="rounded-[3px] border border-line/40 bg-elevated/20 px-1.5 py-1 flex flex-col gap-0.5">
                <div className="h-[3px] rounded-full bg-line/60 font-bold" style={{ width: `${w * 0.6}%` }} />
                <div className="h-[2px] rounded-full bg-line/30" style={{ width: `${w}%` }} />
                <div className="h-[2px] rounded-full bg-line/20" style={{ width: `${w - 18}%` }} />
              </div>
            ))}
          </div>
        </div>
      )

    // ── New small widgets ────────────────────────────────────────────────────

    case 'hours-team':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1 py-0.5 flex flex-col overflow-hidden">
            {[80, 65, 90, 55].map((w, i) => (
              <div key={i} className="flex items-center gap-1 py-0.5 border-b border-line/20 last:border-0">
                <div className="h-3 w-3 rounded-full bg-elevated flex-shrink-0" />
                <div className="flex-1 h-1.5 rounded-full bg-elevated overflow-hidden">
                  <div className="h-full rounded-full bg-accent/35" style={{ width: `${w}%` }} />
                </div>
                <div className="text-[5px] text-faint w-5 text-right flex-shrink-0">{Math.round(w * 0.4)}h</div>
              </div>
            ))}
          </div>
        </div>
      )

    case 'task-stats':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 p-1 grid grid-cols-3 gap-1 overflow-hidden">
            {[
              { label: 'Open', val: '12', color: 'text-blue-400' },
              { label: 'Done', val: '8',  color: 'text-emerald-400' },
              { label: 'Late', val: '3',  color: 'text-red-400' },
            ].map((s, i) => (
              <div key={i} className="flex flex-col items-center justify-center rounded-[3px] bg-elevated/40 border border-line/30">
                <div className={cn('text-[9px] font-bold', s.color)}>{s.val}</div>
                <div className="text-[5px] text-faint leading-none">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      )

    case 'department-summary':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1 py-0.5 flex flex-col overflow-hidden">
            {[
              { color: 'bg-indigo-400/40' },
              { color: 'bg-emerald-400/40' },
              { color: 'bg-amber-400/40' },
            ].map(({ color }, i) => (
              <div key={i} className="flex items-center gap-1 py-1 border-b border-line/20 last:border-0">
                <div className={cn('h-3 w-3 rounded-[3px] flex-shrink-0', color)} />
                <div className="h-[3px] rounded-full bg-line/50 flex-1" />
                <div className="text-[6px] text-faint flex-shrink-0">3</div>
              </div>
            ))}
          </div>
        </div>
      )

    case 'payroll-summary':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-2 py-1 flex flex-col justify-center gap-1.5 overflow-hidden">
            <div className="flex items-center justify-between">
              <div className="h-[3px] rounded-full bg-line/40 w-12" />
              <div className="h-[3px] rounded-full bg-emerald-400/50 w-8" />
            </div>
            <div className="h-px bg-line/20" />
            <div className="flex items-center justify-between">
              <div className="h-[3px] rounded-full bg-line/40 w-10" />
              <div className="h-[3px] rounded-full bg-amber-400/50 w-6" />
            </div>
            <div className="text-[6px] text-faint text-center mt-0.5">This month</div>
          </div>
        </div>
      )

    case 'hr-reports':
    case 'finance-reports':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1.5 py-1 flex flex-col gap-0.5 overflow-hidden">
            {[72, 58, 80, 64].map((w, i) => (
              <div key={i} className="flex items-center gap-1 py-0.5 border-b border-line/20 last:border-0">
                <div className="flex h-3 w-3 items-center justify-center rounded-[2px] bg-elevated flex-shrink-0">
                  <Icon className="h-1.5 w-1.5 text-faint" />
                </div>
                <div className="h-[3px] rounded-full bg-line/40 flex-1" style={{ maxWidth: `${w}%` }} />
              </div>
            ))}
          </div>
        </div>
      )

    case 'calendar-today':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1.5 py-1 flex flex-col gap-0.5 overflow-hidden">
            {[
              { color: 'border-accent/50',        w: 70 },
              { color: 'border-blue-400/40',       w: 80 },
              { color: 'border-violet-400/40',     w: 60 },
            ].map((item, i) => (
              <div key={i} className={cn('border-l-2 pl-1.5 py-0.5', item.color)}>
                <div className="h-[3px] rounded-full bg-line/50" style={{ width: `${item.w}%` }} />
                <div className="h-[2px] rounded-full bg-line/25 mt-0.5" style={{ width: `${item.w - 20}%` }} />
              </div>
            ))}
          </div>
        </div>
      )

    case 'pinned-notes':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1.5 py-0.5 flex flex-col overflow-hidden">
            {[68, 80, 55].map((w, i) => (
              <div key={i} className="flex items-start gap-1 py-0.5 border-b border-line/20 last:border-0">
                <Bookmark className="h-2 w-2 text-accent/60 flex-shrink-0 mt-0.5" />
                <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                  <div className="h-[3px] rounded-full bg-line/55" style={{ width: `${w}%` }} />
                  <div className="h-[2px] rounded-full bg-line/25" style={{ width: `${w - 20}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )

    case 'recent-transactions':
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 px-1 py-0.5 flex flex-col overflow-hidden">
            {[
              { sign: '+', color: 'text-emerald-400' },
              { sign: '−', color: 'text-red-400' },
              { sign: '−', color: 'text-red-400' },
              { sign: '+', color: 'text-emerald-400' },
            ].map(({ sign, color }, i) => (
              <div key={i} className="flex items-center gap-1 py-0.5 border-b border-line/20 last:border-0">
                <div className={cn('text-[7px] font-bold flex-shrink-0 w-2.5', color)}>{sign}</div>
                <div className="h-[3px] rounded-full bg-line/40 flex-1" />
                <div className={cn('h-[3px] rounded-full flex-shrink-0 w-5', color === 'text-emerald-400' ? 'bg-emerald-400/35' : 'bg-red-400/35')} />
              </div>
            ))}
          </div>
        </div>
      )

    default:
      return (
        <div className="h-full flex flex-col">
          <Header />
          <div className="flex-1 flex flex-col items-center justify-center gap-1.5 pb-1">
            <div className="flex h-5 w-5 items-center justify-center rounded-lg bg-elevated">
              <Icon className="h-2.5 w-2.5 text-faint" />
            </div>
            <div className="flex flex-col gap-1 items-center">
              <div className="h-[3px] rounded-full bg-line/30 w-10" />
              <div className="h-[3px] rounded-full bg-line/20 w-7" />
            </div>
          </div>
        </div>
      )
  }
}

// ─── Layout thumbnail (full realistic preview of a HomeSlots config) ──────────

function LayoutThumbnail({ slots }: { slots: HomeSlots }) {
  const SlotBox = ({ id, className }: { id: HomeSlotId; className?: string }) => (
    <div className={cn('rounded-[4px] border border-line/50 bg-surface/80 overflow-hidden', className)}>
      <WidgetThumbnail widgetId={slots[id]} slotType={SLOT_TYPE_MAP[id]} />
    </div>
  )
  return (
    <div className="rounded-lg bg-canvas/60 border border-line/40 p-1.5 space-y-1">
      <div className="grid grid-cols-3 gap-1">
        <div className="col-span-2"><SlotBox id="slot-a" className="h-14" /></div>
        <SlotBox id="slot-b" className="h-14" />
      </div>
      <div className="grid grid-cols-3 gap-1">
        <SlotBox id="stat-1" className="h-[26px]" />
        <SlotBox id="stat-2" className="h-[26px]" />
        <SlotBox id="stat-3" className="h-[26px]" />
      </div>
      <div className="grid grid-cols-3 gap-1">
        <div className="col-span-2"><SlotBox id="slot-d" className="h-20" /></div>
        <div className="h-20 flex flex-col gap-1">
          <SlotBox id="slot-e" className="h-[37px]" />
          <SlotBox id="slot-f" className="flex-1" />
        </div>
      </div>
    </div>
  )
}

// ─── Saved layout card ────────────────────────────────────────────────────────

function SavedLayoutCard({
  layout, isCurrent, onLoad, onDelete,
}: {
  layout: SavedHomeLayout
  isCurrent: boolean
  onLoad: () => void
  onDelete: () => void
}) {
  return (
    <div className={cn(
      'rounded-xl border overflow-hidden transition-colors',
      isCurrent ? 'border-accent/40' : 'border-line hover:border-accent/30',
    )}>
      <div className={cn('p-2.5', isCurrent ? 'bg-accent/5' : 'bg-surface')}>
        <LayoutThumbnail slots={layout.slots} />
      </div>
      <div className={cn(
        'flex items-center gap-2 px-3 py-2.5 border-t',
        isCurrent ? 'border-accent/20 bg-accent/5' : 'border-line bg-elevated/30',
      )}>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="text-[12px] font-semibold text-ink truncate leading-none">{layout.name}</p>
            {isCurrent && (
              <span className="text-[9px] font-bold text-accent px-1.5 py-0.5 rounded-full bg-accent/15 leading-none flex-shrink-0">
                Active
              </span>
            )}
          </div>
          <p className="text-[10px] text-faint mt-0.5">
            {new Date(layout.savedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </p>
        </div>
        {!isCurrent && (
          <button
            onClick={onLoad}
            className="flex-shrink-0 px-3 py-1.5 rounded-lg bg-accent text-white text-[11px] font-semibold hover:bg-accent-hover transition-colors"
          >
            Load
          </button>
        )}
        <button
          onClick={onDelete}
          className="flex-shrink-0 flex h-7 w-7 items-center justify-center rounded-lg border border-line/60 text-faint hover:text-ink hover:bg-elevated transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}

// ─── Sortable sub-page row ────────────────────────────────────────────────────

function SortableSubItem({
  id, label, icon: Icon, isHidden, onToggle,
}: {
  id: string; label: string; icon: React.ElementType
  isHidden: boolean; onToggle: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'flex items-center gap-2 px-2.5 py-1.5 rounded-lg transition-colors duration-100',
        isDragging ? 'bg-elevated shadow-sm z-50 opacity-90' : 'hover:bg-elevated/40',
      )}
    >
      <button {...attributes} {...listeners} tabIndex={-1}
        className="flex-shrink-0 cursor-grab active:cursor-grabbing text-faint hover:text-muted transition-colors touch-none p-0.5 rounded">
        <GripVertical className="h-3 w-3" />
      </button>
      <div className={cn(
        'flex h-5 w-5 items-center justify-center rounded-md flex-shrink-0 transition-colors',
        !isHidden ? 'bg-accent/10' : 'bg-elevated',
      )}>
        <Icon className={cn('h-3 w-3', !isHidden ? 'text-accent' : 'text-faint')} />
      </div>
      <span className={cn('flex-1 text-xs font-medium transition-colors', !isHidden ? 'text-ink' : 'text-muted')}>
        {label}
      </span>
      <Toggle on={!isHidden} onToggle={onToggle} />
    </div>
  )
}

// ─── Sortable nav group row ───────────────────────────────────────────────────

function SortableNavGroupRow({
  id, hidden, expanded, subHidden, subOrder,
  onToggle, onExpand, onToggleSub, onReorderSub,
}: {
  id: string; hidden: boolean; expanded: boolean
  subHidden: (href: string) => boolean; subOrder: string[]
  onToggle: () => void; onExpand: () => void
  onToggleSub: (href: string) => void; onReorderSub: (newOrder: string[]) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  const meta = NAV_META[id]
  if (!meta) return null
  const Icon = meta.icon
  const visibleCount = meta.items.filter(i => !subHidden(i.href)).length

  const subSensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const handleSubDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIdx = subOrder.indexOf(active.id as string)
    const newIdx = subOrder.indexOf(over.id as string)
    onReorderSub(arrayMove(subOrder, oldIdx, newIdx))
  }, [subOrder, onReorderSub])

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'rounded-xl border transition-all duration-150',
        isDragging ? 'border-accent/30 bg-accent/5 shadow-xl z-50 opacity-95' : 'border-transparent',
      )}
    >
      <div className={cn(
        'flex items-center gap-2 px-2.5 py-2.5 rounded-xl transition-colors duration-150 cursor-default',
        !isDragging && 'hover:bg-elevated/50',
      )}>
        <button {...attributes} {...listeners} tabIndex={-1}
          className="flex-shrink-0 cursor-grab active:cursor-grabbing text-faint hover:text-muted transition-colors touch-none p-0.5 rounded">
          <GripVertical className="h-3.5 w-3.5" />
        </button>
        <div className={cn(
          'flex h-7 w-7 items-center justify-center rounded-lg flex-shrink-0 transition-colors',
          !hidden ? 'bg-accent/12' : 'bg-elevated',
        )}>
          <Icon className={cn('h-3.5 w-3.5 transition-colors', !hidden ? 'text-accent' : 'text-faint')} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <p className={cn('text-[13px] font-medium leading-none transition-colors', !hidden ? 'text-ink' : 'text-muted')}>
              {meta.label}
            </p>
            {!hidden && visibleCount < meta.items.length && (
              <span className="text-[10px] font-semibold px-1.5 py-[2px] rounded-full bg-elevated text-faint tabular-nums leading-none">
                {visibleCount}/{meta.items.length}
              </span>
            )}
          </div>
          <p className="text-[11px] text-faint mt-0.5">{meta.sub}</p>
        </div>
        <button onClick={onExpand} title={expanded ? 'Collapse pages' : 'Manage pages'}
          className="flex-shrink-0 flex items-center gap-1 px-1.5 py-1 rounded-md text-faint hover:text-muted hover:bg-elevated transition-colors text-[10px] font-medium">
          <span className="hidden sm:inline">Pages</span>
          <ChevronDown className={cn('h-3 w-3 transition-transform duration-200', expanded && 'rotate-180')} />
        </button>
        <Toggle on={!hidden} onToggle={onToggle} />
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <DndContext sensors={subSensors} collisionDetection={closestCenter} onDragEnd={handleSubDragEnd}>
              <SortableContext items={subOrder} strategy={verticalListSortingStrategy}>
                <div className="ml-6 mr-2 pb-2 space-y-0.5">
                  {subOrder.map(href => {
                    const item = meta.items.find(i => i.href === href)
                    if (!item) return null
                    return (
                      <SortableSubItem
                        key={href} id={href} label={item.label} icon={item.icon}
                        isHidden={subHidden(href)} onToggle={() => onToggleSub(href)}
                      />
                    )
                  })}
                </div>
              </SortableContext>
            </DndContext>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ─── Interactive slot card for the current-layout minimap ────────────────────

function SlotCard({ slotId, className, onPick }: {
  slotId: HomeSlotId; className?: string; onPick: (id: HomeSlotId) => void
}) {
  const { prefs } = useUIPreferences()
  const widgetId = prefs.homeSlots[slotId]
  const widget = getWidgetDef(widgetId)
  const WIcon = WIDGET_ICONS[widgetId] ?? Brain
  const isStat = slotId.startsWith('stat-')
  return (
    <motion.button
      onClick={() => onPick(slotId)}
      whileTap={{ scale: 0.96 }}
      transition={{ duration: 0.1 }}
      className={cn(
        'w-full text-left rounded-lg border border-line bg-elevated/30 hover:bg-elevated hover:border-accent/30 transition-colors duration-150 group overflow-hidden flex flex-col',
        className,
      )}
    >
      <div className={cn('flex items-center gap-1.5 px-2 py-1.5 flex-shrink-0', !isStat && 'border-b border-line/50')}>
        <WIcon className="h-2.5 w-2.5 text-faint group-hover:text-accent/70 flex-shrink-0 transition-colors" />
        <span className="text-[10px] font-medium text-muted group-hover:text-ink truncate transition-colors leading-none">
          {widget?.label ?? widgetId}
        </span>
      </div>
      {!isStat && (
        <div className="flex-1 p-1.5 flex flex-col gap-1 justify-start">
          <div className="h-[3px] rounded-full bg-line/60 w-4/5" />
          <div className="h-[3px] rounded-full bg-line/40 w-3/5" />
          <div className="h-[3px] rounded-full bg-line/30 w-2/3" />
        </div>
      )}
    </motion.button>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export function InterfaceCustomizer() {
  const { prefs, updatePrefs } = useUIPreferences()
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({})
  const [pickingSlot, setPickingSlot] = useState<HomeSlotId | null>(null)
  const [pickerSearch, setPickerSearch] = useState('')
  const [pickerCategory, setPickerCategory] = useState<'all' | WidgetCategory>('all')
  const [savedViewOpen, setSavedViewOpen] = useState(false)
  const [savingLayout, setSavingLayout] = useState(false)
  const [layoutName, setLayoutName] = useState('')

  const orderedNavIds = [
    ...prefs.navGroupOrder.filter(id => ALL_NAV_IDS.includes(id)),
    ...ALL_NAV_IDS.filter(id => !prefs.navGroupOrder.includes(id)),
  ]

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const handleNavDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIdx = orderedNavIds.indexOf(active.id as string)
    const newIdx = orderedNavIds.indexOf(over.id as string)
    updatePrefs({ navGroupOrder: arrayMove(orderedNavIds, oldIdx, newIdx) })
  }, [orderedNavIds, updatePrefs])

  const toggleNav = useCallback((id: string) => {
    const cur = prefs.hiddenNavGroups
    updatePrefs({ hiddenNavGroups: cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id] })
  }, [prefs.hiddenNavGroups, updatePrefs])

  const toggleNavItem = useCallback((href: string) => {
    const cur = prefs.hiddenNavItems
    updatePrefs({ hiddenNavItems: cur.includes(href) ? cur.filter(x => x !== href) : [...cur, href] })
  }, [prefs.hiddenNavItems, updatePrefs])

  const toggleExpand = useCallback((id: string) => {
    setExpandedGroups(prev => ({ ...prev, [id]: !prev[id] }))
  }, [])

  const getSubOrder = useCallback((groupId: string): string[] => {
    const allHrefs = NAV_META[groupId]?.items.map(i => i.href) ?? []
    const saved = prefs.navItemOrder?.[groupId]
    if (!saved) return allHrefs
    return [
      ...saved.filter(h => allHrefs.includes(h)),
      ...allHrefs.filter(h => !saved.includes(h)),
    ]
  }, [prefs.navItemOrder])

  const handleReorderSub = useCallback((groupId: string, newOrder: string[]) => {
    updatePrefs({ navItemOrder: { ...(prefs.navItemOrder ?? {}), [groupId]: newOrder } })
  }, [prefs.navItemOrder, updatePrefs])

  // ── Picker open/close ──────────────────────────────────────────────────────
  const openPicker = useCallback((id: HomeSlotId) => {
    setPickingSlot(id)
    setPickerSearch('')
    setPickerCategory('all')
  }, [])

  const closePicker = useCallback(() => {
    setPickingSlot(null)
    setPickerSearch('')
    setPickerCategory('all')
  }, [])

  // ── Widget filtering ───────────────────────────────────────────────────────
  const allWidgetsForSlot = pickingSlot ? getWidgetsForSlotType(SLOT_TYPE_MAP[pickingSlot]) : []

  const availableCategories = pickingSlot
    ? (['all' as const, ...CATEGORY_ORDER.filter(cat =>
        allWidgetsForSlot.some(w => w.category === cat)
      )])
    : []

  const filteredWidgets = allWidgetsForSlot.filter(w => {
    if (pickerCategory !== 'all' && w.category !== pickerCategory) return false
    if (pickerSearch.trim()) {
      const q = pickerSearch.toLowerCase()
      return w.label.toLowerCase().includes(q) || w.description.toLowerCase().includes(q)
    }
    return true
  })

  // ── Saved layouts ──────────────────────────────────────────────────────────
  const currentLayouts = prefs.savedHomeLayouts ?? []
  const slotsMatch = (a: HomeSlots, b: HomeSlots) => JSON.stringify(a) === JSON.stringify(b)

  const handleSaveLayout = () => {
    const name = layoutName.trim()
    if (!name) return
    const newLayout: SavedHomeLayout = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2),
      name,
      slots: { ...prefs.homeSlots },
      savedAt: new Date().toISOString(),
    }
    updatePrefs({ savedHomeLayouts: [...currentLayouts, newLayout] })
    setLayoutName('')
    setSavingLayout(false)
  }

  const closeSavedView = () => {
    setSavedViewOpen(false)
    setSavingLayout(false)
    setLayoutName('')
  }

  const viewKey = pickingSlot !== null ? 'picker' : savedViewOpen ? 'saved' : 'minimap'

  // ── Slot thumbnail height per type ─────────────────────────────────────────
  const pickerThumbHeight = pickingSlot
    ? ({ large: 'h-[72px]', small: 'h-[68px]', stat: 'h-10' } as const)[SLOT_TYPE_MAP[pickingSlot]]
    : 'h-16'

  return (
    <div className="space-y-7">

      {/* ── NAVIGATION ── */}
      <Section title="Navigation" description="Show or hide sections. Tap Pages to manage individual sub-pages.">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleNavDragEnd}>
          <SortableContext items={orderedNavIds} strategy={verticalListSortingStrategy}>
            <div className="space-y-0.5">
              {orderedNavIds.map(id => (
                <SortableNavGroupRow
                  key={id} id={id}
                  hidden={prefs.hiddenNavGroups.includes(id)}
                  expanded={!!expandedGroups[id]}
                  subHidden={href => prefs.hiddenNavItems.includes(href)}
                  subOrder={getSubOrder(id)}
                  onToggle={() => toggleNav(id)}
                  onExpand={() => toggleExpand(id)}
                  onToggleSub={toggleNavItem}
                  onReorderSub={newOrder => handleReorderSub(id, newOrder)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </Section>

      <div className="h-px bg-line" />

      {/* ── HOME PAGE ── */}
      <Section title="Home Page">
        <AnimatePresence mode="wait" initial={false}>

          {/* ── Widget picker ── */}
          {viewKey === 'picker' && (
            <motion.div key="picker"
              initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 14 }} transition={SLIDE_TRANSITION}
            >
              {/* Header */}
              <div className="flex items-center gap-2 mb-4">
                <button onClick={closePicker}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-faint hover:text-ink hover:bg-elevated transition-colors flex-shrink-0">
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-ink leading-none truncate">
                    {SLOT_LABEL_MAP[pickingSlot!]}
                  </p>
                  <p className="text-[10px] text-faint mt-0.5">
                    {allWidgetsForSlot.length} widgets available
                  </p>
                </div>
              </div>

              {/* Search */}
              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-faint pointer-events-none" />
                <input
                  autoFocus
                  type="text"
                  placeholder="Search widgets…"
                  value={pickerSearch}
                  onChange={e => setPickerSearch(e.target.value)}
                  className="w-full h-9 pl-9 pr-3 rounded-xl border border-line bg-elevated/50 text-[13px] text-ink placeholder:text-faint outline-none focus:border-accent/50 transition-colors"
                />
                {pickerSearch && (
                  <button onClick={() => setPickerSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-faint hover:text-muted transition-colors">
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Category pills */}
              {!pickerSearch && (
                <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-3">
                  {availableCategories.map(cat => {
                    const CatIcon = cat === 'all' ? LayoutGrid : CATEGORY_ICONS[cat]
                    const isActive = pickerCategory === cat
                    return (
                      <button
                        key={cat}
                        onClick={() => setPickerCategory(cat)}
                        className={cn(
                          'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap flex-shrink-0 transition-all duration-150',
                          isActive
                            ? 'bg-accent text-white shadow-sm'
                            : 'bg-elevated text-muted hover:text-ink hover:bg-elevated/80',
                        )}
                      >
                        <CatIcon className="h-3 w-3" />
                        {cat === 'all' ? 'All' : CATEGORY_LABELS[cat]}
                      </button>
                    )
                  })}
                </div>
              )}

              {/* Widget grid */}
              {filteredWidgets.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 gap-2 text-center">
                  <Search className="h-6 w-6 text-faint" />
                  <p className="text-[12px] font-medium text-muted">No widgets match</p>
                  <p className="text-[11px] text-faint">"{pickerSearch}"</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {filteredWidgets.map(widget => {
                    const isCurrent = prefs.homeSlots[pickingSlot!] === widget.id
                    return (
                      <motion.button
                        key={widget.id}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                          updatePrefs({ homeSlots: { ...prefs.homeSlots, [pickingSlot!]: widget.id } })
                          closePicker()
                        }}
                        className={cn(
                          'relative rounded-xl border overflow-hidden text-left transition-all duration-150',
                          isCurrent
                            ? 'border-accent ring-1 ring-accent/20'
                            : 'border-line hover:border-accent/40',
                        )}
                      >
                        {/* Thumbnail area */}
                        <div className={cn('bg-surface/80 border-b border-line/40', pickerThumbHeight)}>
                          <WidgetThumbnail widgetId={widget.id} slotType={SLOT_TYPE_MAP[pickingSlot!]} />
                        </div>

                        {/* Name row */}
                        <div className={cn(
                          'px-2 py-1.5',
                          isCurrent ? 'bg-accent/8' : 'bg-elevated/30',
                        )}>
                          <p className={cn(
                            'text-[11px] font-semibold leading-tight truncate',
                            isCurrent ? 'text-accent' : 'text-ink',
                          )}>
                            {widget.label}
                          </p>
                        </div>

                        {/* Active badge */}
                        {isCurrent && (
                          <div className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent shadow-sm">
                            <CheckCircle2 className="h-2.5 w-2.5 text-white" />
                          </div>
                        )}
                      </motion.button>
                    )
                  })}
                </div>
              )}

              {/* Count footer */}
              {filteredWidgets.length > 0 && (
                <p className="text-[10px] text-faint text-center mt-3">
                  {filteredWidgets.length} widget{filteredWidgets.length !== 1 ? 's' : ''}
                  {pickerSearch ? ` matching "${pickerSearch}"` : pickerCategory !== 'all' ? ` in ${CATEGORY_LABELS[pickerCategory as WidgetCategory]}` : ' available'}
                </p>
              )}
            </motion.div>
          )}

          {/* ── Saved layouts page ── */}
          {viewKey === 'saved' && (
            <motion.div key="saved"
              initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 14 }} transition={SLIDE_TRANSITION}
              className="space-y-4"
            >
              <button onClick={closeSavedView}
                className="flex items-center gap-1.5 text-xs text-faint hover:text-muted transition-colors">
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to layout
              </button>

              <AnimatePresence initial={false}>
                {savingLayout ? (
                  <motion.div key="form"
                    initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.14 }}
                    className="flex items-center gap-2"
                  >
                    <input
                      autoFocus
                      type="text"
                      value={layoutName}
                      onChange={e => setLayoutName(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') handleSaveLayout()
                        if (e.key === 'Escape') { setSavingLayout(false); setLayoutName('') }
                      }}
                      placeholder="Layout name…"
                      className="flex-1 h-9 rounded-lg border border-line bg-elevated/60 px-3 text-[13px] text-ink placeholder:text-faint outline-none focus:border-accent/60 transition-colors"
                    />
                    <button onClick={handleSaveLayout} disabled={!layoutName.trim()}
                      className="flex h-9 items-center gap-1.5 px-3 rounded-lg bg-accent text-white text-[12px] font-semibold disabled:opacity-40 hover:bg-accent-hover transition-colors flex-shrink-0">
                      <Save className="h-3 w-3" />Save
                    </button>
                    <button onClick={() => { setSavingLayout(false); setLayoutName('') }}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-faint hover:text-ink hover:bg-elevated transition-colors flex-shrink-0">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </motion.div>
                ) : (
                  <motion.button key="save-btn"
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    onClick={() => setSavingLayout(true)}
                    className="w-full flex items-center justify-center gap-2 h-9 rounded-xl border border-dashed border-line text-[12px] font-medium text-faint hover:text-muted hover:border-accent/40 hover:bg-elevated/40 transition-all duration-150"
                  >
                    <Save className="h-3.5 w-3.5" />Save current layout
                  </motion.button>
                )}
              </AnimatePresence>

              {currentLayouts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 gap-3 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-elevated">
                    <Save className="h-5 w-5 text-faint" />
                  </div>
                  <div>
                    <p className="text-[13px] font-medium text-muted">No saved layouts yet</p>
                    <p className="text-[11px] text-faint mt-0.5">Customize your home page and save it above</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {currentLayouts.map(layout => (
                    <SavedLayoutCard
                      key={layout.id}
                      layout={layout}
                      isCurrent={slotsMatch(layout.slots, prefs.homeSlots)}
                      onLoad={() => updatePrefs({ homeSlots: { ...layout.slots } })}
                      onDelete={() => updatePrefs({ savedHomeLayouts: currentLayouts.filter(l => l.id !== layout.id) })}
                    />
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* ── Current layout minimap ── */}
          {viewKey === 'minimap' && (
            <motion.div key="minimap"
              initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }} transition={SLIDE_TRANSITION}
              className="space-y-3"
            >
              <p className="text-[10px] font-bold uppercase tracking-widest text-faint">
                Current Layout
                <span className="ml-1.5 font-normal normal-case tracking-normal text-faint/60">— tap a slot to change it</span>
              </p>

              <div className="space-y-1.5">
                <div className="grid grid-cols-3 gap-1.5">
                  <div className="col-span-2">
                    <SlotCard slotId="slot-a" className="h-14" onPick={openPicker} />
                  </div>
                  <SlotCard slotId="slot-b" className="h-14" onPick={openPicker} />
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <SlotCard slotId="stat-1" className="h-8" onPick={openPicker} />
                  <SlotCard slotId="stat-2" className="h-8" onPick={openPicker} />
                  <SlotCard slotId="stat-3" className="h-8" onPick={openPicker} />
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <div className="col-span-2">
                    <SlotCard slotId="slot-d" className="h-24" onPick={openPicker} />
                  </div>
                  <div className="h-24 flex flex-col gap-1.5">
                    <SlotCard slotId="slot-e" className="h-10 flex-shrink-0" onPick={openPicker} />
                    <SlotCard slotId="slot-f" className="flex-1" onPick={openPicker} />
                  </div>
                </div>
              </div>

              <button
                onClick={() => setSavedViewOpen(true)}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-line hover:border-accent/30 hover:bg-elevated/50 transition-all duration-150 group"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-elevated flex-shrink-0 group-hover:bg-accent/10 transition-colors">
                  <Save className="h-3.5 w-3.5 text-faint group-hover:text-accent transition-colors" />
                </div>
                <div className="flex-1 text-left min-w-0">
                  <p className="text-[13px] font-medium text-ink">Saved Layouts</p>
                  <p className="text-[11px] text-faint">
                    {currentLayouts.length === 0
                      ? 'Save and load home page configurations'
                      : `${currentLayouts.length} saved layout${currentLayouts.length !== 1 ? 's' : ''}`}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 text-faint group-hover:text-muted transition-colors flex-shrink-0" />
              </button>
            </motion.div>
          )}

        </AnimatePresence>
      </Section>

      <div className="h-px bg-line" />

      {/* ── DISPLAY ── */}
      <Section title="Display">
        <div className="flex items-center gap-2 px-2.5 py-2.5 rounded-xl border border-transparent hover:bg-elevated/50 transition-colors duration-150">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-elevated flex-shrink-0">
            <Gauge className="h-3.5 w-3.5 text-faint" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-medium text-ink">Density</p>
            <p className="text-[11px] text-faint">Controls spacing across the interface</p>
          </div>
          <div className="flex gap-0.5 rounded-md bg-elevated p-0.5 flex-shrink-0">
            {(['comfortable', 'compact'] as const).map(d => (
              <button key={d} onClick={() => updatePrefs({ density: d })}
                className={cn(
                  'px-2.5 py-1 rounded text-[11px] font-semibold transition-all duration-150 leading-none',
                  prefs.density === d ? 'bg-canvas text-ink shadow-sm' : 'text-faint hover:text-muted',
                )}
              >
                {d === 'comfortable' ? 'Comfortable' : 'Compact'}
              </button>
            ))}
          </div>
        </div>
      </Section>

    </div>
  )
}
