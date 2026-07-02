'use client'

import { useState, useMemo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { useUIPreferences } from '@/context/ui-preferences-context'
import { AiAgentBox } from '@/components/overview/ai-agent-box'
import { TaskDetailModal } from '@/components/modals/task-detail-modal'
import { StatusBadge } from '@/components/ui/badge'
import { TaskStatus } from '@/types'
import { getInitials, cn } from '@/lib/utils'
import {
  CheckCircle2, ArrowUpRight, ChevronRight,
  ListTodo, BellRing, X, Folder, AlertTriangle,
  Activity, Users2,
} from 'lucide-react'
import type { TaskItem } from '@/app/actions/tasks'

interface Task {
  id: string
  title: string
  description?: string | null
  status: number
  checklist_type: string
  department?: string | null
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
  updated_at?: string | null
}

interface TeamMember {
  id: string; full_name: string; role: string; department: string; position?: string | null
}
interface Position {
  id: string; name: string; color: string; access_level: number; order_index: number
}
interface Project {
  id: string; name: string; description?: string | null; color: string; created_by: string
}

interface DashboardClientProps {
  tasks: Task[]
  teamMembers: TeamMember[]
  positions: Position[]
  projects: Project[]
  companyId: string
  currentUserId: string
  userName: string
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

function formatTimeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

const PROJECT_COLOR_DOT: Record<string, string> = {
  indigo: 'bg-indigo-400', violet: 'bg-violet-400', sky: 'bg-sky-400',
  emerald: 'bg-emerald-400', amber: 'bg-amber-400', rose: 'bg-rose-400',
}

export function DashboardClient({
  tasks: initialTasks, teamMembers, positions, projects, companyId, currentUserId,
}: DashboardClientProps) {
  const router = useRouter()
  const { prefs } = useUIPreferences()
  const [tasks, setTasks] = useState(initialTasks)
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [listModal, setListModal] = useState<{ title: string; tasks: Task[] } | null>(null)
  const [listFilter, setListFilter] = useState<number | null>(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => { setMounted(true) }, [])
  useEffect(() => {
    document.body.style.overflow = listModal ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [listModal])

  const getName = (id: string) => teamMembers.find(m => m.id === id)?.full_name ?? 'Unknown'

  const { myTasks, approvals, allAssigned, inProgressList, doneThisWeekList, teamActivity, overdueList } = useMemo(() => {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
    const today = new Date(); today.setHours(0, 0, 0, 0)
    return {
      myTasks:          tasks.filter(t => t.assignee_id === currentUserId && t.status === 3).slice(0, 8),
      approvals:        tasks.filter(t => t.manager_id === currentUserId && t.status === 2),
      allAssigned:      tasks.filter(t => t.manager_id === currentUserId).sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime()),
      inProgressList:   tasks.filter(t => t.status === 3),
      doneThisWeekList: tasks.filter(t => t.status === 1 && t.updated_at && new Date(t.updated_at).getTime() > weekAgo),
      teamActivity:     tasks
        .filter(t => t.assignee_id !== currentUserId && t.updated_at)
        .sort((a, b) => new Date(b.updated_at!).getTime() - new Date(a.updated_at!).getTime())
        .slice(0, 8),
      overdueList:      tasks
        .filter(t => t.status !== 1 && t.due_date && new Date(t.due_date + 'T00:00:00') < today)
        .sort((a, b) => new Date(a.due_date!).getTime() - new Date(b.due_date!).getTime()),
    }
  }, [tasks, currentUserId])

  const slots = prefs.homeSlots

  // ── Small widget renderer ────────────────────────────────────────────────────
  // selfContained=false → raw content only (slot-b's outer container provides border/bg)
  // selfContained=true  → self-wrapping with border + bg (for slot-e and slot-f)
  const renderSmall = (widgetId: string, selfContained = true, extraCls?: string): React.ReactNode => {
    let inner: React.ReactNode

    switch (widgetId) {

      case 'need-approval':
        inner = (
          <>
            <div className="flex items-center gap-2 px-4 h-11 border-b border-line flex-shrink-0">
              <BellRing className="h-3.5 w-3.5 text-amber-400" />
              <h2 className="text-sm font-semibold text-ink">Need Approval</h2>
              {approvals.length > 0 && (
                <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 tabular-nums">
                  {approvals.length}
                </span>
              )}
            </div>
            <div className="flex-1 overflow-y-auto">
              {approvals.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center px-4">
                  <CheckCircle2 className="h-6 w-6 text-faint mb-2" />
                  <p className="text-xs text-faint">Nothing waiting on you</p>
                </div>
              ) : approvals.map(task => (
                <button key={task.id} onClick={() => setSelectedTask(task)}
                  className="w-full border-b border-line last:border-b-0 hover:bg-elevated/40 transition-all duration-150 ease-out text-left group overflow-hidden">
                  <div className="flex items-center gap-3 px-4 py-3 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/10 text-amber-400 text-[9px] font-bold flex-shrink-0">
                      {getInitials(getName(task.assignee_id))}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-ink truncate">{task.title}</p>
                      <p className="text-[11px] text-faint truncate">{getName(task.assignee_id)}</p>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 text-faint flex-shrink-0" />
                  </div>
                </button>
              ))}
            </div>
          </>
        )
        break

      case 'assigned-by-you':
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <h2 className="text-sm font-semibold text-ink">Assigned by you</h2>
              <button
                onClick={() => { setListFilter(null); setListModal({ title: 'Tasks you assigned', tasks: allAssigned }) }}
                className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors"
              >
                See all <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <div className="px-4 py-3 space-y-1">
                {[
                  { label: 'In progress', count: allAssigned.filter(t => t.status === 3).length, cls: 'bg-blue-500/10 text-blue-300' },
                  { label: 'Awaiting',    count: allAssigned.filter(t => t.status === 2).length, cls: 'bg-amber-500/10 text-amber-300' },
                  { label: 'Completed',   count: allAssigned.filter(t => t.status === 1).length, cls: 'bg-emerald-500/10 text-emerald-400' },
                ].map(row => (
                  <div key={row.label} className="flex items-center justify-between py-1">
                    <span className="text-xs text-muted">{row.label}</span>
                    <span className={cn('text-[11px] font-bold px-2 py-0.5 rounded tabular-nums', row.cls)}>{row.count}</span>
                  </div>
                ))}
                <div className="pt-2 mt-1 border-t border-line flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink">Total</span>
                  <span className="text-xs font-bold text-ink tabular-nums">{allAssigned.length}</span>
                </div>
              </div>
            </div>
          </>
        )
        break

      case 'projects':
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <Folder className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Projects</h2>
              </div>
              <a href="/projects" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                View all <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 overflow-y-auto min-h-0">
              {projects.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center px-4">
                  <Folder className="h-6 w-6 text-faint mb-2" />
                  <p className="text-xs text-faint">No projects yet</p>
                </div>
              ) : (
                <div className="flex flex-col gap-1 p-3">
                  {projects.map(project => (
                    <a key={project.id} href={`/projects/${project.id}`}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-md text-xs font-medium text-muted hover:text-ink hover:bg-elevated/60 transition-colors">
                      <span className={cn('h-1.5 w-1.5 rounded-full flex-shrink-0', PROJECT_COLOR_DOT[project.color] ?? 'bg-faint')} />
                      {project.name}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </>
        )
        break

      case 'team-activity':
        inner = (
          <>
            <div className="flex items-center gap-2 px-4 h-11 border-b border-line flex-shrink-0">
              <Activity className="h-3.5 w-3.5 text-faint" />
              <h2 className="text-sm font-semibold text-ink">Team Activity</h2>
            </div>
            <div className="flex-1 overflow-y-auto">
              {teamActivity.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center px-4">
                  <Activity className="h-6 w-6 text-faint mb-2" />
                  <p className="text-xs text-faint">No recent team activity</p>
                </div>
              ) : teamActivity.map(task => {
                const name = getName(task.assignee_id)
                return (
                  <button key={task.id} onClick={() => setSelectedTask(task)}
                    className="w-full border-b border-line last:border-b-0 hover:bg-elevated/40 transition-all duration-150 ease-out text-left group overflow-hidden">
                    <div className="flex items-center gap-3 px-4 py-3 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-elevated text-[9px] font-bold text-muted flex-shrink-0">
                        {getInitials(name)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-ink truncate">{task.title}</p>
                        <p className="text-[11px] text-faint truncate">{name}</p>
                      </div>
                      {task.updated_at && (
                        <span className="text-[11px] text-faint flex-shrink-0">
                          {formatTimeAgo(new Date(task.updated_at))}
                        </span>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </>
        )
        break

      case 'overdue-tasks':
        inner = (
          <>
            <div className="flex items-center gap-2 px-4 h-11 border-b border-line flex-shrink-0">
              <AlertTriangle className="h-3.5 w-3.5 text-danger" />
              <h2 className="text-sm font-semibold text-ink">Overdue</h2>
              {overdueList.length > 0 && (
                <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded bg-danger/15 text-danger tabular-nums">
                  {overdueList.length}
                </span>
              )}
            </div>
            <div className="flex-1 overflow-y-auto">
              {overdueList.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center px-4">
                  <CheckCircle2 className="h-6 w-6 text-faint mb-2" />
                  <p className="text-xs text-faint">No overdue tasks</p>
                </div>
              ) : overdueList.map(task => {
                const due = fmtDue(task.due_date, task.status)
                return (
                  <button key={task.id} onClick={() => setSelectedTask(task)}
                    className="w-full border-b border-line last:border-b-0 hover:bg-elevated/40 transition-all duration-150 ease-out text-left group overflow-hidden">
                    <div className="flex items-center gap-3 px-4 py-3 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-danger/10 text-danger text-[9px] font-bold flex-shrink-0">
                        {getInitials(getName(task.assignee_id))}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-ink truncate">{task.title}</p>
                        <p className="text-[11px] text-faint truncate">{getName(task.assignee_id)}</p>
                      </div>
                      {due && <span className={cn('text-xs tabular-nums flex-shrink-0', due.cls)}>{due.label}</span>}
                    </div>
                  </button>
                )
              })}
            </div>
          </>
        )
        break

      default:
        inner = (
          <div className="flex-1 flex items-center justify-center px-4">
            <p className="text-xs text-faint text-center">Widget not available</p>
          </div>
        )
    }

    if (selfContained) {
      return (
        <div className={cn("rounded-lg border border-line bg-surface overflow-hidden flex flex-col", extraCls)}>
          {inner}
        </div>
      )
    }
    return inner
  }

  // ── Large widget renderer (slot-a and slot-d) ────────────────────────────────
  const renderLarge = (widgetId: string): React.ReactNode => {
    switch (widgetId) {

      case 'ai-agent':
        return (
          <AiAgentBox
            companyId={companyId}
            currentUserId={currentUserId}
            teamMembers={teamMembers}
            positions={positions}
          />
        )

      case 'my-tasks':
        return (
          <div className="rounded-lg border border-line bg-surface overflow-hidden h-full">
            <div className="flex items-center justify-between px-4 h-11 border-b border-line">
              <h2 className="text-sm font-semibold text-ink">My Tasks</h2>
              <a href="/my-tasks" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                View all <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            {myTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <CheckCircle2 className="h-7 w-7 text-faint mb-2" />
                <p className="text-sm font-medium text-faint">No tasks assigned to you</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-[1fr_80px_72px_100px] items-center gap-3 px-4 py-2 bg-elevated border-b border-line">
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider pl-1">Task</span>
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Type</span>
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Due</span>
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Status</span>
                </div>
                <div className="min-h-[320px]">
                  {myTasks.map(task => {
                    const due = fmtDue(task.due_date, task.status)
                    return (
                      <button key={task.id} onClick={() => setSelectedTask(task)}
                        className="relative w-full border-b border-line last:border-b-0 hover:bg-elevated/40 transition-all duration-150 ease-out text-left group overflow-hidden">
                        {task.priority === 'urgent' && (
                          <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-danger z-10" />
                        )}
                        <div className="grid grid-cols-[1fr_80px_72px_100px] items-center gap-3 w-full px-4 py-2.5 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
                          <div className="flex items-center gap-2 min-w-0 pl-1">
                            {task.priority === 'urgent'
                              ? <AlertTriangle className="h-3 w-3 text-danger flex-shrink-0" />
                              : <div className="h-1.5 w-1.5 rounded-full border border-line flex-shrink-0" />
                            }
                            <span className="text-sm font-medium text-ink truncate">{task.title}</span>
                          </div>
                          <span className="text-[11px] text-faint capitalize truncate">{task.checklist_type}</span>
                          <span className={cn('text-xs tabular-nums', due ? due.cls : 'text-faint')}>
                            {due ? due.label : '—'}
                          </span>
                          <StatusBadge status={task.status as TaskStatus} />
                        </div>
                      </button>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        )

      default:
        return (
          <div className="rounded-lg border border-line bg-surface flex items-center justify-center min-h-[200px]">
            <p className="text-xs text-faint">Widget not available</p>
          </div>
        )
    }
  }

  // ── Stat tile config ─────────────────────────────────────────────────────────
  type StatConfig = {
    label: string; value: number
    icon: React.ElementType; iconCls: string; bgCls: string
    onClick: () => void
  }

  const getStatConfig = (widgetId: string): StatConfig => {
    switch (widgetId) {
      case 'stat-open-tasks':
        return { label: 'Open tasks', value: inProgressList.length, icon: ListTodo, iconCls: 'text-accent', bgCls: 'bg-accent/10',
          onClick: () => { setListFilter(null); setListModal({ title: 'Open tasks', tasks: inProgressList }) } }
      case 'stat-done-week':
        return { label: 'Done this week', value: doneThisWeekList.length, icon: CheckCircle2, iconCls: 'text-emerald-400', bgCls: 'bg-emerald-500/10',
          onClick: () => setListModal({ title: 'Done this week', tasks: doneThisWeekList }) }
      case 'stat-assigned':
        return { label: 'Assigned by you', value: allAssigned.length, icon: ListTodo, iconCls: 'text-faint', bgCls: 'bg-elevated',
          onClick: () => { setListFilter(null); setListModal({ title: 'Tasks you assigned', tasks: allAssigned }) } }
      case 'stat-overdue':
        return { label: 'Overdue', value: overdueList.length, icon: AlertTriangle, iconCls: 'text-danger', bgCls: 'bg-danger/10',
          onClick: () => setListModal({ title: 'Overdue tasks', tasks: overdueList }) }
      case 'stat-projects':
        return { label: 'Projects', value: projects.length, icon: Folder, iconCls: 'text-faint', bgCls: 'bg-elevated',
          onClick: () => router.push('/projects') }
      case 'stat-team':
        return { label: 'Team members', value: teamMembers.length, icon: Users2, iconCls: 'text-faint', bgCls: 'bg-elevated',
          onClick: () => router.push('/team') }
      default:
        return { label: widgetId, value: 0, icon: ListTodo, iconCls: 'text-faint', bgCls: 'bg-elevated', onClick: () => {} }
    }
  }

  return (
    <div className="px-4 py-5 lg:px-6 space-y-4 max-w-5xl mx-auto">

      {/* ── Row 1: slot-a (large left) + slot-b (small right, fixed height) ── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {renderLarge(slots['slot-a'])}
        </div>
        {/* The container here provides border/bg/height; renderSmall returns raw content */}
        <div className="rounded-lg border border-line bg-surface overflow-hidden flex flex-col" style={{ height: 260 }}>
          {renderSmall(slots['slot-b'], false)}
        </div>
      </div>

      {/* ── Row 2: 3 configurable stat tiles ── */}
      <div className="grid grid-cols-3 gap-3">
        {(['stat-1', 'stat-2', 'stat-3'] as const).map(slotId => {
          const cfg = getStatConfig(slots[slotId])
          return (
            <button key={slotId} onClick={cfg.onClick}
              className="text-left rounded-lg border border-line bg-surface hover:bg-elevated/60 hover:border-accent/30 transition-all duration-200 ease-out cursor-pointer group overflow-hidden">
              <div className="p-4 group-hover:scale-[1.02] transition-transform duration-200 ease-out">
                <div className={cn('flex h-7 w-7 items-center justify-center rounded-md mb-3', cfg.bgCls)}>
                  <cfg.icon className={cn('h-3.5 w-3.5', cfg.iconCls)} />
                </div>
                <p className="text-2xl font-bold text-ink tabular-nums leading-none">{cfg.value}</p>
                <p className="text-[11px] text-faint mt-1">{cfg.label}</p>
              </div>
            </button>
          )
        })}
      </div>

      {/* ── Row 3: slot-d (large left) + slot-e/slot-f (stacked right) ── */}
      <div className="flex flex-col gap-4 lg:flex-row lg:h-[448px]">
        <div className="min-w-0 lg:flex-[2]">
          {renderLarge(slots['slot-d'])}
        </div>
        {/* slot-e and slot-f: right column stretches to My Tasks height in flex-row */}
        <div className="min-w-0 lg:flex-[1] flex flex-col gap-4">
          {renderSmall(slots['slot-e'])}
          {renderSmall(slots['slot-f'], true, 'flex-1 min-h-0')}
        </div>
      </div>

      {/* ── List modal ── */}
      {mounted && listModal && createPortal(
        <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setListModal(null)} />
          <div className="relative w-full sm:max-w-lg bg-surface border border-line sm:rounded-xl rounded-t-xl shadow-2xl flex flex-col h-[80vh] sm:h-[600px] overflow-hidden">
            <div className="flex items-center justify-between px-4 h-12 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-ink">{listModal.title}</h2>
                <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-elevated text-faint tabular-nums">{listModal.tasks.length}</span>
              </div>
              <button onClick={() => setListModal(null)} className="flex h-7 w-7 items-center justify-center rounded-md text-faint hover:text-ink hover:bg-elevated transition-colors">
                <X className="h-4 w-4" />
              </button>
            </div>

            {listModal.title === 'Tasks you assigned' && (() => {
              const sc = { 3: allAssigned.filter(t => t.status === 3).length, 2: allAssigned.filter(t => t.status === 2).length, 1: allAssigned.filter(t => t.status === 1).length }
              return (
                <div className="flex border-b border-line flex-shrink-0">
                  {[{ label: 'In Progress', value: 3 }, { label: 'Awaiting', value: 2 }, { label: 'Completed', value: 1 }].map(tab => {
                    const active = listFilter === tab.value
                    return (
                      <button key={tab.value} onClick={() => setListFilter(active ? null : tab.value)}
                        className={cn('flex items-center gap-1.5 flex-1 justify-center px-3 py-2.5 text-xs font-medium border-b-2 -mb-px transition-all',
                          active ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink hover:border-line')}>
                        {tab.label}
                        <span className={cn('text-[10px] font-semibold px-1.5 py-0.5 rounded tabular-nums', active ? 'bg-accent/15 text-accent' : 'bg-elevated text-faint')}>
                          {sc[tab.value as keyof typeof sc]}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )
            })()}

            <div className="flex-1 overflow-y-auto">
              {(() => {
                const visible = listFilter !== null ? listModal.tasks.filter(t => t.status === listFilter) : listModal.tasks
                if (visible.length === 0) return (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <CheckCircle2 className="h-8 w-8 text-faint mb-2" />
                    <p className="text-sm text-muted">Nothing here</p>
                  </div>
                )
                return visible.map(task => {
                  const name = getName(task.assignee_id)
                  const due = fmtDue(task.due_date, task.status)
                  return (
                    <button key={task.id} onClick={() => { setSelectedTask(task); setListModal(null) }}
                      className="relative w-full border-b border-line last:border-b-0 hover:bg-elevated/40 transition-all duration-150 ease-out text-left group overflow-hidden">
                      {task.priority === 'urgent' && <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-danger z-10" />}
                      <div className="flex items-center gap-3 px-4 py-3 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
                        <div className={cn('flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold flex-shrink-0',
                          task.priority === 'urgent' ? 'bg-danger/10 text-danger' : 'bg-elevated text-muted')}>
                          {getInitials(name)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-ink truncate">{task.title}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[11px] text-faint">{name}</span>
                            {due && <span className={cn('text-[11px] tabular-nums', due.cls)}>{due.label}</span>}
                          </div>
                        </div>
                        <StatusBadge status={task.status as TaskStatus} />
                      </div>
                    </button>
                  )
                })
              })()}
            </div>
          </div>
        </div>,
        document.body
      )}

      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          assigneeName={getName(selectedTask.assignee_id)}
          managerName={getName(selectedTask.manager_id)}
          currentUserId={currentUserId}
          onClose={() => setSelectedTask(null)}
          onUpdate={() => { setSelectedTask(null); router.refresh() }}
          onTaskItemsSaved={(taskId, taskItems) => {
            setTasks(prev => prev.map(t => t.id === taskId ? { ...t, task_items: taskItems } : t))
            setSelectedTask(prev => prev ? { ...prev, task_items: taskItems } : null)
          }}
        />
      )}
    </div>
  )
}
