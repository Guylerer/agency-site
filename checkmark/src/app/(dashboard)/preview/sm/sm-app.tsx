'use client'

import { useState } from 'react'
import { LayoutDashboard, CheckSquare, Users, CalendarDays, FileText } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SMDashboard } from './sm-dashboard'
import { SMTasks } from './sm-tasks'
import { SMTeam } from './sm-team'
import { SMCalendar } from './sm-calendar'
import { SMNotes } from './sm-notes'
import type { Note } from '@/app/actions/notes'

interface TeamMember { id: string; full_name: string; role: string; department?: string; position?: string | null }
interface Position { id: string; name: string; color: string; access_level: number; order_index: number }
interface Task {
  id: string; title: string; description?: string | null
  status: number; priority: string; due_date: string | null
  created_at: string; days_open: number; assignee_id: string
  assignee_name?: string; assignee_role?: string
}

interface Props {
  currentUser: { id: string; full_name: string; role: string }
  companyId: string
  teamMembers: TeamMember[]
  positions: Position[]
  myTasks: Task[]
  teamTasks: Task[]
  initialNotes: Note[]
  notesReady: boolean
}

type Section = 'dashboard' | 'tasks' | 'team' | 'calendar' | 'notes'

const NAV: { id: Section; label: string; icon: React.ElementType }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'tasks',     label: 'Tasks',     icon: CheckSquare },
  { id: 'team',      label: 'Team',      icon: Users },
  { id: 'calendar',  label: 'Calendar',  icon: CalendarDays },
  { id: 'notes',     label: 'Notes',     icon: FileText },
]

export function SMApp({ currentUser, companyId, teamMembers, positions, myTasks, teamTasks, initialNotes, notesReady }: Props) {
  const [section, setSection] = useState<Section>('dashboard')

  return (
    <div className="flex h-full overflow-hidden">
      {/* Mini sidebar */}
      <aside className="hidden lg:flex flex-col w-52 border-r border-line bg-surface flex-shrink-0">
        {/* Mini logo */}
        <div className="flex items-center gap-2 px-4 h-14 border-b border-line-soft">
          <div className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-violet-500/20">
            <span className="text-violet-400 text-xs font-bold">SM</span>
          </div>
          <span className="text-sm font-semibold text-ink">Senior Manager</span>
        </div>

        <nav className="flex-1 px-2 py-4 space-y-0.5">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setSection(id)}
              className={cn(
                'group relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
                section === id
                  ? 'bg-elevated text-ink'
                  : 'text-muted hover:text-ink hover:bg-elevated/50'
              )}
            >
              {section === id && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-[3px] rounded-full bg-violet-500" />
              )}
              <Icon className={cn('h-[17px] w-[17px] flex-shrink-0', section === id ? 'text-violet-400' : 'text-faint group-hover:text-muted')} />
              {label}
            </button>
          ))}
        </nav>
      </aside>

      {/* Mobile bottom nav */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-surface/90 backdrop-blur-xl border-t border-line pb-safe">
        <div className="flex items-stretch px-1">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setSection(id)} className="flex flex-1 flex-col items-center gap-1 py-2">
              <div className={cn('flex items-center justify-center h-7 w-10 rounded-xl', section === id ? 'bg-violet-500/15' : '')}>
                <Icon className={cn('h-5 w-5', section === id ? 'text-violet-400' : 'text-faint')} />
              </div>
              <span className={cn('text-[9px] font-medium', section === id ? 'text-ink' : 'text-faint')}>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Content area */}
      <main className="flex-1 overflow-y-auto">
        {section === 'dashboard' && (
          <SMDashboard
            currentUser={currentUser}
            companyId={companyId}
            teamMembers={teamMembers}
            positions={positions}
            myTasks={myTasks}
          />
        )}
        {section === 'tasks' && (
          <SMTasks tasks={teamTasks} teamMembers={teamMembers} />
        )}
        {section === 'team' && (
          <SMTeam teamMembers={teamMembers} currentUserId={currentUser.id} />
        )}
        {section === 'calendar' && (
          <SMCalendar myTasks={myTasks} />
        )}
        {section === 'notes' && (
          <SMNotes initialNotes={initialNotes} notesReady={notesReady} />
        )}
      </main>
    </div>
  )
}
