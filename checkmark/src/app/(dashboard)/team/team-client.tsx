'use client'

import { useState, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { TopBar } from '@/components/layout/top-bar'
import { AddMemberModal } from '@/components/modals/add-member-modal'
import { MemberDetailModal } from '@/components/modals/member-detail-modal'
import { ManagePositionsModal, getPositionColor, type Position } from '@/components/modals/manage-positions-modal'
import { getInitials, cn } from '@/lib/utils'
import { Plus, Star, Users, ChevronRight, Settings2, ShieldCheck } from 'lucide-react'
import { OriginButton } from '@/components/ui/origin-button'
import { ROLE_LEVEL, getPrimaryRole } from '@/lib/roles'

interface Member {
  id: string
  full_name: string
  role: string
  roles: string[]
  can_invite_members: boolean
  position: string | null
  department: string
  phone: string
  completion_rate: number
  performance_score: number
  flagged_for_bonus: boolean
}

interface TeamClientProps {
  members: Member[]
  positions: Position[]
  companyId: string
  isOwner: boolean
  canAddMembers: boolean
  currentUserLevel: number
  openAddMember?: boolean
}

const avatarColors = [
  'bg-accent/15 text-accent',
  'bg-purple-500/15 text-purple-300',
  'bg-sky-500/15 text-sky-300',
  'bg-emerald-500/15 text-emerald-300',
  'bg-rose-500/15 text-rose-300',
  'bg-amber-500/15 text-amber-300',
]

const ROLE_BADGE: Record<string, { label: string; className: string }> = {
  owner:          { label: 'Owner',          className: 'bg-violet-500/15 text-violet-300' },
  ceo:            { label: 'CEO',            className: 'bg-accent/15 text-accent' },
  senior_manager: { label: 'Sr. Manager',   className: 'bg-sky-500/15 text-sky-300' },
  manager:        { label: 'Manager',        className: 'bg-teal-500/15 text-teal-300' },
  worker:         { label: 'Worker',         className: 'bg-elevated text-muted' },
}

function MemberCard({ member, colorIndex, positions, onClick }: {
  member: Member; colorIndex: number; positions: Position[]; onClick: () => void
}) {
  const memberRoles = member.roles?.length ? member.roles : [member.role]
  const rate = member.completion_rate ?? 0
  const rateColor = rate >= 80 ? 'text-emerald-400' : rate >= 60 ? 'text-amber-400' : 'text-danger'

  return (
    <button
      onClick={onClick}
      className="group flex items-center gap-3 bg-surface border border-line-soft rounded-xl px-3.5 py-3 hover:border-line hover:scale-[1.02] transition-all duration-200 ease-out text-left active:scale-[0.99]"
    >
      <div className="relative flex-shrink-0">
        <div className={cn('flex h-11 w-11 items-center justify-center rounded-xl text-sm font-bold', avatarColors[colorIndex % avatarColors.length])}>
          {getInitials(member.full_name ?? 'U')}
        </div>
        {member.flagged_for_bonus && (
          <div className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 ring-2 ring-surface">
            <Star className="h-3 w-3 text-[#1a1400] fill-[#1a1400]" />
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <p className="font-semibold text-ink truncate">{member.full_name}</p>
          {member.can_invite_members && !memberRoles.includes('owner') && (
            <ShieldCheck className="h-3.5 w-3.5 text-amber-400 flex-shrink-0" />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1 mt-1">
          {memberRoles.map(r => {
            const badge = ROLE_BADGE[r]
            if (!badge) return null
            return (
              <span key={r} className={cn('text-[10px] font-semibold px-1.5 py-0.5 rounded-full', badge.className)}>
                {badge.label}
              </span>
            )
          })}
        </div>
      </div>

      <div className="flex items-center gap-3 flex-shrink-0">
        <div className="text-right">
          <p className={cn('text-sm font-bold tabular-nums', rateColor)}>{rate}%</p>
          <p className="text-[10px] text-faint">done {member.performance_score ?? 0}</p>
        </div>
        <ChevronRight className="h-4 w-4 text-faint group-hover:text-muted transition-colors" />
      </div>
    </button>
  )
}

export function TeamClient({
  members: initialMembers,
  positions: initialPositions,
  companyId,
  isOwner,
  canAddMembers,
  openAddMember,
}: TeamClientProps) {
  const router = useRouter()
  const [positions]                   = useState<Position[]>(initialPositions)
  const [posFilter, setPosFilter]     = useState<string>('all')
  const [showAddMember, setShowAddMember] = useState(openAddMember ?? false)

  useEffect(() => { if (openAddMember) setShowAddMember(true) }, [openAddMember])
  const [showManagePos, setShowManagePos] = useState(false)
  const [selectedMember, setSelectedMember] = useState<{ member: Member; index: number } | null>(null)

  // Stable avatar-color index per member (across whole team)
  const indexById = useMemo(() => {
    const m = new Map<string, number>()
    initialMembers.forEach((mem, i) => m.set(mem.id, i))
    return m
  }, [initialMembers])

  const managers = initialMembers.filter(m => {
    const primary = getPrimaryRole(m.roles?.length ? m.roles : [m.role])
    return (ROLE_LEVEL[primary] ?? 0) >= 3
  })

  const avgCompletion = initialMembers.length > 0
    ? Math.round(initialMembers.reduce((a, m) => a + (m.completion_rate ?? 0), 0) / initialMembers.length)
    : 0
  const bonusCount = initialMembers.filter(m => m.flagged_for_bonus).length

  // Build groups (by position) honoring the active filter
  const groups = useMemo(() => {
    const make = (key: string, name: string, color: ReturnType<typeof getPositionColor> | null, members: Member[]) =>
      ({ key, name, color, members })
    if (posFilter !== 'all') {
      const pos = positions.find(p => p.name === posFilter)
      const members = initialMembers.filter(m => (m.position ?? '') === posFilter)
      return [make('one', posFilter, pos ? getPositionColor(pos.color) : null, members)]
    }
    const result = positions.map(p =>
      make(p.id, p.name, getPositionColor(p.color), initialMembers.filter(m => m.position === p.name))
    )
    const unassigned = initialMembers.filter(m => !m.position)
    if (unassigned.length) result.push(make('unassigned', 'Unassigned', null, unassigned))
    return result.filter(g => g.members.length > 0)
  }, [posFilter, positions, initialMembers])

  const totalShown = groups.reduce((n, g) => n + g.members.length, 0)
  const handleSuccess = () => router.refresh()

  return (
    <div>
      <TopBar
        title="Team"
        subtitle={`${initialMembers.length} member${initialMembers.length !== 1 ? 's' : ''}`}
        action={
          canAddMembers ? (
            <OriginButton
              onClick={() => setShowAddMember(true)}
              className="hidden lg:flex px-4 h-9 rounded-xl text-sm font-medium"
            >
              <Plus className="h-4 w-4" /> Add Member
            </OriginButton>
          ) : undefined
        }
      />

      <div className="px-4 py-5 lg:px-6 space-y-4 max-w-5xl mx-auto">

        {/* Summary cards */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Total Members', value: initialMembers.length, tone: 'text-ink' },
            { label: 'Bonus Flagged', value: bonusCount,            tone: 'text-emerald-400' },
            { label: 'Avg Completion', value: `${avgCompletion}%`,  tone: 'text-ink' },
          ].map(s => (
            <div key={s.label} className="bg-surface rounded-2xl p-4 border border-line text-center hover:scale-[1.02] transition-transform duration-200 ease-out">
              <p className={cn('text-2xl font-bold', s.tone)}>{s.value}</p>
              <p className="text-xs text-faint mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Position filter + manage */}
        <div className="flex items-center gap-2">
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none flex-1">
            <button
              onClick={() => setPosFilter('all')}
              className={cn(
                'flex-shrink-0 px-3.5 h-9 rounded-xl text-sm font-medium transition-all duration-200 ease-out border hover:scale-[1.05]',
                posFilter === 'all' ? 'bg-elevated text-ink border-line' : 'bg-surface text-muted border-line-soft hover:text-ink'
              )}
            >
              All
            </button>
            {positions.map(pos => {
              const isActive = posFilter === pos.name
              const count = initialMembers.filter(m => (m.position ?? '') === pos.name).length
              return (
                <button
                  key={pos.id}
                  onClick={() => setPosFilter(pos.name)}
                  className={cn(
                    'flex-shrink-0 flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-sm font-medium transition-all duration-200 ease-out border hover:scale-[1.05]',
                    isActive ? 'bg-elevated text-ink border-line' : 'bg-surface text-muted border-line-soft hover:text-ink'
                  )}
                >
                  {pos.name}
                  <span className="text-xs text-faint tabular-nums">{count}</span>
                </button>
              )
            })}
          </div>
          {isOwner && (
            <OriginButton
              onClick={() => setShowManagePos(true)}
              className="flex-shrink-0 px-3.5 h-9 rounded-xl text-sm font-medium text-muted bg-surface border border-line-soft hover:text-ink"
              fillClassName="bg-black/50"
            >
              <Settings2 className="h-4 w-4" /> <span className="hidden sm:inline">Positions</span>
            </OriginButton>
          )}
        </div>

        {/* Grouped members */}
        {totalShown === 0 ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface border border-line mb-3">
              <Users className="h-6 w-6 text-faint" />
            </div>
            <p className="text-sm font-medium text-ink">
              {initialMembers.length === 0 ? 'No team members yet' : 'No members with this position'}
            </p>
            {initialMembers.length === 0 && canAddMembers && (
              <button onClick={() => setShowAddMember(true)} className="mt-4 text-sm text-accent font-medium hover:text-accent-hover">
                + Add team member
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {groups.map(group => (
              <div key={group.key} className="space-y-2">
                <div className="flex items-center gap-2 px-1">
                  <span className={cn('h-2 w-2 rounded-full', group.color ? group.color.bg : 'bg-faint')} />
                  <h2 className="text-sm font-semibold text-ink">{group.name}</h2>
                  <span className="text-xs text-faint tabular-nums">{group.members.length}</span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {group.members.map(member => (
                    <MemberCard
                      key={member.id}
                      member={member}
                      colorIndex={indexById.get(member.id) ?? 0}
                      positions={positions}
                      onClick={() => setSelectedMember({ member, index: indexById.get(member.id) ?? 0 })}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Mobile FAB */}
      {canAddMembers && (
        <button
          onClick={() => setShowAddMember(true)}
          className="lg:hidden fixed bottom-24 right-4 z-20 flex items-center justify-center h-14 w-14 rounded-full bg-accent text-white shadow-xl shadow-accent/30 hover:bg-accent-hover active:scale-95 transition-all"
        >
          <Plus className="h-6 w-6" />
        </button>
      )}

      {showAddMember && (
        <AddMemberModal
          managers={managers}
          positions={positions}
          isOwner={isOwner}
          onClose={() => setShowAddMember(false)}
          onSuccess={handleSuccess}
        />
      )}

      {showManagePos && (
        <ManagePositionsModal
          companyId={companyId}
          initialPositions={positions}
          onClose={() => setShowManagePos(false)}
          onUpdate={() => { handleSuccess() }}
        />
      )}

      {selectedMember && (
        <MemberDetailModal
          member={selectedMember.member}
          colorIndex={selectedMember.index}
          positions={positions}
          isOwner={isOwner}
          onClose={() => setSelectedMember(null)}
          onUpdate={handleSuccess}
        />
      )}
    </div>
  )
}
