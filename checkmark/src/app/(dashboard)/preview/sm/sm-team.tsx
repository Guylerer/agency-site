'use client'

import { useState, useMemo } from 'react'
import { cn, getInitials } from '@/lib/utils'
import { Search, Users } from 'lucide-react'

interface TeamMember { id: string; full_name: string; role: string }

interface Props {
  teamMembers: TeamMember[]
  currentUserId: string
}

const ROLE_LABEL: Record<string, string> = {
  senior_manager: 'Senior Manager',
  manager: 'Manager',
  worker: 'Worker',
}

const ROLE_COLOR: Record<string, string> = {
  senior_manager: 'bg-violet-500/15 text-violet-400',
  manager:        'bg-sky-500/15 text-sky-400',
  worker:         'bg-emerald-500/15 text-emerald-400',
}

const ROLE_ORDER: Record<string, number> = { senior_manager: 0, manager: 1, worker: 2 }

export function SMTeam({ teamMembers, currentUserId }: Props) {
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<string | null>(null)

  const filtered = useMemo(() => {
    let m = [...teamMembers].sort((a, b) =>
      (ROLE_ORDER[a.role] ?? 9) - (ROLE_ORDER[b.role] ?? 9) || a.full_name.localeCompare(b.full_name)
    )
    if (roleFilter) m = m.filter(member => member.role === roleFilter)
    if (search.trim()) {
      const q = search.toLowerCase()
      m = m.filter(member =>
        member.full_name.toLowerCase().includes(q) ||
        member.role.toLowerCase().includes(q)
      )
    }
    return m
  }, [teamMembers, roleFilter, search])

  const counts = {
    senior_manager: teamMembers.filter(m => m.role === 'senior_manager').length,
    manager:        teamMembers.filter(m => m.role === 'manager').length,
    worker:         teamMembers.filter(m => m.role === 'worker').length,
  }

  return (
    <div className="flex flex-col h-full overflow-hidden pb-16 lg:pb-0">
      {/* Header */}
      <div className="px-6 pt-6 pb-4 flex-shrink-0 space-y-4">
        <div>
          <h1 className="text-xl font-bold text-ink">Team</h1>
          <p className="text-sm text-faint mt-0.5">
            {teamMembers.length} members · same rank and below
          </p>
        </div>

        {/* Role filter */}
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => setRoleFilter(null)}
            className={cn(
              'px-3 h-7 rounded-full text-xs font-medium transition-colors',
              roleFilter === null ? 'bg-accent text-white' : 'bg-elevated text-muted hover:text-ink'
            )}
          >
            All ({teamMembers.length})
          </button>
          {(['senior_manager', 'manager', 'worker'] as const).map(r => (
            <button
              key={r}
              onClick={() => setRoleFilter(roleFilter === r ? null : r)}
              className={cn(
                'px-3 h-7 rounded-full text-xs font-medium transition-colors',
                roleFilter === r ? 'bg-accent text-white' : 'bg-elevated text-muted hover:text-ink'
              )}
            >
              {ROLE_LABEL[r]} ({counts[r]})
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-faint" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by name or role..."
            className="w-full h-9 pl-9 pr-3 rounded-xl bg-input border border-line text-sm text-ink placeholder:text-faint outline-none focus:border-accent/50 transition-colors"
          />
        </div>
      </div>

      {/* Members grid */}
      <div className="flex-1 overflow-y-auto px-6 pb-4">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3">
            <Users className="h-10 w-10 text-faint" />
            <p className="text-sm text-faint">No team members found</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filtered.map(member => (
              <div
                key={member.id}
                className="bg-surface border border-line rounded-2xl p-4 flex items-center gap-3"
              >
                <div className="h-10 w-10 rounded-full bg-accent/20 text-accent text-sm font-bold flex items-center justify-center flex-shrink-0">
                  {getInitials(member.full_name)}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink truncate">{member.full_name}</p>
                  <span className={cn(
                    'mt-1 inline-flex px-2 h-5 rounded-full text-[10px] font-semibold items-center',
                    ROLE_COLOR[member.role] ?? 'bg-elevated text-muted'
                  )}>
                    {ROLE_LABEL[member.role] ?? member.role}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
