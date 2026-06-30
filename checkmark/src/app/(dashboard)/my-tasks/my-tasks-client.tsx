'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { markTaskDone } from '@/app/actions/tasks'
import { TopBar } from '@/components/layout/top-bar'
import { TaskDetailModal } from '@/components/modals/task-detail-modal'
import { cn } from '@/lib/utils'
import {
  CheckCircle2, Clock, ArrowRight, Check,
  Loader2, Eye, AlertTriangle, Search, X,
  SlidersHorizontal, Calendar,
} from 'lucide-react'

interface Task {
  id: string
  title: string
  description?: string | null
  status: number
  checklist_type: string
  priority?: string | null
  due_date?: string | null
  days_open: number
  assignee_id: string
  manager_id: string
  checklist_id?: string | null
  checked_items?: string[] | null
  task_items?: { id: string; title: string; checked: boolean }[] | null
  rejection_reason?: string | null
  created_at?: string | null
}

const FREQS = ['daily', 'weekly', 'monthly', 'quarterly'] as const
type Freq = typeof FREQS[number]
const FREQ_LABEL: Record<Freq, string> = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Quarterly' }
const COMPLETED_WINDOW_DAYS = 30

interface MyTasksClientProps {
  tasks: Task[]
  managers: { id: string; full_name: string }[]
  userName: string
  userRole: string
  userPosition?: string | null
  currentUserId: string
  isPreview: boolean
}

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function fmtDue(due: string | null | undefined, status: number): { label: string; cls: string } | null {
  if (!due) return null
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const d = new Date(due + 'T00:00:00')
  const diff = Math.round((d.getTime() - today.getTime()) / 86400000)
  const label = diff === 0 ? 'Today' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  if (status === 1) return { label, cls: 'text-faint' }
  if (diff < 0)   return { label, cls: 'text-danger font-semibold' }
  if (diff === 0) return { label, cls: 'text-amber-400 font-semibold' }
  if (diff <= 3)  return { label, cls: 'text-amber-400' }
  return { label, cls: 'text-faint' }
}

function isOverdue(due: string | null | undefined, status: number) {
  if (!due || status === 1) return false
  return new Date(due) < new Date()
}

type TabValue = 'todo' | 'awaiting' | 'done'

const TABS: { value: TabValue; label: string }[] = [
  { value: 'todo',     label: 'To Do' },
  { value: 'awaiting', label: 'Awaiting' },
  { value: 'done',     label: 'Done' },
]

