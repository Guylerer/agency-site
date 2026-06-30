'use client'

import { useState, useMemo } from 'react'
import { cn } from '@/lib/utils'
import { CheckSquare, Clock, CheckCircle2, AlertCircle, Search } from 'lucide-react'

interface Task {
  id: string; title: string; status: number; priority: string
  due_date: string | null; days_open: number
  assignee_id: string; assignee_name?: string; assignee_role?: string
}
interface TeamMember { id: string; full_name: string; role: string }

interface Props {
  tasks: Task[]
  teamMembers: TeamMember[]
}

const STATUS_LABEL: Record<number, string> = { 1: 'Done', 2: 'Review', 3: 'In Progress' }
const STATUS_COLOR: Record<number, string> = { 1: 'bg-success/15 text-success', 2: 'bg-warning/15 text-warning', 3: 'bg-accent/15 text-accent' }
const ROLE_LABEL: Record<string, string> = {
  senior_manager: 'Sr. Manager', manager: 'Manager', worker: 'Worker'
}

export function SMTasks({ tasks, teamMembers }: Props) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<number | null>(null)

  const filtered = useMemo(() => {
    let t = tasks
    if (statusFilter !== null) t = t.filter(task => task.status === statusFilter)
    if (search.trim()) {
      const q = search.toLowerCase()
      t = t.filter(task =>
        task.title.toLowerCase().includes(q) ||
        task.assignee_name?.toLowerCase().includes(q)
      )
    }
    return t
  }, [tasks, statusFilter, search])

  const counts = {
    all: tasks.length,
    inProgress: tasks.filter(t => t.status === 3).length,
    review: tasks.filter(t => t.status === 2).length,
    done: tasks.filter(t => t.status === 1).length,
  }

  const formatDate = (d: string | null) => {
    if (!d) return null
    return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  return (
    <div className="flex flex-col h-full overflow-hidden pb-16 lg:pb-0">
      {/* Header */}
      <div className="px-6 pt-6 pb-4 flex-shrink-0 space-y-4">
        <div>
          <h1 className="text-xl font-bold text-ink">Tasks</h1>
          <p className="text-sm text-faint mt-0.5">Tasks from your team (managers & workers)</p>
        </div>

        {/* Status filter pills */}
        <div className="flex gap-2 flex-wrap">
          {[
            { label: `All (${counts.all})`,             value: null },
            { label: `In Progress (${counts.inProgress})`, value: 3 },
            { label: `Review (${counts.review})`,        value: 2 },
            { label: `Done (${counts.done})`,            value: 1 },
          ].map(f => (
            <button
              key={String(f.value)}
              onClick={() => setStatusFilter(f.value)}
              className={cn(
                'px-3 h-7 rounded-full text-xs font-medium transition-colors',
                statusFilter === f.value
                  ? 'bg-accent text-white'
                  : 'bg-elevated text-muted hover:text-ink'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-faint" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search tasks or assignee..."
            className="w-full h-9 pl-9 pr-3 rounded-xl bg-input border border-line text-sm text-ink placeholder:text-faint outline-none focus:border-accent/50 transition-colors"
          />
        </div>
      </div>

      {/* Task list */}
      <div className="flex-1 overflow-y-auto px-6 space-y-2 pb-4">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3">
            <CheckCircle2 className="h-10 w-10 text-faint" />
            <p className="text-sm text-faint">No tasks found</p>
          </div>
        ) : (
          filtered.map(task => (
            <div
              key={task.id}
              className="bg-surface border border-line rounded-2xl px-4 py-3.5 flex items-start gap-3"
            >
              {/* Priority dot */}
              <div className={cn(
                'mt-1 h-2 w-2 rounded-full flex-shrink-0',
                task.priority === 'urgent' ? 'bg-danger' : 'bg-accent/40'
              )} />

              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-ink leading-snug">{task.title}</p>
                  {task.priority === 'urgent' && (
                    <AlertCircle className="h-3.5 w-3.5 text-danger flex-shrink-0 mt-0.5" />
                  )}
                </div>
                <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                  <span className="text-xs text-faint">
                    {task.assignee_name}
                    {task.assignee_role && (
                      <span className="ml-1 opacity-60">· {ROLE_LABEL[task.assignee_role] ?? task.assignee_role}</span>
                    )}
                  </span>
                  {task.due_date && (
                    <span className="text-xs text-faint">Due {formatDate(task.due_date)}</span>
                  )}
                  <span className="text-xs text-faint">{task.days_open}d open</span>
                </div>
              </div>

              <span className={cn(
                'flex-shrink-0 px-2.5 h-6 rounded-full text-[11px] font-semibold flex items-center',
                STATUS_COLOR[task.status] ?? 'bg-elevated text-muted'
              )}>
                {STATUS_LABEL[task.status]}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
