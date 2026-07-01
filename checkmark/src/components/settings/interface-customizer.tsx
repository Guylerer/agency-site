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
  GripVertical, ChevronDown, Gauge,
  Brain, BellRing, BarChart3, ListTodo, Folder, ClipboardList,
  LayoutDashboard, CalendarDays, FileText, CheckSquare, ClipboardCheck,
  Clock, Activity, Receipt, Target, ArrowLeftRight, Users, DollarSign,
  Eye, MessageSquare, History,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { useUIPreferences } from '@/context/ui-preferences-context'
import type { HomeLayoutWidget } from '@/lib/ui-preferences'

// ─── Nav metadata (mirrors sidebar.tsx NAV_GROUPS) ───────────────────────────

const NAV_META: Record<string, {
  label: string
  sub: string
  icon: React.ElementType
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

// ─── Widget metadata ──────────────────────────────────────────────────────────

const WIDGET_META: { id: string; label: string; sub: string; icon: React.ElementType }[] = [
  { id: 'ai-agent',        label: 'AI Agent',        sub: 'Smart assistant + quick actions',       icon: Brain },
  { id: 'need-approval',   label: 'Need Approval',   sub: 'Tasks waiting for your review',         icon: BellRing },
  { id: 'stats',           label: 'Stats',           sub: 'Open, done, and assigned counts',       icon: BarChart3 },
  { id: 'my-tasks',        label: 'My Tasks',        sub: 'Tasks currently assigned to you',       icon: ListTodo },
  { id: 'assigned-by-you', label: 'Assigned by You', sub: 'Status breakdown of tasks you own',    icon: ClipboardList },
  { id: 'projects',        label: 'Projects',        sub: 'Active projects overview',              icon: Folder },
]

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

// ─── Sortable nav group row (with expandable sub-pages) ───────────────────────

function SortableNavGroupRow({
  id, hidden, expanded, subHidden,
  onToggle, onExpand, onToggleSub,
}: {
  id: string
  hidden: boolean
  expanded: boolean
  subHidden: (href: string) => boolean
  onToggle: () => void
  onExpand: () => void
  onToggleSub: (href: string) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  const meta = NAV_META[id]
  if (!meta) return null
  const Icon = meta.icon
  const visibleCount = meta.items.filter(i => !subHidden(i.href)).length

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'rounded-xl border transition-all duration-150',
        isDragging ? 'border-accent/30 bg-accent/5 shadow-xl z-50 opacity-95' : 'border-transparent',
      )}
    >
      {/* Group row */}
      <div className={cn(
        'flex items-center gap-2 px-2.5 py-2.5 rounded-xl transition-colors duration-150 cursor-default',
        !isDragging && 'hover:bg-elevated/50',
      )}>
        {/* Drag handle */}
        <button
          {...attributes}
          {...listeners}
          tabIndex={-1}
          className="flex-shrink-0 cursor-grab active:cursor-grabbing text-faint hover:text-muted transition-colors touch-none p-0.5 rounded"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>

        {/* Icon */}
        <div className={cn(
          'flex h-7 w-7 items-center justify-center rounded-lg flex-shrink-0 transition-colors',
          !hidden ? 'bg-accent/12' : 'bg-elevated',
        )}>
          <Icon className={cn('h-3.5 w-3.5 transition-colors', !hidden ? 'text-accent' : 'text-faint')} />
        </div>

        {/* Label + sub-count badge */}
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

        {/* Expand button */}
        <button
          onClick={onExpand}
          title={expanded ? 'Collapse pages' : 'Manage pages'}
          className="flex-shrink-0 flex items-center gap-1 px-1.5 py-1 rounded-md text-faint hover:text-muted hover:bg-elevated transition-colors text-[10px] font-medium"
        >
          <span className="hidden sm:inline">Pages</span>
          <ChevronDown className={cn('h-3 w-3 transition-transform duration-200', expanded && 'rotate-180')} />
        </button>

        <Toggle on={!hidden} onToggle={onToggle} />
      </div>

      {/* Sub-page list — animated expand */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="ml-9 mr-2 pb-2 space-y-0.5">
              {meta.items.map(item => {
                const ItemIcon = item.icon
                const isHidden = subHidden(item.href)
                return (
                  <div
                    key={item.href}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-elevated/40 transition-colors duration-100"
                  >
                    <div className={cn(
                      'flex h-5 w-5 items-center justify-center rounded-md flex-shrink-0 transition-colors',
                      !isHidden ? 'bg-accent/10' : 'bg-elevated',
                    )}>
                      <ItemIcon className={cn('h-3 w-3', !isHidden ? 'text-accent' : 'text-faint')} />
                    </div>
                    <span className={cn('flex-1 text-xs font-medium transition-colors', !isHidden ? 'text-ink' : 'text-muted')}>
                      {item.label}
                    </span>
                    <Toggle on={!isHidden} onToggle={() => onToggleSub(item.href)} />
                  </div>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ─── Sortable widget row ──────────────────────────────────────────────────────

function SortableWidgetRow({
  widget, onToggle, onResize,
}: {
  widget: HomeLayoutWidget
  onToggle: () => void
  onResize: (size: HomeLayoutWidget['size']) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: widget.id })
  const meta = WIDGET_META.find(w => w.id === widget.id)
  if (!meta) return null
  const Icon = meta.icon

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'flex items-center gap-2 px-2.5 py-2.5 rounded-xl border transition-all duration-150',
        isDragging
          ? 'border-accent/30 bg-accent/5 shadow-xl z-50 opacity-95'
          : 'border-transparent hover:bg-elevated/50',
      )}
    >
      {/* Drag handle */}
      <button
        {...attributes}
        {...listeners}
        tabIndex={-1}
        className="flex-shrink-0 cursor-grab active:cursor-grabbing text-faint hover:text-muted transition-colors touch-none p-0.5 rounded"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>

      {/* Icon */}
      <div className={cn(
        'flex h-7 w-7 items-center justify-center rounded-lg flex-shrink-0 transition-colors',
        widget.visible ? 'bg-accent/12' : 'bg-elevated',
      )}>
        <Icon className={cn('h-3.5 w-3.5 transition-colors', widget.visible ? 'text-accent' : 'text-faint')} />
      </div>

      {/* Label */}
      <div className="flex-1 min-w-0">
        <p className={cn('text-[13px] font-medium leading-none transition-colors', widget.visible ? 'text-ink' : 'text-muted')}>
          {meta.label}
        </p>
        <p className="text-[11px] text-faint mt-0.5">{meta.sub}</p>
      </div>

      {/* Size picker */}
      <div className={cn(
        'flex gap-0.5 rounded-md bg-elevated p-0.5 flex-shrink-0 transition-opacity duration-150',
        !widget.visible && 'opacity-30 pointer-events-none',
      )}>
        {([
          { key: 'third',      label: '⅓' },
          { key: 'two-thirds', label: '⅔' },
          { key: 'full',       label: '■' },
        ] as { key: HomeLayoutWidget['size']; label: string }[]).map(s => (
          <button
            key={s.key}
            onClick={() => onResize(s.key)}
            title={s.key === 'third' ? '1/3 width' : s.key === 'two-thirds' ? '2/3 width' : 'Full width'}
            className={cn(
              'px-2 py-1 rounded text-[11px] font-bold transition-all duration-150 leading-none',
              widget.size === s.key
                ? 'bg-canvas text-ink shadow-sm'
                : 'text-faint hover:text-muted',
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      <Toggle on={widget.visible} onToggle={onToggle} />
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export function InterfaceCustomizer() {
  const { prefs, updatePrefs } = useUIPreferences()
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({})

  // Build ordered lists
  const orderedNavIds = [
    ...prefs.navGroupOrder.filter(id => ALL_NAV_IDS.includes(id)),
    ...ALL_NAV_IDS.filter(id => !prefs.navGroupOrder.includes(id)),
  ]
  const orderedWidgets = prefs.homeLayout

  // Sensors for dnd-kit
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  // Nav group drag
  const handleNavDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIdx = orderedNavIds.indexOf(active.id as string)
    const newIdx = orderedNavIds.indexOf(over.id as string)
    updatePrefs({ navGroupOrder: arrayMove(orderedNavIds, oldIdx, newIdx) })
  }, [orderedNavIds, updatePrefs])

  // Widget drag
  const handleWidgetDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const ids = orderedWidgets.map(w => w.id)
    const oldIdx = ids.indexOf(active.id as string)
    const newIdx = ids.indexOf(over.id as string)
    updatePrefs({ homeLayout: arrayMove(orderedWidgets, oldIdx, newIdx) })
  }, [orderedWidgets, updatePrefs])

  // Toggle nav group on/off
  const toggleNav = useCallback((id: string) => {
    const cur = prefs.hiddenNavGroups
    updatePrefs({ hiddenNavGroups: cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id] })
  }, [prefs.hiddenNavGroups, updatePrefs])

  // Toggle a specific sub-page
  const toggleNavItem = useCallback((href: string) => {
    const cur = prefs.hiddenNavItems
    updatePrefs({ hiddenNavItems: cur.includes(href) ? cur.filter(x => x !== href) : [...cur, href] })
  }, [prefs.hiddenNavItems, updatePrefs])

  // Toggle widget visibility
  const toggleWidget = useCallback((id: string) => {
    updatePrefs({
      homeLayout: prefs.homeLayout.map(w => w.id === id ? { ...w, visible: !w.visible } : w),
    })
  }, [prefs.homeLayout, updatePrefs])

  // Change widget size
  const resizeWidget = useCallback((id: string, size: HomeLayoutWidget['size']) => {
    updatePrefs({
      homeLayout: prefs.homeLayout.map(w => w.id === id ? { ...w, size } : w),
    })
  }, [prefs.homeLayout, updatePrefs])

  // Toggle expand/collapse for nav group sub-pages
  const toggleExpand = useCallback((id: string) => {
    setExpandedGroups(prev => ({ ...prev, [id]: !prev[id] }))
  }, [])

  return (
    <div className="space-y-7">

      {/* ── NAVIGATION ── */}
      <Section
        title="Navigation"
        description="Show or hide sections. Tap Pages to manage individual sub-pages."
      >
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleNavDragEnd}>
          <SortableContext items={orderedNavIds} strategy={verticalListSortingStrategy}>
            <div className="space-y-0.5">
              {orderedNavIds.map(id => (
                <SortableNavGroupRow
                  key={id}
                  id={id}
                  hidden={prefs.hiddenNavGroups.includes(id)}
                  expanded={!!expandedGroups[id]}
                  subHidden={href => prefs.hiddenNavItems.includes(href)}
                  onToggle={() => toggleNav(id)}
                  onExpand={() => toggleExpand(id)}
                  onToggleSub={toggleNavItem}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </Section>

      <div className="h-px bg-line" />

      {/* ── HOME PAGE ── */}
      <Section
        title="Home Page"
        description="Drag to reorder. Use ½ for side-by-side or Full for the whole row."
      >
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleWidgetDragEnd}>
          <SortableContext items={orderedWidgets.map(w => w.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-0.5">
              {orderedWidgets.map(widget => (
                <SortableWidgetRow
                  key={widget.id}
                  widget={widget}
                  onToggle={() => toggleWidget(widget.id)}
                  onResize={(size: HomeLayoutWidget['size']) => resizeWidget(widget.id, size)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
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
              <button
                key={d}
                onClick={() => updatePrefs({ density: d })}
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
