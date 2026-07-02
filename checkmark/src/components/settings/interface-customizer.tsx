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
  GripVertical, ChevronDown, Gauge, ArrowLeft,
  Brain, BellRing, BarChart3, ListTodo, Folder, ClipboardList,
  LayoutDashboard, CalendarDays, FileText, CheckSquare, ClipboardCheck,
  Clock, Activity, Receipt, Target, ArrowLeftRight, Users, DollarSign,
  Eye, MessageSquare, History, AlertTriangle, CheckCircle2,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { useUIPreferences } from '@/context/ui-preferences-context'
import {
  type HomeSlotId,
  SLOT_TYPE_MAP,
  SLOT_LABEL_MAP,
  getWidgetsForSlotType,
  getWidgetDef,
} from '@/lib/widget-registry'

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

// ─── Widget icon map ──────────────────────────────────────────────────────────

const WIDGET_ICONS: Record<string, React.ElementType> = {
  'ai-agent':        Brain,
  'my-tasks':        ListTodo,
  'need-approval':   BellRing,
  'assigned-by-you': ClipboardList,
  'projects':        Folder,
  'team-activity':   Activity,
  'overdue-tasks':   AlertTriangle,
  'stat-open-tasks': ListTodo,
  'stat-done-week':  CheckCircle2,
  'stat-assigned':   ClipboardList,
  'stat-overdue':    AlertTriangle,
  'stat-projects':   Folder,
  'stat-team':       Users,
}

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
      <button
        {...attributes}
        {...listeners}
        tabIndex={-1}
        className="flex-shrink-0 cursor-grab active:cursor-grabbing text-faint hover:text-muted transition-colors touch-none p-0.5 rounded"
      >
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

// ─── Sortable nav group row (with expandable + reorderable sub-pages) ─────────