function StatusTabBar({ value, onChange, counts }: {
  value: TabValue
  onChange: (v: TabValue) => void
  counts: Record<TabValue, number>
}) {
  return (
    <div className="flex items-end">
      {TABS.map(tab => {
        const active = value === tab.value
        return (
          <button
            key={tab.value}
            onClick={() => onChange(tab.value)}
            className={cn(
              'flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-all duration-150 whitespace-nowrap',
              active ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink hover:border-line'
            )}
          >
            {tab.label}
            <span className={cn('text-[11px] tabular-nums px-1.5 py-0.5 rounded font-semibold', active ? 'bg-accent/15 text-accent' : 'bg-elevated text-faint')}>
              {counts[tab.value]}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function TaskRow({ task, managerName, isPreview, onDone, onOpen }: {
  task: Task
  managerName: string
  isPreview: boolean
  onDone: (id: string) => void
  onOpen: (task: Task) => void
}) {
  const [pending, startTransition] = useTransition()
  const overdue = isOverdue(task.due_date, task.status)
  const hasSteps = !!(task.checklist_id || (task.task_items && task.task_items.length > 0))
  const stepsDone  = task.task_items?.filter(i => i.checked).length ?? 0
  const stepsTotal = task.task_items?.length ?? 0
  const pct = stepsTotal > 0 ? Math.round((stepsDone / stepsTotal) * 100) : 0
  const due = fmtDue(task.due_date, task.status)

  const handleMarkDone = (e: React.MouseEvent) => {
    e.stopPropagation()
    startTransition(async () => {
      await markTaskDone(task.id)
      onDone(task.id)
    })
  }

  return (
    <div
      onClick={() => onOpen(task)}
      className={cn(
        'relative border-b border-line last:border-b-0 cursor-pointer hover:bg-elevated/40 transition-all duration-150 ease-out group overflow-hidden'
      )}
    >
      {task.priority === 'urgent' && (
        <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-danger z-10" />
      )}
      <div className="flex items-center gap-4 px-4 py-3 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
      {/* Status dot */}
      <div className="flex-shrink-0 pl-1">
        {task.priority === 'urgent' ? (
          <AlertTriangle className="h-3.5 w-3.5 text-danger" />
        ) : (
          <div className="h-2 w-2 rounded-full border border-line bg-transparent" />
        )}
      </div>

      {/* Title + meta */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-ink truncate">{task.title}</p>
        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
          <span className="text-[11px] text-faint capitalize">{task.checklist_type}</span>
          <span className="text-[11px] text-faint">·</span>
          <span className="text-[11px] text-faint">from <span className="text-muted">{managerName}</span></span>
          {overdue && (
            <span className="text-[10px] font-semibold text-danger uppercase tracking-wide">Overdue</span>
          )}
        </div>
      </div>

      {/* Due date */}
      <div className="w-16 flex-shrink-0 text-right">
        {due ? (
          <span className={cn('text-xs tabular-nums', due.cls)}>{due.label}</span>
        ) : task.days_open > 3 ? (
          <span className="text-xs text-danger">{task.days_open}d</span>
        ) : (
          <span className="text-xs text-faint">—</span>
        )}
      </div>

      {/* Progress */}
      <div className="w-24 flex-shrink-0">
        {stepsTotal > 0 ? (
          <div className="flex items-center gap-2">
            <div className="flex-1 h-1 rounded-full bg-elevated overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-[11px] text-faint tabular-nums w-7 text-right">{pct}%</span>
          </div>
        ) : (
          <span className="text-xs text-faint">—</span>
        )}
      </div>

      {/* Action */}
      <div className="flex-shrink-0 w-28">
        {task.status === 3 && !isPreview && (
          hasSteps ? (
            <button
              onClick={e => { e.stopPropagation(); onOpen(task) }}
              className="w-full flex items-center justify-center gap-1.5 h-7 px-3 rounded-md bg-accent/10 text-accent text-xs font-semibold hover:bg-accent/20 transition-colors"
            >
              View Steps <ArrowRight className="h-3 w-3" />
            </button>
          ) : (
            <button
              onClick={handleMarkDone}
              disabled={pending}
              className="w-full flex items-center justify-center gap-1.5 h-7 px-3 rounded-md bg-elevated border border-line text-muted text-xs font-semibold hover:bg-elevated/80 hover:text-ink disabled:opacity-50 transition-colors"
            >
              {pending
                ? <Loader2 className="h-3 w-3 animate-spin" />
                : <><Check className="h-3 w-3" /> Mark Done</>
              }
            </button>
          )
        )}
        {task.status === 3 && isPreview && (
          <span className="text-xs text-faint italic">{hasSteps ? 'View Steps' : 'Mark Done'}</span>
        )}
      </div>
      </div>
    </div>
  )
}

export function MyTasksClient({
  tasks: initialTasks,
  managers,
  userName,
  userRole,
  userPosition,
  currentUserId,
  isPreview,
}: MyTasksClientProps) {
  const router = useRouter()
  const [tasks, setTasks]               = useState(initialTasks)
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [activeTab, setActiveTab]       = useState<TabValue>('todo')
  const [freqFilter, setFreqFilter]     = useState<'all' | Freq>('all')
  const [search, setSearch]             = useState('')
  const [managerFilter, setManagerFilter] = useState<'all' | string>('all')
  const [sortBy, setSortBy]             = useState<'priority' | 'due_date' | 'newest'>('priority')
  const [showFilters, setShowFilters]   = useState(false)

  const getName = (id: string) => managers.find(m => m.id === id)?.full_name ?? 'Manager'

  const handleDone = (id: string) => {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, status: 2 } : t))
    setActiveTab('awaiting')
  }

  const byPriority = (a: Task, b: Task) => {
    const o: Record<string, number> = { urgent: 0, medium: 1, low: 2 }
    return (o[a.priority ?? 'medium'] ?? 1) - (o[b.priority ?? 'medium'] ?? 1)
  }
  const byDueDate = (a: Task, b: Task) => {
    if (!a.due_date && !b.due_date) return 0
    if (!a.due_date) return 1
    if (!b.due_date) return -1
    return new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
  }
  const byNewest = (a: Task, b: Task) => {
    if (!a.created_at && !b.created_at) return 0
    if (!a.created_at) return 1
    if (!b.created_at) return -1
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  }
  const sortFn = sortBy === 'due_date' ? byDueDate : sortBy === 'newest' ? byNewest : byPriority

  const q = search.toLowerCase().trim()
  const matchesSearch = (t: Task) =>
    !q || t.title.toLowerCase().includes(q) || (t.description ?? '').toLowerCase().includes(q)

  const cutoff = Date.now() - COMPLETED_WINDOW_DAYS * 24 * 60 * 60 * 1000

  const todoAll  = tasks.filter(t => t.status === 3).sort(byPriority)
  const awaiting = tasks.filter(t => t.status === 2).filter(matchesSearch)
  const done     = tasks
    .filter(t => t.status === 1 && (!t.created_at || new Date(t.created_at).getTime() > cutoff))
    .filter(matchesSearch)

  const counts: Record<TabValue, number> = { todo: todoAll.length, awaiting: awaiting.length, done: done.length }

  const freqsPresent = FREQS.filter(f => todoAll.some(t => t.checklist_type === f))
  const assigningManagers = managers.filter(m => tasks.some(t => t.manager_id === m.id))
  const hasActiveFilters = managerFilter !== 'all' || freqFilter !== 'all' || search !== ''

  const filtered = todoAll
    .filter(matchesSearch)
    .filter(t => managerFilter === 'all' || t.manager_id === managerFilter)
    .filter(t => freqFilter === 'all' || t.checklist_type === freqFilter)
    .sort(sortFn)

  const todoGroups = (freqFilter === 'all' ? FREQS : [freqFilter])
    .map(f => ({ freq: f, label: FREQ_LABEL[f], tasks: filtered.filter(t => t.checklist_type === f) }))
    .filter(g => g.tasks.length > 0)
  const otherTodo = filtered.filter(t => !FREQS.includes(t.checklist_type as Freq))
  if (otherTodo.length) todoGroups.push({ freq: 'daily', label: 'Other', tasks: otherTodo })

  const firstName = userName.split(' ')[0]
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div>
      {isPreview && (
        <div className="fixed top-0 left-0 right-0 z-[100] lg:left-64 bg-amber-500 text-white px-4 py-2 flex items-center gap-3">
          <Eye className="h-4 w-4 flex-shrink-0" />
          <p className="text-sm font-medium flex-1">Previewing worker view — this is what your workers see</p>
          <button onClick={() => router.push('/settings')} className="text-sm font-bold underline hover:no-underline">Exit</button>
        </div>
      )}

      <TopBar title="My Tasks" hideSearch />

      <div className={cn('px-4 pb-8 lg:px-6 max-w-5xl mx-auto', isPreview && 'pt-10')}>

        {/* Greeting */}
        <div className="pt-5 pb-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-ink tracking-tight">{getGreeting()}, {firstName}</h1>
            <p className="text-xs text-faint mt-0.5">{today}</p>
          </div>
          {(userPosition || userRole) && (
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-elevated border border-line text-muted">
              {userPosition ?? userRole}
            </span>
          )}
        </div>

        {/* Tab bar */}
        <div className="border-b border-line">
          <StatusTabBar value={activeTab} onChange={setActiveTab} counts={counts} />
        </div>

        {/* ── To Do ── */}
        {activeTab === 'todo' && (
          <div className="mt-4 space-y-4">

            {/* Toolbar */}
            <div className="flex items-center gap-2">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-faint pointer-events-none" />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search tasks…"
                  className="w-full h-8 pl-8 pr-8 rounded-md border border-line bg-surface text-sm text-ink placeholder:text-faint outline-none focus:border-accent/50 transition-colors"
                />
                {search && (
                  <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-faint hover:text-ink transition-colors">
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Sort */}
              <div className="flex items-center gap-0.5 rounded-md bg-input border border-line p-0.5">
                {([
                  { value: 'priority', label: 'Priority' },
                  { value: 'due_date', label: 'Due date' },
                  { value: 'newest',   label: 'Newest' },
                ] as const).map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => setSortBy(opt.value)}
                    className={cn(
                      'px-2.5 h-6 rounded text-xs font-medium transition-all whitespace-nowrap',
                      sortBy === opt.value ? 'bg-elevated text-ink shadow-sm' : 'text-faint hover:text-muted'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Filter toggle */}
              <button
                onClick={() => setShowFilters(v => !v)}
                className={cn(
                  'flex items-center gap-1.5 h-8 px-3 rounded-md border text-xs font-medium transition-colors',
                  showFilters || hasActiveFilters
                    ? 'border-accent/40 bg-accent/10 text-accent'
                    : 'border-line bg-surface text-muted hover:text-ink'
                )}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Filters
                {hasActiveFilters && (
                  <span className="h-1.5 w-1.5 rounded-full bg-accent flex-shrink-0" />
                )}
              </button>
            </div>

            {/* Filter panel */}
            {showFilters && (
              <div className="rounded-lg border border-line bg-elevated/50 p-3 space-y-3">
                {/* From */}
                {assigningManagers.length > 0 && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-semibold text-faint w-12 flex-shrink-0">From</span>
                    <div className="flex gap-1.5 flex-wrap">
                      {(['all', ...assigningManagers.map(m => m.id)] as const).map(id => {
                        const label = id === 'all' ? 'Everyone' : (managers.find(m => m.id === id)?.full_name ?? id)
                        const active = managerFilter === id
                        return (
                          <button
                            key={id}
                            onClick={() => setManagerFilter(id)}
                            className={cn(
                              'px-2.5 h-6 rounded-md text-xs font-medium transition-all border',
                              active ? 'bg-elevated text-ink border-line shadow-sm' : 'bg-surface text-muted border-transparent hover:text-ink hover:border-line'
                            )}
                          >
                            {label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Type */}
                {freqsPresent.length > 1 && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-semibold text-faint w-12 flex-shrink-0">Type</span>
                    <div className="flex gap-1.5 flex-wrap">
                      {(['all', ...freqsPresent] as const).map(f => (
                        <button
                          key={f}
                          onClick={() => setFreqFilter(f)}
                          className={cn(
                            'px-2.5 h-6 rounded-md text-xs font-medium transition-all border',
                            freqFilter === f
                              ? 'bg-elevated text-ink border-line shadow-sm'
                              : 'bg-surface text-muted border-transparent hover:text-ink hover:border-line'
                          )}
                        >
                          {f === 'all' ? 'All' : FREQ_LABEL[f as Freq]}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {hasActiveFilters && (
                  <button
                    onClick={() => { setManagerFilter('all'); setFreqFilter('all'); setSearch('') }}
                    className="text-[11px] text-faint hover:text-muted transition-colors"
                  >
                    Clear all filters
                  </button>
                )}
              </div>
            )}

            {/* Empty states */}
            {todoAll.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center rounded-lg border border-line bg-surface">
                <CheckCircle2 className="h-8 w-8 text-emerald-400 mb-3" />
                <p className="text-sm font-semibold text-ink">All clear!</p>
                <p className="text-xs text-faint mt-1">You have no tasks assigned right now.</p>
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center rounded-lg border border-line bg-surface">
                <Search className="h-7 w-7 text-faint mb-3" />
                <p className="text-sm font-semibold text-ink">No tasks match</p>
                <p className="text-xs text-faint mt-1">Try a different search or filter.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {todoGroups.map(group => (
                  <div key={group.freq + group.label}>
                    {/* Group header */}
                    <div className="flex items-center gap-2 mb-1 px-1">
                      <Calendar className="h-3.5 w-3.5 text-accent" />
                      <span className="text-xs font-semibold text-muted uppercase tracking-wider">
                        {group.label} · {group.tasks.length}
                      </span>
                    </div>

                    {/* Column headers */}
                    <div className="rounded-lg border border-line overflow-hidden bg-surface">
                      <div className="flex items-center gap-4 px-4 py-2 bg-elevated border-b border-line">
                        <div className="w-4 flex-shrink-0" />
                        <div className="flex-1">
                          <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Task</span>
                        </div>
                        <div className="w-16 flex-shrink-0 text-right">
                          <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Due</span>
                        </div>
                        <div className="w-24 flex-shrink-0">
                          <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Progress</span>
                        </div>
                        <div className="w-28 flex-shrink-0" />
                      </div>

                      {group.tasks.map(task => (
                        <TaskRow
                          key={task.id}
                          task={task}
                          managerName={getName(task.manager_id)}
                          isPreview={isPreview}
                          onDone={handleDone}
                          onOpen={setSelectedTask}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Awaiting ── */}
        {activeTab === 'awaiting' && (
          <div className="mt-4">
            {awaiting.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center rounded-lg border border-line bg-surface">
                <Clock className="h-8 w-8 text-amber-400 mb-3" />
                <p className="text-sm font-semibold text-ink">Nothing pending</p>
                <p className="text-xs text-faint mt-1">No tasks are waiting for approval.</p>
              </div>
            ) : (
              <div className="rounded-lg border border-line overflow-hidden bg-surface">
                <div className="flex items-center gap-4 px-4 py-2 bg-elevated border-b border-line">
                  <div className="flex-1">
                    <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Task</span>
                  </div>
                  <div className="w-36 flex-shrink-0">
                    <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Waiting for</span>
                  </div>
                </div>
                {awaiting.map(task => (
                  <div
                    key={task.id}
                    onClick={() => setSelectedTask(task)}
                    className="border-b border-line last:border-b-0 cursor-pointer hover:bg-elevated/40 transition-all duration-150 ease-out group overflow-hidden"
                  >
                    <div className="flex items-center gap-4 px-4 py-3 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
                      <div className="flex-shrink-0">
                        <Clock className="h-3.5 w-3.5 text-amber-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">{task.title}</p>
                        <p className="text-[11px] text-faint mt-0.5 capitalize">{task.checklist_type}</p>
                      </div>
                      <div className="w-36 flex-shrink-0">
                        <p className="text-xs text-amber-400 font-medium truncate">{getName(task.manager_id)}</p>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-faint flex-shrink-0" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Done ── */}
        {activeTab === 'done' && (
          <div className="mt-4">
            {done.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center rounded-lg border border-line bg-surface">
                <CheckCircle2 className="h-8 w-8 text-emerald-400 mb-3" />
                <p className="text-sm font-semibold text-ink">No completed tasks yet</p>
                <p className="text-xs text-faint mt-1">Tasks you complete will appear here for 30 days.</p>
              </div>
            ) : (
              <>
                <div className="rounded-lg border border-line overflow-hidden bg-surface">
                  <div className="flex items-center gap-4 px-4 py-2 bg-elevated border-b border-line">
                    <div className="flex-1">
                      <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Task</span>
                    </div>
                    <div className="w-20 flex-shrink-0 text-right">
                      <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Completed</span>
                    </div>
                  </div>
                  {done.map(task => (
                    <div
                      key={task.id}
                      onClick={() => setSelectedTask(task)}
                      className="border-b border-line last:border-b-0 cursor-pointer hover:bg-elevated/40 transition-all duration-150 ease-out opacity-75 hover:opacity-100 group overflow-hidden"
                    >
                      <div className="flex items-center gap-4 px-4 py-3 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-muted truncate line-through">{task.title}</p>
                          <p className="text-[11px] text-faint mt-0.5 capitalize">{task.checklist_type}</p>
                        </div>
                        <div className="w-20 flex-shrink-0 text-right">
                          {task.created_at ? (
                            <span className="text-xs text-faint">
                              {new Date(task.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                            </span>
                          ) : null}
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 text-faint flex-shrink-0" />
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-faint text-center mt-3">Completed tasks stay here for 30 days</p>
              </>
            )}
          </div>
        )}
      </div>

      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          assigneeName={userName}
          managerName={getName(selectedTask.manager_id)}
          currentUserId={currentUserId}
          onClose={() => setSelectedTask(null)}
          onUpdate={() => { setSelectedTask(null); router.refresh() }}
          onSaved={(taskId, checkedItems) =>
            setTasks(prev => prev.map(t => t.id === taskId ? { ...t, checked_items: checkedItems } : t))
          }
          onTaskItemsSaved={(taskId, taskItems) => {
            setTasks(prev => prev.map(t => t.id === taskId ? { ...t, task_items: taskItems } : t))
            setSelectedTask(prev => prev ? { ...prev, task_items: taskItems } : null)
          }}
        />
      )}
    </div>
  )
}
