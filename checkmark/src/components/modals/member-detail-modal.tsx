'use client'

import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { createClient } from '@/lib/supabase-browser'
import { updateTeamMember } from '@/app/actions/team'
import { StatusBadge } from '@/components/ui/badge'
import { TaskStatus } from '@/types'
import { getInitials, cn } from '@/lib/utils'
import { getPositionColor, type Position } from '@/components/modals/manage-positions-modal'
import { ASSIGNABLE_ROLES } from '@/lib/roles'
import {
  X, Phone, TrendingUp, Star, CheckCircle2,
  Clock, ClipboardList, Loader2, Pencil, ArrowLeft, Check, ShieldCheck,
} from 'lucide-react'

interface Member {
  id: string
  full_name: string
  role: string
  roles: string[]
  can_invite_members: boolean
  position?: string | null
  department: string
  phone: string
  completion_rate: number
  performance_score: number
  flagged_for_bonus: boolean
}

interface Task {
  id: string
  title: string
  status: number
  checklist_type: string
  department: string
  due_date?: string | null
  priority?: string | null
  created_at: string
}

const avatarColors = [
  'bg-accent/15 text-accent',
  'bg-purple-100 text-purple-700',
  'bg-sky-100 text-sky-700',
  'bg-emerald-500/15 text-emerald-300',
  'bg-rose-100 text-rose-700',
  'bg-amber-500/15 text-amber-300',
]

const ROLE_BADGE: Record<string, { label: string; className: string }> = {
  owner:          { label: 'Owner',        className: 'bg-violet-100 text-violet-700' },
  ceo:            { label: 'CEO',          className: 'bg-accent/15 text-accent' },
  senior_manager: { label: 'Sr. Manager', className: 'bg-sky-100 text-sky-700' },
  manager:        { label: 'Manager',      className: 'bg-teal-100 text-teal-700' },
  worker:         { label: 'Worker',       className: 'bg-elevated text-muted' },
}

const priorityColors: Record<string, string> = {
  low:    'text-muted bg-elevated',
  medium: 'text-amber-400 bg-amber-500/10',
  urgent: 'text-danger bg-danger/10',
}

interface MemberDetailModalProps {
  member: Member
  colorIndex: number
  positions?: Position[]
  isOwner?: boolean
  onClose: () => void
  onUpdate?: () => void
}

