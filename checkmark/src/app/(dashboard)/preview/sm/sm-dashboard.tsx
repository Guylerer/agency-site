'use client'

import { cn } from '@/lib/utils'
import { AiAgentBox } from '@/components/overview/ai-agent-box'
import { CheckSquare, Clock, CheckCircle2, AlertCircle } from 'lucide-react'

interface TeamMember { id: string; full_name: string; role: string; department?: string; position?: string | null }
interface Position { id: string; name: string; color: string; access_level: number; order_index: number }
interface Task {
  id: string; title: string; status: number; priority: string
  due_date: string | null; days_open: number
}

interface Props {
  currentUser: { id: string; full_name: string; role: string }
  companyId: string
  teamMembers: TeamMember[]
  positions: Position[]
  myTasks: Task[]
}

const STATUS_LABEL: Record<number, string> = { 1: 'Done', 2: 'Review', 3: 'In Progress' }
const STATUS_COLOR: Record<number, string> = {
  1: 'text-success', 2: 'text-warning', 3: 'text-accent'
}
const STATUS_ICON: Record<number, React.ElementType> = {
  1: CheckCircle2, 2: Clock, 3: CheckSquare
}

export function SMDashboard({ currentUser, companyId, teamMembers, positions, myTasks }: Props) {
  const done = myTasks.filter(t => t.status === 1).length
  const inProgress = myTasks.filter(t => t.status === 3).length
  const urgent = myTasks.filter(t => t.priority === 'urgent').length

  return (
    <div className="p-6 space-y-5 pb-24 lg:pb-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink">Dashboard</h1>
          <p className="text-sm text-faint mt-0.5">Welcome back, {currentUser.full_name}</p>
        </div>
        <span className="mt-1 px-3 h-7 rounded-full bg-violet-500/15 text-violet-400 text-xs font-semibold flex items-center ring-1 ring-violet-500/20">
          Senior Manager
        </span>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'In Progress', value: inProgress, color: 'text-accent', bg: 'bg-accent/10' },
          { label: 'Completed',   value: done,       color: 'text-success', bg: 'bg-success/10' },
          { label: 'Urgent',      value: urgent,     color: 'text-danger',  bg: 'bg-danger/10' },
        ].map(s => (
          <div key={s.label} className="bg-surface border border-line rounded-2xl p-4 text-center">
            <p className={cn('text-2xl font-bold', s.color)}>{s.value}</p>
            <p className="text-[11px] text-faint mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Checki AI Box */}
      <AiAgentBox
        companyId={companyId}
        currentUserId={currentUser.id}
        teamMembers={teamMembers.map(m => ({ ...m, department: m.department ?? 'General' }))}
        positions={positions}
      />

      {/* My Tasks */}
      <div className="bg-surface border border-line rounded-2xl overflow-hidden">
        <div className="px-5 h-12 border-b border-line-soft flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">My Tasks</h2>
          <span className="text-xs text-faint">{myTasks.length} total</span>
        </div>

        {myTasks.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <CheckCircle2 className="h-8 w-8 text-faint mx-auto mb-2" />
            <p className="text-sm text-faint">No tasks assigned to you</p>
          </div>
        ) : (
          <div className="divide-y divide-line-soft">
            {myTasks.slice(0, 8).map(task => {
              const Icon = STATUS_ICON[task.status] ?? CheckSquare
              return (
                <div key={task.id} className="px-5 py-3 flex items-center gap-3">
                  <div className={cn(
                    'h-2 w-2 rounded-full flex-shrink-0',
                    task.priority === 'urgent' ? 'bg-danger' : 'bg-accent/40'
                  )} />
                  <Icon className={cn('h-4 w-4 flex-shrink-0', STATUS_COLOR[task.status] ?? 'text-faint')} />
                  <p className="flex-1 text-sm text-ink truncate">{task.title}</p>
                  {task.priority === 'urgent' && (
                    <AlertCircle className="h-3.5 w-3.5 text-danger flex-shrink-0" />
                  )}
                  <span className={cn('text-xs font-medium flex-shrink-0', STATUS_COLOR[task.status] ?? 'text-faint')}>
                    {STATUS_LABEL[task.status]}
                  </span>
                  <span className="text-xs text-faint flex-shrink-0 ml-1">{task.days_open}d</span>
                </div>
              )
            })}
            {myTasks.length > 8 && (
              <div className="px-5 py-3 text-xs text-faint text-center">
                +{myTasks.length - 8} more tasks
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
