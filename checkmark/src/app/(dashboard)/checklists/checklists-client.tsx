'use client'

import { useState, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { TopBar } from '@/components/layout/top-bar'
import { StatusBadge } from '@/components/ui/badge'
import { TaskStatus } from '@/types'
import { Plus, ListChecks, ChevronRight, LayoutList, Clock, ChevronDown, BookMarked } from 'lucide-react'
import { CreateChecklistModal } from '@/components/modals/create-checklist-modal'
import { ChecklistDetailModal } from '@/components/modals/checklist-detail-modal'
import { EditChecklistModal } from '@/components/modals/edit-checklist-modal'
import { TaskDetailModal } from '@/components/modals/task-detail-modal'
import { cn } from '@/lib/utils'
import { getInitials } from '@/lib/utils'

interface ChecklistItem {
  id: string
  title: string
  order_index: number
}

interface Checklist {
  id: string
  name: string
  description: string | null
  type: string
  department: string
  created_at: string
  published: boolean | null
  priority?: string | null
  assigned_role?: string | null
  assignee_id?: string | null
  due_date?: string | null
  repeatable?: boolean | null
  company_id?: string
  items: ChecklistItem[]
}

interface Task {
  id: string
  title: string
  description?: string | null
  status: number
  checklist_type: string
  department: string
  days_open: number
  assignee_id: string
  manager_id: string
  priority?: string | null
  due_date?: string | null
  task_items?: { id: string; title: string; checked: boolean }[] | null
  created_at?: string | null
}

interface TeamMember {
  id: string
  full_name: string
  role: string
  position?: string | null
  department: string
}

interface Position {
  id: string
  name: string
  color: string
  access_level: string
  order_index: number
}

interface ChecklistsClientProps {
  checklists: Checklist[]
  tasks: Task[]
  teamMembers: TeamMember[]
  positions: Position[]
  companyId: string
  currentUserId: string
  openCreate?: boolean
}

const tabs = [
  { label: 'Daily',     value: 'daily',     active: 'bg-blue-600 text-white',    ring: 'ring-blue-600' },
  { label: 'Weekly',    value: 'weekly',    active: 'bg-accent text-white',  ring: 'ring-accent' },
  { label: 'Monthly',   value: 'monthly',   active: 'bg-purple-600 text-white',  ring: 'ring-purple-600' },
  { label: 'Quarterly', value: 'quarterly', active: 'bg-rose-600 text-white',    ring: 'ring-rose-600' },
]

const statusFilters: { label: string; value: 'all' | TaskStatus }[] = [
  { label: 'All',               value: 'all' },
  { label: 'In Progress',       value: 3 },
  { label: 'Awaiting Approval', value: 2 },
  { label: 'Completed',         value: 1 },
]

const priorities = ['low', 'medium', 'urgent'] as const

const priorityStyles: Record<string, { pill: string; label: string }> = {
  low:    { pill: 'bg-elevated text-muted', label: 'Low' },
  medium: { pill: 'bg-amber-500/15 text-amber-300', label: 'Medium' },
  urgent: { pill: 'bg-danger/15 text-red-300',     label: 'Urgent' },
}

export function ChecklistsClient({ checklists, tasks, teamMembers, positions, companyId, currentUserId, openCreate }: ChecklistsClientProps) {
  const router = useRouter()
  const [activeTab, setActiveTab]         = useState('daily')
  const [statusFilter, setStatusFilter]   = useState<'all' | TaskStatus>('all')
  const [priorityFilter, setPriorityFilter] = useState<string>('all')
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all')
  const [deptFilter, setDeptFilter]       = useState<string>('all')
  const [showCreate, setShowCreate]       = useState(openCreate ?? false)

  useEffect(() => { if (openCreate) setShowCreate(true) }, [openCreate])
  const [showDrafts, setShowDrafts]       = useState(false)
  const [selectedChecklist, setSelectedChecklist] = useState<Checklist | null>(null)
  const [editingChecklist, setEditingChecklist]   = useState<Checklist | null>(null)
  const [selectedDraft, setSelectedDraft] = useState<Checklist | null>(null)
  const [selectedTask, setSelectedTask]   = useState<Task | null>(null)

  const getName = (id: string) => teamMembers.find(m => m.id === id)?.full_name ?? 'Unknown'

  const filteredChecklists = checklists.filter(c => c.type === activeTab && c.published !== false)
  const draftChecklists    = checklists.filter(c => c.type === activeTab && c.published === false)
  const tabTasks = tasks.filter(t => t.checklist_type === activeTab)

  const priorityOrder: Record<string, number> = { urgent: 0, medium: 1, low: 2 }

  const filteredTasks = useMemo(() => tabTasks
    .filter(t => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false
      if (priorityFilter !== 'all' && (t.priority ?? 'medium') !== priorityFilter) return false
      if (assigneeFilter !== 'all' && t.assignee_id !== assigneeFilter) return false
      if (deptFilter !== 'all' && t.department !== deptFilter) return false
      return true
    })
    .sort((a, b) => {
      const pa = priorityOrder[a.priority ?? 'medium'] ?? 1
      const pb = priorityOrder[b.priority ?? 'medium'] ?? 1
      return pa - pb
    })
  , [tabTasks, statusFilter, priorityFilter, assigneeFilter, deptFilter])

  const departments = useMemo(() =>
    [...new Set(tabTasks.map(t => t.department).filter(Boolean))].sort()
  , [tabTasks])

  const assigneesInTab = useMemo(() =>
    [...new Set(tabTasks.map(t => t.assignee_id))].map(id => ({
      id,
      name: getName(id),
    }))
  , [tabTasks, teamMembers])

  const resetFilters = () => {
    setStatusFilter('all')
    setPriorityFilter('all')
    setAssigneeFilter('all')
    setDeptFilter('all')
  }

  const handleTabChange = (val: string) => {
    setActiveTab(val)
    resetFilters()
  }

  const handleSuccess = () => router.refresh()

  const hasActiveFilters = statusFilter !== 'all' || priorityFilter !== 'all' || assigneeFilter !== 'all' || deptFilter !== 'all'

  return (
    <div>
      <TopBar
        title="Checklists"
        action={
          <button
            onClick={() => setShowCreate(true)}
            className="hidden lg:flex items-center gap-2 bg-accent text-white text-sm font-medium px-4 py-2 rounded-xl hover:bg-accent-hover transition-colors"
          >
            <Plus className="h-4 w-4" /> New Checklist
          </button>
        }
      />

      <div className="px-4 py-6 lg:px-6 space-y-5 max-w-4xl mx-auto">

        {/* ── FREQUENCY TABS ── */}
        <div className="grid grid-cols-4 gap-2">
          {tabs.map(tab => {
            const clCount = checklists.filter(c => c.type === tab.value).length
            const tCount  = tasks.filter(t => t.checklist_type === tab.value).length
            const isActive = activeTab === tab.value
            return (
              <button
                key={tab.value}
                onClick={() => handleTabChange(tab.value)}
                className={cn(
                  'flex flex-col items-center gap-1 py-3 px-2 rounded-2xl text-xs font-medium transition-all ring-1',
                  isActive ? `${tab.active} ring-transparent shadow-md` : 'bg-surface text-muted ring-line hover:bg-elevated'
                )}
              >
                <span className="font-bold text-base leading-none">{tCount}</span>
                <span>{tab.label}</span>
                {clCount > 0 && (
                  <span className={cn('text-[10px]', isActive ? 'opacity-70' : 'text-faint')}>
                    {clCount} template{clCount !== 1 ? 's' : ''}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* ── CHECKLIST TEMPLATES ── */}
        {(filteredChecklists.length > 0 || draftChecklists.length > 0) && (
          <div className="space-y-2">
            {filteredChecklists.length > 0 && <p className="text-xs font-semibold text-faint uppercase tracking-wide px-1">Templates</p>}
            {filteredChecklists.map(checklist => (
              <button
                key={checklist.id}
                onClick={() => setSelectedChecklist(checklist)}
                className="w-full bg-surface rounded-2xl shadow-sm ring-1 ring-line-soft px-5 py-4 flex items-center gap-4 hover:shadow-md hover:ring-accent/30 transition-all text-left active:scale-[0.99]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 flex-shrink-0">
                  <ListChecks className="h-5 w-5 text-accent" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-ink truncate">{checklist.name}</p>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <span className="text-xs text-faint">{checklist.department}</span>
                    <span className="text-xs text-faint">·</span>
                    <span className="text-xs text-faint">{checklist.items.length} item{checklist.items.length !== 1 ? 's' : ''}</span>
                    {checklist.priority && (
                      <span className={cn('text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize', {
                        'bg-elevated text-muted': checklist.priority === 'low',
                        'bg-amber-500/15 text-amber-300': checklist.priority === 'medium',
                        'bg-danger/15 text-red-300':     checklist.priority === 'urgent',
                      })}>
                        {checklist.priority}
                      </span>
                    )}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-faint flex-shrink-0" />
              </button>
            ))}
            <button
              onClick={() => setShowCreate(true)}
              className="w-full flex items-center gap-3 px-5 py-3.5 rounded-2xl border-2 border-dashed border-line text-faint text-sm font-medium hover:border-accent/40 hover:text-accent transition-all"
            >
              <Plus className="h-4 w-4" /> Add {activeTab} template
            </button>

            {/* Saved drafts toggle */}
            {draftChecklists.length > 0 && (
              <button
                onClick={() => setShowDrafts(v => !v)}
                className={cn(
                  'w-full flex items-center gap-3 px-5 py-3 rounded-2xl text-sm font-medium transition-all ring-1',
                  showDrafts
                    ? 'bg-amber-500/10 ring-amber-500/30 text-amber-300'
                    : 'bg-surface ring-line text-muted hover:bg-elevated'
                )}
              >
                <BookMarked className="h-4 w-4 flex-shrink-0" />
                <span className="flex-1 text-left">Saved drafts</span>
                <span className={cn(
                  'text-xs font-bold px-2 py-0.5 rounded-full',
                  showDrafts ? 'bg-amber-500/15 text-amber-300' : 'bg-elevated text-muted'
                )}>
                  {draftChecklists.length}
                </span>
                <ChevronDown className={cn('h-4 w-4 transition-transform', showDrafts && 'rotate-180')} />
              </button>
            )}

            {/* Drafts panel */}
            {showDrafts && draftChecklists.length > 0 && (
              <div className="rounded-2xl ring-1 ring-amber-500/30 bg-amber-500/[0.06] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-amber-100">
                  <p className="text-xs text-amber-400 font-medium">These checklists are saved but not yet sent to your team</p>
                </div>
                <div className="divide-y divide-amber-100">
                  {draftChecklists.map(draft => (
                    <button
                      key={draft.id}
                      onClick={() => setSelectedDraft(draft)}
                      className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-amber-500/10 transition-colors text-left"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 flex-shrink-0">
                        <ListChecks className="h-4 w-4 text-amber-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">{draft.name}</p>
                        <p className="text-xs text-faint mt-0.5">
                          {draft.department} · {draft.items.length} item{draft.items.length !== 1 ? 's' : ''}
                        </p>
                      </div>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 flex-shrink-0">Draft</span>
                      <ChevronRight className="h-4 w-4 text-faint flex-shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── TASKS ── */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <p className="text-xs font-semibold text-faint uppercase tracking-wide">
              Tasks
              {tabTasks.length > 0 && <span className="ml-1.5 text-faint font-normal normal-case tracking-normal">({filteredTasks.length}/{tabTasks.length})</span>}
            </p>
            {hasActiveFilters && (
              <button onClick={resetFilters} className="text-xs text-accent hover:text-accent font-medium">
                Clear filters
              </button>
            )}
          </div>

          {/* Filter row 1 — Status */}
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            {statusFilters.map(({ label, value }) => {
              const count = value === 'all' ? tabTasks.length : tabTasks.filter(t => t.status === value).length
              return (
                <button
                  key={label}
                  onClick={() => setStatusFilter(value)}
                  className={cn(
                    'flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all',
                    statusFilter === value
                      ? 'bg-elevated text-white'
                      : 'bg-surface text-muted ring-1 ring-line hover:bg-elevated'
                  )}
                >
                  {label}
                  <span className={cn('text-[10px] font-bold', statusFilter === value ? 'text-white/70' : 'text-faint')}>
                    {count}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Filter row 2 — Priority */}
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            <button
              onClick={() => setPriorityFilter('all')}
              className={cn(
                'flex-shrink-0 px-3 py-1.5 rounded-xl text-xs font-medium transition-all',
                priorityFilter === 'all' ? 'bg-elevated text-white' : 'bg-surface text-muted ring-1 ring-line hover:bg-elevated'
              )}
            >
              All priorities
            </button>
            {priorities.map(p => (
              <button
                key={p}
                onClick={() => setPriorityFilter(p)}
                className={cn(
                  'flex-shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-all',
                  priorityFilter === p
                    ? p === 'low'    ? 'bg-elevated text-white'
                    : p === 'medium' ? 'bg-amber-500 text-white'
                    :                  'bg-[#E5484D] text-white'
                    : priorityStyles[p].pill + ' ring-0'
                )}
              >
                {p}
              </button>
            ))}
          </div>

          {/* Filter row 3 — Assignee + Department dropdowns */}
          <div className="flex gap-2">
            {/* Assignee */}
            <div className="relative flex-1">
              <select
                value={assigneeFilter}
                onChange={e => setAssigneeFilter(e.target.value)}
                className={cn(
                  'w-full appearance-none rounded-xl border px-3 py-2 text-xs font-medium pr-7 outline-none transition-all bg-surface',
                  assigneeFilter !== 'all'
                    ? 'border-accent text-accent ring-2 ring-accent/30'
                    : 'border-line text-muted'
                )}
              >
                <option value="all">All assignees</option>
                {assigneesInTab.map(a => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-faint" />
            </div>

            {/* Department */}
            <div className="relative flex-1">
              <select
                value={deptFilter}
                onChange={e => setDeptFilter(e.target.value)}
                className={cn(
                  'w-full appearance-none rounded-xl border px-3 py-2 text-xs font-medium pr-7 outline-none transition-all bg-surface',
                  deptFilter !== 'all'
                    ? 'border-accent text-accent ring-2 ring-accent/30'
                    : 'border-line text-muted'
                )}
              >
                <option value="all">All departments</option>
                {departments.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-faint" />
            </div>
          </div>

          {/* Task list */}
          {filteredTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center bg-surface rounded-2xl ring-1 ring-line-soft">
              <LayoutList className="h-8 w-8 text-faint mb-2" />
              <p className="text-sm font-medium text-muted">
                {tabTasks.length === 0 ? `No ${activeTab} tasks yet` : 'No tasks match these filters'}
              </p>
              {hasActiveFilters && (
                <button onClick={resetFilters} className="mt-2 text-xs text-accent hover:text-accent font-medium">
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredTasks.map(task => {
                const assigneeName = getName(task.assignee_id)
                const managerName  = getName(task.manager_id)
                const priority = task.priority ?? 'medium'
                return (
                  <div
                    key={task.id}
                    onClick={() => setSelectedTask(task)}
                    className={cn(
                      'bg-surface rounded-2xl shadow-sm px-4 py-4 flex items-start gap-3 hover:shadow-md transition-all cursor-pointer active:scale-[0.99]',
                      task.status === 2 && task.manager_id === currentUserId
                        ? 'ring-2 ring-amber-500/50'
                        : 'ring-1 ring-line-soft'
                    )}
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent/15 text-accent text-xs font-bold flex-shrink-0 mt-0.5">
                      {getInitials(assigneeName)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1.5">
                        <p className="text-sm font-semibold text-ink flex-1 truncate">{task.title}</p>
                        <StatusBadge status={task.status as TaskStatus} className="flex-shrink-0" />
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs text-muted font-medium">{assigneeName}</span>
                        {task.department && task.department !== 'General' && (
                          <span className="text-xs text-faint">· {task.department}</span>
                        )}
                        <span className={cn('text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize', priorityStyles[priority]?.pill)}>
                          {priority}
                        </span>
                        {task.days_open > 0 && (
                          <span className={cn('flex items-center gap-1 text-xs font-medium', task.days_open > 3 ? 'text-danger' : 'text-faint')}>
                            <Clock className="h-3 w-3" />{task.days_open}d
                          </span>
                        )}
                        {task.due_date && (
                          <span className="text-xs text-faint">
                            Due {new Date(task.due_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                          </span>
                        )}
                        {task.created_at && (
                          <span className="text-xs text-faint tabular-nums">
                            Created {new Date(task.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex items-center gap-1 text-xs text-faint">
                        <ChevronRight className="h-3 w-3" />
                        <span>{managerName}</span>
                        {task.status === 1 && <span className="ml-1 text-emerald-400 font-medium">✓ Approved</span>}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {filteredChecklists.length === 0 && tabTasks.length === 0 && (
            <div className="mt-2">
              <button
                onClick={() => setShowCreate(true)}
                className="w-full flex items-center gap-3 px-5 py-4 rounded-2xl border-2 border-dashed border-line text-faint text-sm font-medium hover:border-accent/40 hover:text-accent transition-all"
              >
                <Plus className="h-4 w-4" /> Add {activeTab} checklist template
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile FAB */}
      <button
        onClick={() => setShowCreate(true)}
        className="lg:hidden fixed bottom-24 right-4 z-20 flex items-center justify-center h-14 w-14 rounded-full bg-accent text-white shadow-xl hover:bg-accent-hover active:scale-95 transition-all"
      >
        <Plus className="h-6 w-6" />
      </button>

      {showCreate && (
        <CreateChecklistModal
          companyId={companyId}
          currentUserId={currentUserId}
          teamMembers={teamMembers}
          positions={positions}
          initialType={activeTab}
          onClose={() => setShowCreate(false)}
          onSuccess={handleSuccess}
          onDraftSaved={() => { handleSuccess(); setShowDrafts(true) }}
        />
      )}

      {selectedChecklist && (
        <ChecklistDetailModal
          checklist={selectedChecklist}
          teamMembers={teamMembers}
          onClose={() => setSelectedChecklist(null)}
          onUpdate={() => { handleSuccess(); setSelectedChecklist(null) }}
          onEdit={() => { setEditingChecklist(selectedChecklist); setSelectedChecklist(null) }}
        />
      )}

      {editingChecklist && (
        <EditChecklistModal
          checklist={editingChecklist}
          teamMembers={teamMembers}
          isPublished={true}
          onClose={() => setEditingChecklist(null)}
          onUpdate={() => { handleSuccess(); setEditingChecklist(null) }}
        />
      )}

      {selectedDraft && (
        <EditChecklistModal
          checklist={selectedDraft}
          teamMembers={teamMembers}
          onClose={() => setSelectedDraft(null)}
          onUpdate={() => { handleSuccess(); setSelectedDraft(null) }}
        />
      )}

      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          assigneeName={getName(selectedTask.assignee_id)}
          managerName={getName(selectedTask.manager_id)}
          currentUserId={currentUserId}
          onClose={() => setSelectedTask(null)}
          onUpdate={() => { handleSuccess(); setSelectedTask(null) }}
        />
      )}
    </div>
  )
}