export function MemberDetailModal({
  member,
  colorIndex,
  positions = [],
  isOwner = false,
  onClose,
  onUpdate,
}: MemberDetailModalProps) {
  const [mounted, setMounted]   = useState(false)
  const [tasks, setTasks]       = useState<Task[]>([])
  const [loading, setLoading]   = useState(true)
  const [tab, setTab]           = useState<'active' | 'done'>('active')
  const [mode, setMode]         = useState<'view' | 'edit'>('view')

  const [editName, setEditName]       = useState(member.full_name ?? '')
  const [editPhone, setEditPhone]     = useState(member.phone ?? '')
  const [editDept, setEditDept]       = useState(member.department ?? '')
  const [editPos, setEditPos]         = useState<string>(member.position ?? '')
  const [editRoles, setEditRoles]     = useState<string[]>(
    member.roles?.length ? member.roles : [member.role ?? 'worker']
  )
  const [editCanInvite, setEditCanInvite] = useState(member.can_invite_members ?? false)
  const [saving, setSaving]           = useState(false)
  const [saveError, setSaveError]     = useState('')

  const [localMember, setLocalMember] = useState(member)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    const fetchTasks = async () => {
      const supabase = createClient()
      const { data } = await supabase
        .from('tasks')
        .select('id, title, status, checklist_type, department, due_date, priority, created_at')
        .eq('assignee_id', member.id)
        .order('created_at', { ascending: false })
      setTasks(data ?? [])
      setLoading(false)
    }
    fetchTasks()
  }, [member.id])

  const activeTasks   = tasks.filter(t => t.status !== 1)
  const doneTasks     = tasks.filter(t => t.status === 1)
  const awaitingCount = tasks.filter(t => t.status === 2).length
  const displayed     = tab === 'active' ? activeTasks : doneTasks
  const avatarColor   = avatarColors[colorIndex % avatarColors.length]

  const openEdit = () => {
    setEditName(localMember.full_name ?? '')
    setEditPhone(localMember.phone ?? '')
    setEditDept(localMember.department ?? '')
    setEditPos(localMember.position ?? '')
    setEditRoles(localMember.roles?.length ? localMember.roles : [localMember.role ?? 'worker'])
    setEditCanInvite(localMember.can_invite_members ?? false)
    setSaveError('')
    setMode('edit')
  }

  const toggleRole = (value: string) => {
    setEditRoles(prev =>
      prev.includes(value) ? prev.filter(r => r !== value) : [...prev, value]
    )
  }

  const handleSave = async () => {
    if (!editName.trim()) { setSaveError('Name is required'); return }
    if (isOwner && !editRoles.length) { setSaveError('Select at least one access level'); return }
    setSaving(true)
    setSaveError('')
    try {
      await updateTeamMember({
        memberId: member.id,
        full_name: editName,
        phone: editPhone,
        department: editDept,
        position: editPos || null,
        ...(isOwner ? { roles: editRoles, can_invite_members: editCanInvite } : {}),
      })
      setLocalMember(prev => ({
        ...prev,
        full_name:  editName.trim(),
        phone:      editPhone.trim(),
        department: editDept.trim(),
        position:   editPos || null,
        ...(isOwner ? { roles: editRoles, can_invite_members: editCanInvite } : {}),
      }))
      setMode('view')
      onUpdate?.()
    } catch (e: unknown) {
      setSaveError(e instanceof Error ? e.message : 'Failed to save')
    } finally {
      setSaving(false)
    }
  }

  if (!mounted) return null

  const memberRoles = localMember.roles?.length ? localMember.roles : [localMember.role]
  const isOwnerMember = memberRoles.includes('owner')

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full sm:max-w-md bg-surface sm:rounded-3xl rounded-t-3xl shadow-2xl flex flex-col" style={{ maxHeight: '90svh' }}>

        <div className="flex-shrink-0 flex justify-center pt-3 sm:hidden">
          <div className="w-10 h-1 rounded-full bg-elevated" />
        </div>

        {/* ── EDIT MODE ── */}
        {mode === 'edit' ? (
          <>
            <div className="flex-shrink-0 flex items-center gap-3 px-6 py-4 border-b border-line-soft">
              <button onClick={() => setMode('view')} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-elevated transition-colors">
                <ArrowLeft className="h-4 w-4 text-muted" />
              </button>
              <div className="flex-1">
                <p className="text-sm font-bold text-ink">Edit profile</p>
                <p className="text-xs text-faint">{localMember.full_name}</p>
              </div>
              <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-elevated transition-colors">
                <X className="h-4 w-4 text-muted" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 px-6 py-5 space-y-5">
              {/* Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted uppercase tracking-wide">Full name</label>
                <input
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  placeholder="Full name"
                  className="w-full rounded-xl border border-line px-4 py-3 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all"
                />
              </div>

              {/* Phone */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted uppercase tracking-wide">Phone</label>
                <input
                  value={editPhone}
                  onChange={e => setEditPhone(e.target.value)}
                  placeholder="+972 50 000 0000"
                  type="tel"
                  className="w-full rounded-xl border border-line px-4 py-3 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all"
                />
              </div>

              {/* Department */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted uppercase tracking-wide">Department</label>
                <input
                  value={editDept}
                  onChange={e => setEditDept(e.target.value)}
                  placeholder="e.g. Operations"
                  className="w-full rounded-xl border border-line px-4 py-3 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all"
                />
              </div>

              {/* Position */}
              {positions.length > 0 && (
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-muted uppercase tracking-wide">Position</label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setEditPos('')}
                      className={cn(
                        'flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border-2 transition-all',
                        !editPos ? 'bg-elevated text-white border-line' : 'bg-surface text-faint border-line hover:border-line'
                      )}
                    >
                      {!editPos && <Check className="h-3 w-3" />}
                      No position
                    </button>
                    {positions.map(pos => {
                      const c = getPositionColor(pos.color)
                      const isActive = editPos === pos.name
                      return (
                        <button
                          key={pos.id}
                          type="button"
                          onClick={() => setEditPos(pos.name)}
                          className={cn(
                            'flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border-2 transition-all',
                            isActive ? `${c.light} border-current` : 'bg-surface text-muted border-line hover:border-line'
                          )}
                        >
                          {isActive && <Check className="h-3 w-3" />}
                          {pos.name}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Access levels — owner only, not editable for owner-member */}
              {isOwner && !isOwnerMember && (
                <div className="space-y-2">
                  <div>
                    <label className="text-xs font-semibold text-muted uppercase tracking-wide">Access level</label>
                    <p className="text-[11px] text-faint mt-0.5">Select one or more — combined permissions apply</p>
                  </div>
                  <div className="space-y-2">
                    {ASSIGNABLE_ROLES.map(r => {
                      const active = editRoles.includes(r.value)
                      return (
                        <button
                          key={r.value}
                          type="button"
                          onClick={() => toggleRole(r.value)}
                          className={cn(
                            'w-full flex items-center justify-between px-4 py-3 rounded-xl border-2 transition-all text-left',
                            active ? 'border-accent bg-accent/10' : 'border-line bg-surface hover:border-line'
                          )}
                        >
                          <p className={cn('text-sm font-semibold', active ? 'text-accent' : 'text-ink')}>{r.label}</p>
                          <div className={cn(
                            'flex h-5 w-5 items-center justify-center rounded-md border-2 flex-shrink-0',
                            active ? 'border-accent bg-accent' : 'border-line'
                          )}>
                            {active && <Check className="h-3 w-3 text-white" />}
                          </div>
                        </button>
                      )
                    })}
                  </div>

                  {/* Can invite members toggle */}
                  <button
                    type="button"
                    onClick={() => setEditCanInvite(v => !v)}
                    className={cn(
                      'w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all mt-1',
                      editCanInvite ? 'border-amber-400 bg-amber-500/10' : 'border-line bg-surface hover:border-line'
                    )}
                  >
                    <ShieldCheck className={cn('h-5 w-5 flex-shrink-0', editCanInvite ? 'text-amber-400' : 'text-faint')} />
                    <div className="flex-1 text-left">
                      <p className={cn('text-sm font-semibold', editCanInvite ? 'text-amber-300' : 'text-muted')}>
                        Can invite team members
                      </p>
                      <p className="text-[11px] text-faint">Allow this person to add new members</p>
                    </div>
                    <div className={cn(
                      'flex h-5 w-5 items-center justify-center rounded-md border-2 flex-shrink-0',
                      editCanInvite ? 'border-amber-500 bg-amber-500' : 'border-line'
                    )}>
                      {editCanInvite && <Check className="h-3 w-3 text-white" />}
                    </div>
                  </button>
                </div>
              )}

              {saveError && (
                <div className="rounded-xl bg-danger/10 border border-danger/25 px-4 py-3">
                  <p className="text-sm text-danger">{saveError}</p>
                </div>
              )}
            </div>

            <div className="flex-shrink-0 flex gap-3 px-6 py-4 border-t border-line-soft">
              <button
                onClick={() => setMode('view')}
                className="flex-1 py-3 rounded-xl text-sm font-medium text-muted bg-elevated hover:bg-elevated transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent-hover disabled:opacity-60 transition-colors"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save changes
              </button>
            </div>
          </>
        ) : (
          <>
            {/* ── VIEW MODE ── */}
            <div className="flex-shrink-0 px-6 pt-5 pb-4 border-b border-line-soft">
              <div className="flex items-start gap-4">
                <div className="relative flex-shrink-0">
                  <div className={`flex h-14 w-14 items-center justify-center rounded-2xl text-base font-bold ${avatarColor}`}>
                    {getInitials(localMember.full_name ?? 'U')}
                  </div>
                  {localMember.flagged_for_bonus && (
                    <div className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 ring-2 ring-white">
                      <Star className="h-3 w-3 text-white fill-white" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h2 className="text-lg font-bold text-ink leading-tight">{localMember.full_name}</h2>
                    {localMember.can_invite_members && !isOwnerMember && (
                      <ShieldCheck className="h-4 w-4 text-amber-400" />
                    )}
                  </div>
                  {/* Role badges */}
                  <div className="flex flex-wrap gap-1 mt-1">
                    {memberRoles.map(r => {
                      const badge = ROLE_BADGE[r]
                      if (!badge) return null
                      return (
                        <span key={r} className={cn('text-[11px] font-semibold px-2 py-0.5 rounded-full', badge.className)}>
                          {badge.label}
                        </span>
                      )
                    })}
                  </div>
                  {localMember.position ? (
                    <span className={cn(
                      'inline-block mt-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full',
                      getPositionColor(positions.find(p => p.name === localMember.position)?.color ?? 'indigo').light
                    )}>
                      {localMember.position}
                    </span>
                  ) : null}
                  {localMember.department && (
                    <p className="text-xs text-faint mt-1">{localMember.department}</p>
                  )}
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button onClick={openEdit} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-elevated text-faint hover:text-muted transition-colors" title="Edit profile">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-elevated transition-colors">
                    <X className="h-4 w-4 text-muted" />
                  </button>
                </div>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-3 mt-4">
                <div className="rounded-xl bg-elevated px-3 py-2.5 text-center">
                  <p className={`text-lg font-bold ${(localMember.completion_rate ?? 0) >= 80 ? 'text-emerald-400' : (localMember.completion_rate ?? 0) >= 60 ? 'text-amber-400' : 'text-danger'}`}>
                    {localMember.completion_rate ?? 0}%
                  </p>
                  <p className="text-[10px] text-faint mt-0.5">Completion</p>
                </div>
                <div className="rounded-xl bg-elevated px-3 py-2.5 text-center">
                  <p className="text-lg font-bold text-ink">{localMember.performance_score ?? 0}</p>
                  <p className="text-[10px] text-faint mt-0.5">Tasks done</p>
                </div>
                <div className="rounded-xl bg-elevated px-3 py-2.5 text-center">
                  <p className="text-lg font-bold text-accent">{tasks.length}</p>
                  <p className="text-[10px] text-faint mt-0.5">Total tasks</p>
                </div>
              </div>

              {/* Phone + bonus chips */}
              <div className="flex items-center gap-3 mt-3 flex-wrap">
                {localMember.phone && (
                  <a href={`tel:${localMember.phone}`} className="flex items-center gap-1.5 text-sm text-muted hover:text-accent transition-colors">
                    <Phone className="h-3.5 w-3.5" />
                    {localMember.phone}
                  </a>
                )}
                {localMember.flagged_for_bonus && (
                  <span className="flex items-center gap-1 text-xs text-amber-400 font-medium bg-amber-500/10 px-2.5 py-1 rounded-full">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> Flagged for bonus
                  </span>
                )}
                {awaitingCount > 0 && (
                  <span className="flex items-center gap-1 text-xs text-amber-300 font-medium bg-amber-500/10 px-2.5 py-1 rounded-full">
                    <Clock className="h-3 w-3" /> {awaitingCount} awaiting approval
                  </span>
                )}
              </div>
            </div>

            {/* Tabs */}
            <div className="flex-shrink-0 flex border-b border-line-soft px-6">
              <button
                onClick={() => setTab('active')}
                className={`flex items-center gap-1.5 px-1 py-3 text-sm font-medium border-b-2 transition-colors mr-6 ${tab === 'active' ? 'border-accent text-accent' : 'border-transparent text-faint hover:text-muted'}`}
              >
                <ClipboardList className="h-3.5 w-3.5" />
                Active
                {activeTasks.length > 0 && (
                  <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${tab === 'active' ? 'bg-accent/15 text-accent' : 'bg-elevated text-muted'}`}>
                    {activeTasks.length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setTab('done')}
                className={`flex items-center gap-1.5 px-1 py-3 text-sm font-medium border-b-2 transition-colors ${tab === 'done' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-faint hover:text-muted'}`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Completed
                {doneTasks.length > 0 && (
                  <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${tab === 'done' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-elevated text-muted'}`}>
                    {doneTasks.length}
                  </span>
                )}
              </button>
            </div>

            {/* Task list */}
            <div className="overflow-y-auto flex-1">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-5 w-5 text-accent animate-spin" />
                </div>
              ) : displayed.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center px-6">
                  {tab === 'active' ? (
                    <>
                      <CheckCircle2 className="h-8 w-8 text-emerald-300 mb-2" />
                      <p className="text-sm font-medium text-muted">No active tasks</p>
                      <p className="text-xs text-faint mt-1">All caught up!</p>
                    </>
                  ) : (
                    <>
                      <ClipboardList className="h-8 w-8 text-faint mb-2" />
                      <p className="text-sm font-medium text-muted">No completed tasks yet</p>
                    </>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-line-soft">
                  {displayed.map(task => (
                    <div key={task.id} className="flex items-start gap-3 px-6 py-3.5 hover:bg-elevated transition-colors">
                      <StatusBadge status={task.status as TaskStatus} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-ink leading-snug truncate">{task.title}</p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className="text-xs text-faint capitalize">{task.checklist_type}</span>
                          {task.department && task.department !== 'General' && (
                            <span className="text-xs text-faint">· {task.department}</span>
                          )}
                          {task.due_date && (
                            <span className="flex items-center gap-0.5 text-xs text-faint">
                              <Clock className="h-3 w-3" />
                              {new Date(task.due_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                            </span>
                          )}
                        </div>
                      </div>
                      {task.priority && task.priority !== 'medium' && (
                        <span className={`flex-shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize ${priorityColors[task.priority] ?? ''}`}>
                          {task.priority}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer progress bar */}
            <div className="flex-shrink-0 px-6 py-4 border-t border-line-soft">
              <div className="flex items-center justify-between text-xs text-muted mb-1.5">
                <span className="flex items-center gap-1"><TrendingUp className="h-3 w-3" /> Overall progress</span>
                <span className="font-semibold text-ink">{doneTasks.length}/{tasks.length} tasks</span>
              </div>
              <div className="h-2 w-full rounded-full bg-elevated overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: tasks.length > 0 ? `${Math.round((doneTasks.length / tasks.length) * 100)}%` : '0%' }}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  )
}
