'use client'

import { useState } from 'react'
import { TopBar } from '@/components/layout/top-bar'
import { SMApp } from './sm/sm-app'
import { cn } from '@/lib/utils'
import { Eye, ArrowRight } from 'lucide-react'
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

type PreviewRole = 'owner_ceo' | 'senior_manager' | 'manager' | 'worker'

const ROLES: { id: PreviewRole; label: string; color: string }[] = [
  { id: 'owner_ceo',       label: 'Owner / CEO',     color: 'bg-amber-500/15 text-amber-400 ring-amber-500/30' },
  { id: 'senior_manager',  label: 'Senior Manager',  color: 'bg-violet-500/15 text-violet-400 ring-violet-500/30' },
  { id: 'manager',         label: 'Manager',         color: 'bg-sky-500/15 text-sky-400 ring-sky-500/30' },
  { id: 'worker',          label: 'Worker',          color: 'bg-emerald-500/15 text-emerald-400 ring-emerald-500/30' },
]

function ComingSoon({ role }: { role: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-4">
      <div className="h-16 w-16 rounded-2xl bg-elevated flex items-center justify-center">
        <Eye className="h-7 w-7 text-faint" />
      </div>
      <div className="text-center">
        <h3 className="text-base font-semibold text-ink">{role} View</h3>
        <p className="text-sm text-faint mt-1">Coming soon — currently being designed</p>
      </div>
    </div>
  )
}

function OwnerNote() {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-4">
      <div className="h-16 w-16 rounded-2xl bg-accent/10 flex items-center justify-center">
        <ArrowRight className="h-7 w-7 text-accent" />
      </div>
      <div className="text-center">
        <h3 className="text-base font-semibold text-ink">Owner / CEO View</h3>
        <p className="text-sm text-faint mt-1 max-w-xs">
          This is the app you are currently using. Navigate normally using the sidebar.
        </p>
      </div>
    </div>
  )
}

export function PreviewClient({
  currentUser, companyId, teamMembers, positions, myTasks, teamTasks, initialNotes, notesReady
}: Props) {
  const [activeRole, setActiveRole] = useState<PreviewRole>('senior_manager')

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <TopBar
        title="App Previews"
        subtitle="Switch between role views to preview each experience"
      />

      {/* Role tab strip */}
      <div className="flex items-center gap-2 px-6 py-3 border-b border-line flex-shrink-0 overflow-x-auto scrollbar-none">
        {ROLES.map(r => (
          <button
            key={r.id}
            onClick={() => setActiveRole(r.id)}
            className={cn(
              'flex-shrink-0 px-4 h-8 rounded-xl text-xs font-semibold ring-1 transition-all',
              activeRole === r.id
                ? r.color
                : 'bg-transparent text-faint ring-line hover:text-muted hover:ring-line-soft'
            )}
          >
            {r.label}
          </button>
        ))}
      </div>

      {/* Preview body */}
      <div className="flex-1 overflow-hidden">
        {activeRole === 'owner_ceo' && <OwnerNote />}
        {activeRole === 'senior_manager' && (
          <SMApp
            currentUser={currentUser}
            companyId={companyId}
            teamMembers={teamMembers}
            positions={positions}
            myTasks={myTasks}
            teamTasks={teamTasks}
            initialNotes={initialNotes}
            notesReady={notesReady}
          />
        )}
        {activeRole === 'manager' && <ComingSoon role="Manager" />}
        {activeRole === 'worker' && <ComingSoon role="Worker" />}
      </div>
    </div>
  )
}
