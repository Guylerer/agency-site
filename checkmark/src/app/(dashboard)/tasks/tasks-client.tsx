'use client'

import { useState, useMemo, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { TopBar } from '@/components/layout/top-bar'
import { OriginButton } from '@/components/ui/origin-button'
import { StatusBadge } from '@/components/ui/badge'
import { AddTaskModal } from '@/components/modals/add-task-modal'
import { TaskDetailModal } from '@/components/modals/task-detail-modal'
import { TaskStatus } from '@/types'
import { ROLE_LEVEL } from '@/lib/roles'
import {
  Plus, SlidersHorizontal, Users as UsersIcon, ChevronDown, X,
  ClipboardList, Check, Paperclip, Search,
} from 'lucide-react'
import { AttachmentZone } from '@/components/calendar/attachment-zone'
import { getInitials, cn } from '@/lib/utils'
import type { TaskItem } from '@/app/actions/tasks'

const ROLE_OPTIONS = [
  { value: 'owner',          label: 'Owner',          level: 5 },
  { value: 'ceo',            label: 'CEO',            level: 4 },
  { value: 'senior_manager', label: 'Senior Manager', level: 3 },
  { value: 'manager',        label: 'Manager',        level: 2 },
  { value: 'worker',         label: 'Worker',         level: 1 },
]

const STATUS_TABS: { label: string; value: TaskStatus; pill: string; text: string; count: string }[] = [
  { label: 'In Progress',       value: 3, pill: 'bg-blue-500/15 border-blue-500/30',   text: 'text-blue-300',   count: 'text-blue-400/70' },
  { label: 'Awaiting Approval', value: 2, pill: 'bg-amber-500/15 border-amber-500/30', text: 'text-amber-300',  count: 'text-amber-400/70' },
  { label: 'Completed',         value: 1, pill: 'bg-emerald-500/15 border-emerald-500/30', text: 'text-emerald-300', count: 'text-emerald-400/70' },
]

function StatusTabBar({
  value, onChange, counts,
}: {
  value: TaskStatus
  onChange: (v: TaskStatus) => void
  counts: Record<number, number>
}) {
  return (
    <div className="flex items-end">
      {STATUS_TABS.map(tab => {
        const active = value === tab.value
        return (
          <button
            key={tab.value}
            onClick={() => onChange(tab.value)}
            className={cn(
              'flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-all duration-150 whitespace-nowrap',
              active
                ? 'border-accent text-ink'
                : 'border-transparent text-muted hover:text-ink hover:border-line'
            )}
          >
            {tab.label}
            <span className={cn(
              'text-[11px] tabular-nums px-1.5 py-0.5 rounded font-semibold',
              active ? 'bg-accent/15 text-accent' : 'bg-elevated text-faint'
            )}>
              {counts[tab.value] ?? 0}
            </span>
          </button>
        )
      })}
    </div>
  )
}

interface Task {
  id: string
  title: string
  status: number
  checklist_type: string
  department: string
  days_open: number
  assignee_id: string
  manager_id: string
  priority?: string | null
  due_date?: string | null
  checklist_id?: string | null
  checked_items?: string[] | null
  task_items?: TaskItem[] | null
  rejection_reason?: string | null
  created_at?: string | null
}

interface TeamMember {
  id: string
  full_name: string
  role: string
  department: string
  position?: string | null
}

interface Position {
  id: string
  name: string
  color: string
  access_level: number
  order_index: number
}

interface TasksClientProps {
  tasks: Task[]
  teamMembers: TeamMember[]
  positions: Position[]
  companyId: string
  currentUserId: string
  currentUserLevel: number
  projectId?: string
  projectName?: string
  openCreate?: boolean
  openAsChecklist?: boolean
}

type SortBy = 'newest' | 'oldest' | 'priority' | 'name'
type GroupBy = 'none' | 'assignee'

const priorityOrder: Record<string, number> = { urgent: 0, medium: 1, low: 2 }

function Segmented<T extends string>({ options, value, onChange }: {
  options: { label: string; value: T }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="flex gap-0.5 rounded-md bg-input border border-line p-0.5">
      {options.map(o => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'flex-1 px-3 py-1.5 rounded text-xs font-medium transition-all whitespace-nowrap',
            value === o.value ? 'bg-elevated text-ink shadow-sm' : 'text-faint hover:text-muted'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

const COL = 'grid grid-cols-[1fr_36px_88px_144px_80px_96px]'

function fmtDue(due: string | null | undefined, status: number): { label: string; cls: string } | null {
  if (!due) return null
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const d = new Date(due + 'T00:00:00')
  const diff = Math.round((d.getTime() - today.getTime()) / 86400000)
  const label = diff === 0
    ? 'Today'
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  if (status === 1) return { label, cls: 'text-faint' }
  if (diff < 0)  return { label, cls: 'text-danger font-semibold' }
  if (diff === 0) return { label, cls: 'text-amber-400 font-semibold' }
  if (diff <= 3)  return { label, cls: 'text-amber-400' }
  return { label, cls: 'text-faint' }
}

function TaskRow({ task, name, onClick }: { task: Task; name: string; onClick: () => void }) {
  const total = task.task_items?.length ?? 0
  const done = task.task_items?.filter(i => i.checked).length ?? 0
  const pct = total > 0 ? Math.round((done / total) * 100) : 0
  return (
    <button
      onClick={onClick}
      className="relative group w-full border-b border-line last:border-b-0 hover:bg-elevated/40 transition-all duration-150 ease-out text-left overflow-hidden"
    >
      {task.priority === 'urgent' && (
        <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-danger z-10" />
      )}
      <div className={cn(COL, 'w-full items-center gap-3 px-4 py-2.5 group-hover:scale-[1.02] transition-transform duration-150 ease-out')}>
      {/* Task name */}
      <div className="flex items-center gap-2 min-w-0 pl-1">
        <span className="text-sm text-ink font-medium truncate">{task.title}</span>
        {task.days_open > 3 && (
          <span className="text-[11px] font-medium text-danger flex-shrink-0">{task.days_open}d</span>
        )}
      </div>
      {/* Assignee */}
      <div className="flex justify-center">
        <span
          title={name}
          className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-elevated text-faint text-[9px] font-bold flex-shrink-0"
        >
          {getInitials(name)}
        </span>
      </div>
      {/* Priority */}
      <div className="flex justify-center">
        {task.priority === 'urgent' ? (
          <span className="text-[11px] font-semibold text-danger bg-danger/10 px-2 py-0.5 rounded">Urgent</span>
        ) : task.priority === 'medium' ? (
          <span className="text-[11px] font-semibold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded">Medium</span>
        ) : (
          <span className="text-[11px] text-faint">—</span>
        )}
      </div>
      {/* Status */}
      <div className="flex justify-center">
        <StatusBadge status={task.status as TaskStatus} />
      </div>
      {/* Due date */}
      <div className="flex justify-center">
        {(() => {
          const d = fmtDue(task.due_date, task.status)
          return d
            ? <span className={cn('text-[11px] tabular-nums', d.cls)}>{d.label}</span>
            : <span className="text-[11px] text-faint">—</span>
        })()}
      </div>
      {/* Progress */}
      <div className="flex items-center gap-1.5">
        {total > 0 ? (
          <>
            <div className="flex-1 h-1 rounded-full bg-elevated overflow-hidden">
              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
            </div>
            <span className="text-[11px] text-faint tabular-nums w-8 text-right">{pct}%</span>
          </>
        ) : (
          <span className="text-[11px] text-faint">—</span>
        )}
      </div>
      </div>
    </button>
  )
}

export function TasksClient({ tasks: initialTasks, teamMembers, positions, companyId, currentUserId, currentUserLevel, projectId, projectName, openCreate, openAsChecklist }: TasksClientProps) {
  const router      = useRouter()
  const searchParams = useSearchParams()

  const [tasks, setTasks]               = useState(initialTasks)
  const [statusFilter, setStatusFilter] = useState<TaskStatus>(3)
  const [personFilter, setPersonFilter] = useState<Set<string>>(new Set())
  const [priorityOnly, setPriorityOnly] = useState(false)
  const [sortBy, setSortBy]             = useState<SortBy>('newest')
  const [groupBy, setGroupBy]           = useState<GroupBy>('none')
  const [showFilters, setShowFilters]   = useState(false)
  const [collapsed, setCollapsed]       = useState<Set<string>>(new Set())
  const [showModal, setShowModal]       = useState(openCreate ?? false)
  const [openChecklist, setOpenChecklist] = useState(openAsChecklist ?? false)
  const [showFiles, setShowFiles]       = useState(false)
  const [search, setSearch]             = useState('')

  // Client-side detection of ?new=1 so the button works even when already on this page
  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setShowModal(true)
      if (searchParams.get('steps') === '1') setOpenChecklist(true)
    }
  }, [searchParams])
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)

  const canCreateTasks = currentUserLevel >= 2

  // Security pool: only members whose rank ≤ current user's rank
  const visibleMembers = useMemo(
    () => teamMembers.filter(m => (ROLE_LEVEL[m.role] ?? 1) <= currentUserLevel),
    [teamMembers, currentUserLevel]
  )
  const visibleIds = useMemo(() => new Set(visibleMembers.map(m => m.id)), [visibleMembers])

  // Available role options for this user (only ranks ≤ their own)
  const availableRoles = useMemo(
    () => ROLE_OPTIONS.filter(r => r.level <= currentUserLevel),
    [currentUserLevel]
  )

  // Role filter — persisted to localStorage; default = all available roles selected
  const [roleFilter, setRoleFilter] = useState<Set<string>>(new Set())
  useEffect(() => {
    const allValues = ROLE_OPTIONS.filter(r => r.level <= currentUserLevel).map(r => r.value)
    const saved = localStorage.getItem('tasks_role_filter')
    if (saved) {
      try {
        const parsed = (JSON.parse(saved) as string[]).filter(v => allValues.includes(v))
        setRoleFilter(new Set(parsed.length ? parsed : allValues))
      } catch { setRoleFilter(new Set(allValues)) }
    } else {
      setRoleFilter(new Set(allValues))
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserLevel])

  useEffect(() => {
    if (roleFilter.size > 0) localStorage.setItem('tasks_role_filter', JSON.stringify([...roleFilter]))
  }, [roleFilter])
  const getName = (id: string) => teamMembers.find(m => m.id === id)?.full_name ?? 'Unknown'

  const tabCounts = useMemo(() => {
    const counts: Record<number, number> = { 3: 0, 2: 0, 1: 0 }
    for (const t of tasks) {
      if (!visibleIds.has(t.assignee_id)) continue
      if (t.status in counts) counts[t.status]++
    }
    return counts
  }, [tasks, visibleIds])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const isRoleFiltered = roleFilter.size > 0 && roleFilter.size < availableRoles.length
    const list = tasks.filter(t => {
      if (!visibleIds.has(t.assignee_id)) return false
      if (t.status !== statusFilter) return false
      if (priorityOnly && t.priority !== 'urgent') return false
      if (personFilter.size > 0 && !personFilter.has(t.assignee_id)) return false
      if (isRoleFiltered) {
        const assigneeRole = teamMembers.find(m => m.id === t.assignee_id)?.role
        if (assigneeRole && !roleFilter.has(assigneeRole)) return false
      }
      if (q && !t.title.toLowerCase().includes(q) && !getName(t.assignee_id).toLowerCase().includes(q)) return false
      return true
    })
    const idx = (id: string) => initialTasks.findIndex(t => t.id === id)
    list.sort((a, b) => {
      if (sortBy === 'priority') return (priorityOrder[a.priority ?? 'medium'] ?? 1) - (priorityOrder[b.priority ?? 'medium'] ?? 1)
      if (sortBy === 'name')     return a.title.localeCompare(b.title)
      if (sortBy === 'oldest')   return idx(b.id) - idx(a.id)
      return idx(a.id) - idx(b.id) // newest (original order is created desc)
    })
    return list
  }, [tasks, visibleIds, statusFilter, priorityOnly, personFilter, sortBy, initialTasks, search, teamMembers])

  const groups = useMemo(() => {
    if (groupBy === 'none') return [{ key: 'all', label: '', tasks: filtered }]
    // by assignee
    const byPerson = new Map<string, Task[]>()
    for (const t of filtered) {
      const arr = byPerson.get(t.assignee_id) ?? []
      arr.push(t); byPerson.set(t.assignee_id, arr)
    }
    return Array.from(byPerson.entries())
      .map(([id, ts]) => ({ key: id, label: getName(id), tasks: ts }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [filtered, groupBy]) // eslint-disable-line react-hooks/exhaustive-deps

  const togglePerson = (id: string) =>
    setPersonFilter(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })

  const toggleCollapse = (key: string) =>
    setCollapsed(prev => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })

  const roleFilterActive = roleFilter.size > 0 && roleFilter.size < availableRoles.length
  const activeFilterCount = (priorityOnly ? 1 : 0) + (personFilter.size > 0 ? 1 : 0) + (groupBy !== 'none' ? 1 : 0) + (roleFilterActive ? 1 : 0)

  const resetFilters = () => {
    setPersonFilter(new Set())
    setPriorityOnly(false)
    setSortBy('newest')
    setGroupBy('none')
    const allValues = availableRoles.map(r => r.value)
    setRoleFilter(new Set(allValues))
    localStorage.setItem('tasks_role_filter', JSON.stringify(allValues))
  }

  return (
    <div>
      <TopBar
        title={projectName ?? 'Tasks'}
        subtitle={`${filtered.length} task${filtered.length !== 1 ? 's' : ''}`}
        backHref={projectName ? '/projects' : undefined}
        hideSearch
      />

      <div className="px-4 py-4 lg:px-6 space-y-3 max-w-5xl mx-auto">
        {/* Tab bar */}
        <div className="border-b border-line">
          <StatusTabBar value={statusFilter} onChange={setStatusFilter} counts={tabCounts} />
        </div>

        {/* Toolbar: search + actions */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-faint pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search tasks…"
              className="w-full h-8 bg-surface border border-line rounded-md pl-8 pr-8 text-sm text-ink placeholder:text-faint outline-none focus:border-accent/50 transition-colors"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-faint hover:text-ink transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {/* Files toggle — only in project context */}
            {projectId && (
              <button
                onClick={() => setShowFiles(v => !v)}
                className={cn(
                  'flex items-center gap-1.5 px-3 h-8 rounded-md text-sm font-medium border transition-all',
                  showFiles
                    ? 'bg-accent/10 text-accent border-accent/30'
                    : 'bg-surface text-muted border-line hover:text-ink hover:bg-elevated/60'
                )}
              >
                <Paperclip className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Files</span>
              </button>
            )}
            {/* Filters toggle */}
            <button
              onClick={() => setShowFilters(v => !v)}
              className={cn(
                'flex items-center gap-1.5 px-3 h-8 rounded-md text-sm font-medium border transition-all',
                showFilters || activeFilterCount > 0
                  ? 'bg-accent/10 text-accent border-accent/30'
                  : 'bg-surface text-muted border-line hover:text-ink hover:bg-elevated/60'
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Filter</span>
              {activeFilterCount > 0 && (
                <span className="flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-accent text-white text-[10px] font-bold">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Project files panel */}
        {projectId && showFiles && (
          <div className="rounded-md bg-surface border border-line p-4 animate-slide-up">
            <div className="flex items-center gap-2 mb-3">
              <Paperclip className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-semibold text-ink">Project Files</h3>
            </div>
            <AttachmentZone projectId={projectId} companyId={companyId} />
          </div>
        )}

        {/* Filter panel */}
        {showFilters && (
          <div className="rounded-md bg-surface border border-line p-4 space-y-4 animate-slide-up">
            {/* Role filter — which ranks to show */}
            {availableRoles.length > 1 && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-faint">Show tasks for</p>
                  {roleFilterActive && (
                    <button
                      onClick={() => {
                        const all = availableRoles.map(r => r.value)
                        setRoleFilter(new Set(all))
                        localStorage.setItem('tasks_role_filter', JSON.stringify(all))
                      }}
                      className="text-xs text-accent hover:text-accent-hover"
                    >
                      Show all
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {availableRoles.map(r => {
                    const on = roleFilter.has(r.value)
                    return (
                      <button
                        key={r.value}
                        onClick={() => {
                          setRoleFilter(prev => {
                            const next = new Set(prev)
                            if (next.has(r.value) && next.size > 1) next.delete(r.value)
                            else next.add(r.value)
                            localStorage.setItem('tasks_role_filter', JSON.stringify([...next]))
                            return next
                          })
                        }}
                        className={cn(
                          'flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-all',
                          on ? 'bg-accent/15 border-accent/40 text-ink' : 'bg-input border-line text-muted hover:text-ink'
                        )}
                      >
                        {on && <Check className="h-3 w-3 text-accent" />}
                        {r.label}
                      </button>
                    )
                  })}
                </div>
                <p className="text-[11px] text-faint mt-1.5">This selection is saved as your default view</p>
              </div>
            )}
            {/* Who */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-faint flex items-center gap-1.5">
                  <UsersIcon className="h-3.5 w-3.5" /> Who
                </p>
                {personFilter.size > 0 && (
                  <button onClick={() => setPersonFilter(new Set())} className="text-xs text-accent hover:text-accent-hover">Clear</button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {visibleMembers.map(m => {
                  const on = personFilter.has(m.id)
                  return (
                    <button
                      key={m.id}
                      onClick={() => togglePerson(m.id)}
                      className={cn(
                        'flex items-center gap-2 pl-1 pr-3 py-1 rounded-full border text-sm transition-all',
                        on ? 'bg-accent/15 border-accent/40 text-ink' : 'bg-input border-line text-muted hover:text-ink'
                      )}
                    >
                      <span className={cn(
                        'flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold',
                        on ? 'bg-accent text-white' : 'bg-elevated text-muted'
                      )}>
                        {on ? <Check className="h-3.5 w-3.5" /> : getInitials(m.full_name)}
                      </span>
                      {m.full_name.split(' ')[0]}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              {/* Priority */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-faint mb-2">Priority</p>
                <Segmented
                  value={priorityOnly ? 'urgent' : 'all'}
                  onChange={v => setPriorityOnly(v === 'urgent')}
                  options={[{ label: 'All', value: 'all' }, { label: 'Urgent', value: 'urgent' }]}
                />
              </div>
              {/* Sort */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-faint mb-2">Sort by</p>
                <Segmented
                  value={sortBy}
                  onChange={setSortBy}
                  options={[
                    { label: 'Newest', value: 'newest' },
                    { label: 'Priority', value: 'priority' },
                    { label: 'Name', value: 'name' },
                  ]}
                />
              </div>
              {/* Group */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-faint mb-2">Group by</p>
                <Segmented
                  value={groupBy}
                  onChange={setGroupBy}
                  options={[
                    { label: 'None',   value: 'none' },
                    { label: 'Person', value: 'assignee' },
                  ]}
                />
              </div>
            </div>

            {activeFilterCount > 0 && (
              <button onClick={resetFilters} className="flex items-center gap-1.5 text-xs font-medium text-faint hover:text-ink">
                <X className="h-3.5 w-3.5" /> Reset all filters
              </button>
            )}
          </div>
        )}

        {/* Task table */}
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-surface border border-line mb-3">
              <ClipboardList className="h-5 w-5 text-faint" />
            </div>
            <p className="text-sm font-medium text-ink">
              {tasks.length === 0 ? 'No tasks yet' : 'No tasks match your filters'}
            </p>
            {canCreateTasks && tasks.length === 0 && (
              <button onClick={() => setShowModal(true)} className="mt-3 text-sm text-accent font-medium hover:text-accent-hover">
                + Create your first task
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {groups.map(group => (
              <div key={group.key}>
                {group.label && (
                  <button
                    onClick={() => toggleCollapse(group.key)}
                    className="flex items-center gap-2 w-full text-left px-1 py-2"
                  >
                    {groupBy === 'assignee' && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-elevated text-muted text-[9px] font-bold">
                        {getInitials(group.label)}
                      </span>
                    )}
                    <span className="text-xs font-semibold text-muted uppercase tracking-wider">{group.label}</span>
                    <span className="text-xs text-faint tabular-nums">{group.tasks.length}</span>
                    <ChevronDown className={cn('h-3.5 w-3.5 text-faint transition-transform ml-auto', collapsed.has(group.key) && '-rotate-90')} />
                  </button>
                )}
                {!collapsed.has(group.key) && (
                  <div className="rounded-lg border border-line overflow-hidden bg-surface">
                    {/* Column headers */}
                    <div className={cn(COL, 'items-center gap-3 px-4 py-2 bg-elevated border-b border-line')}>
                      <span className="text-[11px] font-semibold text-faint uppercase tracking-wider pl-1">Task name</span>
                      <span className="text-[11px] font-semibold text-faint uppercase tracking-wider text-center">Who</span>
                      <span className="text-[11px] font-semibold text-faint uppercase tracking-wider text-center">Priority</span>
                      <span className="text-[11px] font-semibold text-faint uppercase tracking-wider text-center">Status</span>
                      <span className="text-[11px] font-semibold text-faint uppercase tracking-wider text-center">Due</span>
                      <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Progress</span>
                    </div>
                    {group.tasks.map(task => (
                      <TaskRow key={task.id} task={task} name={getName(task.assignee_id)} onClick={() => setSelectedTask(task)} />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Mobile FAB */}
      {canCreateTasks && (
        <button
          onClick={() => setShowModal(true)}
          className="lg:hidden fixed bottom-24 right-4 z-20 flex items-center justify-center h-14 w-14 rounded-full bg-accent text-white shadow-xl shadow-accent/30 hover:bg-accent-hover active:scale-95 transition-all"
        >
          <Plus className="h-6 w-6" />
        </button>
      )}

      {showModal && (
        <AddTaskModal
          companyId={companyId}
          currentUserId={currentUserId}
          teamMembers={teamMembers}
          positions={positions}
          projectId={projectId}
          initialIsChecklist={openChecklist}
          onClose={() => { setShowModal(false); setOpenChecklist(false); window.history.replaceState({}, '', window.location.pathname) }}
          onSuccess={() => router.refresh()}
        />
      )}

      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          assigneeName={getName(selectedTask.assignee_id)}
          managerName={getName(selectedTask.manager_id)}
          currentUserId={currentUserId}
          onClose={() => setSelectedTask(null)}
          onUpdate={() => router.refresh()}
          onTaskItemsSaved={(taskId, taskItems) => {
            setTasks(prev => prev.map(t => t.id === taskId ? { ...t, task_items: taskItems } : t))
            setSelectedTask(prev => prev ? { ...prev, task_items: taskItems } : null)
          }}
        />
      )}
    </div>
  )
}