function SortableNavGroupRow({
  id, hidden, expanded, subHidden, subOrder,
  onToggle, onExpand, onToggleSub, onReorderSub,
}: {
  id: string
  hidden: boolean
  expanded: boolean
  subHidden: (href: string) => boolean
  subOrder: string[]
  onToggle: () => void
  onExpand: () => void
  onToggleSub: (href: string) => void
  onReorderSub: (newOrder: string[]) => void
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
        <button
          {...attributes}
          {...listeners}
          tabIndex={-1}
          className="flex-shrink-0 cursor-grab active:cursor-grabbing text-faint hover:text-muted transition-colors touch-none p-0.5 rounded"
        >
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
                        key={href}
                        id={href}
                        label={item.label}
                        icon={item.icon}
                        isHidden={subHidden(href)}
                        onToggle={() => onToggleSub(href)}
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

// ─── Main component ───────────────────────────────────────────────────────────

export function InterfaceCustomizer() {
  const { prefs, updatePrefs } = useUIPreferences()
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({})
  const [pickingSlot, setPickingSlot] = useState<HomeSlotId | null>(null)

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

  // Slot card (minimap) — proportional height mirrors the real home page slot
  const SlotCard = ({ slotId, className }: { slotId: HomeSlotId; className?: string }) => {
    const currentWidgetId = prefs.homeSlots[slotId]
    const widget = getWidgetDef(currentWidgetId)
    const WIcon = WIDGET_ICONS[currentWidgetId] ?? Brain
    const isStat = slotId.startsWith('stat-')
    return (
      <motion.button
        onClick={() => setPickingSlot(slotId)}
        whileTap={{ scale: 0.96 }}
        transition={{ duration: 0.1 }}
        className={cn(
          'w-full text-left rounded-lg border border-line bg-elevated/30 hover:bg-elevated hover:border-accent/30 transition-colors duration-150 group overflow-hidden flex flex-col',
          className,
        )}
      >
        {/* Mini header — icon + label */}
        <div className={cn(
          'flex items-center gap-1.5 px-2 py-1.5 flex-shrink-0',
          !isStat && 'border-b border-line/50',
        )}>
          <WIcon className="h-2.5 w-2.5 text-faint group-hover:text-accent/70 flex-shrink-0 transition-colors" />
          <span className="text-[10px] font-medium text-muted group-hover:text-ink truncate transition-colors leading-none">
            {widget?.label ?? currentWidgetId}
          </span>
        </div>
        {/* Mini content lines — gives a sense of real content */}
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
      <Section
        title="Home Page"
        description={pickingSlot ? undefined : 'Tap any slot to choose what it shows.'}
      >
        <AnimatePresence mode="wait" initial={false}>
        {pickingSlot !== null ? (
          // ── Widget picker ──
          <motion.div
            key="picker"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 14 }}
            transition={{ duration: 0.18, ease: [0.25, 0.1, 0.25, 1] }}
          >
            <button
              onClick={() => setPickingSlot(null)}
              className="flex items-center gap-1.5 text-xs text-faint hover:text-muted mb-4 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to layout
            </button>

            <p className="text-[11px] font-semibold text-muted uppercase tracking-wider mb-2">
              {SLOT_LABEL_MAP[pickingSlot]}
            </p>

            <div className="space-y-1">
              {getWidgetsForSlotType(SLOT_TYPE_MAP[pickingSlot]).map(widget => {
                const WIcon = WIDGET_ICONS[widget.id] ?? Brain
                const isCurrent = prefs.homeSlots[pickingSlot] === widget.id
                return (
                  <motion.button
                    key={widget.id}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      updatePrefs({ homeSlots: { ...prefs.homeSlots, [pickingSlot]: widget.id } })
                      setPickingSlot(null)
                    }}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all duration-150 text-left',
                      isCurrent
                        ? 'border-accent/40 bg-accent/8'
                        : 'border-transparent hover:bg-elevated/60',
                    )}
                  >
                    <div className={cn(
                      'flex h-7 w-7 items-center justify-center rounded-lg flex-shrink-0 transition-colors',
                      isCurrent ? 'bg-accent/15' : 'bg-elevated',
                    )}>
                      <WIcon className={cn('h-3.5 w-3.5 transition-colors', isCurrent ? 'text-accent' : 'text-faint')} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={cn('text-[13px] font-medium leading-none transition-colors', isCurrent ? 'text-ink' : 'text-muted')}>
                        {widget.label}
                      </p>
                      <p className="text-[11px] text-faint mt-0.5 leading-snug">{widget.description}</p>
                    </div>
                    {isCurrent && (
                      <div className="h-2 w-2 rounded-full bg-accent flex-shrink-0" />
                    )}
                  </motion.button>
                )
              })}
            </div>
          </motion.div>
        ) : (
          // ── Slot minimap — proportions mirror the real home page layout ──
          <motion.div
            key="minimap"
            initial={{ opacity: 0, x: -14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.18, ease: [0.25, 0.1, 0.25, 1] }}
            className="space-y-1.5"
          >

            {/* Row 1: AI Agent (2/3) + Need Approval (1/3) — medium height */}
            <div className="grid grid-cols-3 gap-1.5">
              <div className="col-span-2">
                <SlotCard slotId="slot-a" className="h-14" />
              </div>
              <SlotCard slotId="slot-b" className="h-14" />
            </div>

            {/* Stats row: 3 compact tiles */}
            <div className="grid grid-cols-3 gap-1.5">
              <SlotCard slotId="stat-1" className="h-8" />
              <SlotCard slotId="stat-2" className="h-8" />
              <SlotCard slotId="stat-3" className="h-8" />
            </div>

            {/* Row 3: My Tasks (2/3, tall) + ABY / Projects stacked (1/3) */}
            <div className="grid grid-cols-3 gap-1.5">
              <div className="col-span-2">
                <SlotCard slotId="slot-d" className="h-24" />
              </div>
              <div className="h-24 flex flex-col gap-1.5">
                <SlotCard slotId="slot-e" className="h-10 flex-shrink-0" />
                <SlotCard slotId="slot-f" className="flex-1" />
              </div>
            </div>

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
