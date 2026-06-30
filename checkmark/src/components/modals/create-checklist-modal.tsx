'use client'

import { useState, useEffect, useMemo, useTransition } from 'react'
import { createPortal } from 'react-dom'
import { publishChecklist, saveDraftChecklist } from '@/app/actions/checklists'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { X, ListChecks, RefreshCw, Users, User, Check, Send, Save } from 'lucide-react'
import { OriginButton } from '@/components/ui/origin-button'
import { cn, getRoleLabel, getInitials } from '@/lib/utils'
import { getPositionColor } from '@/components/modals/manage-positions-modal'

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

interface CreateChecklistModalProps {
  companyId: string
  currentUserId: string
  teamMembers?: TeamMember[]
  positions?: Position[]
  initialType?: string
  onClose: () => void
  onSuccess: () => void
  onDraftSaved?: () => void
}

const types = ['daily', 'weekly', 'monthly', 'quarterly'] as const

const typeStyles: Record<string, string> = {
  daily:     'bg-blue-600 text-white border-blue-600',
  weekly:    'bg-accent text-white border-accent',
  monthly:   'bg-purple-600 text-white border-purple-600',
  quarterly: 'bg-rose-600 text-white border-rose-600',
}

const priorities = [
  { value: 'low',    label: 'Low',    active: 'bg-elevated text-white border-line',              inactive: 'text-muted border-line' },
  { value: 'medium', label: 'Medium', active: 'bg-amber-500 text-white border-amber-500',        inactive: 'text-amber-400 border-amber-500/30' },
  { value: 'urgent', label: 'Urgent', active: 'bg-[#E5484D] text-white border-red-600',          inactive: 'text-danger border-danger/25' },
]

const roleOrder = ['owner', 'senior_manager', 'field_manager', 'worker']

const roleColors: Record<string, { bg: string; text: string; avatarBg: string }> = {
  owner:          { bg: 'bg-violet-50',       text: 'text-violet-700',  avatarBg: 'bg-violet-100' },
  senior_manager: { bg: 'bg-sky-500/10',      text: 'text-sky-300',     avatarBg: 'bg-blue-100' },
  field_manager:  { bg: 'bg-accent/10',       text: 'text-accent',      avatarBg: 'bg-accent/15' },
  worker:         { bg: 'bg-emerald-500/10',  text: 'text-emerald-300', avatarBg: 'bg-emerald-500/15' },
}

const inputCls = 'w-full rounded-xl border border-line bg-input px-4 py-3 text-sm text-ink placeholder:text-faint outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all'
const dateCls  = `${inputCls} cursor-pointer`

export function CreateChecklistModal({
  companyId,
  currentUserId,
  teamMembers = [],
  positions = [],
  initialType = 'daily',
  onClose,
  onSuccess,
  onDraftSaved,
}: CreateChecklistModalProps) {
  const [mounted, setMounted]           = useState(false)
  const [name, setName]                 = useState('')
  const [description, setDescription]   = useState('')
  const [type, setType]                 = useState(initialType)
  const [department, setDepartment]     = useState('')
  const [priority, setPriority]         = useState('medium')
  const [assignMode, setAssignMode]     = useState<'group' | 'individual'>('group')
  const [assignedRole, setAssignedRole] = useState('')
  const [assigneeIds, setAssigneeIds]   = useState<Set<string>>(new Set())
  const [startDate, setStartDate]       = useState('')
  const [endDate, setEndDate]           = useState('')
  const [dueDate, setDueDate]           = useState('')
  const [repeatable, setRepeatable]     = useState(false)
  const [loading, setLoading]           = useState<'draft' | 'send' | null>(null)
  const [error, setError]               = useState('')

  useEffect(() => { setMounted(true) }, [])

  const usePositionGroups = positions.length > 0

  const positionGroups = useMemo(() => {
    if (!usePositionGroups) return []
    const groups: Record<string, TeamMember[]> = {}
    for (const m of teamMembers) {
      const key = m.position ?? '__none__'
      if (!groups[key]) groups[key] = []
      groups[key].push(m)
    }
    const result = positions
      .filter(p => groups[p.name]?.length > 0)
      .map(p => ({ key: p.name, label: p.name, color: p.color, members: groups[p.name] }))
    if (groups['__none__']?.length > 0) {
      result.push({ key: '__none__', label: 'No position', color: 'slate', members: groups['__none__'] })
    }
    return result
  }, [teamMembers, positions, usePositionGroups])

  const roleGroups = useMemo(() => {
    if (usePositionGroups) return []
    const groups: Record<string, TeamMember[]> = {}
    for (const m of teamMembers) {
      if (!groups[m.role]) groups[m.role] = []
      groups[m.role].push(m)
    }
    return roleOrder
      .filter(r => groups[r]?.length > 0)
      .map(r => ({ role: r, members: groups[r] }))
  }, [teamMembers, usePositionGroups])

  const toggleMember = (id: string) => {
    setAssigneeIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const [isPending, startTransition] = useTransition()

  const handleSave = (publish: boolean) => {
    if (!name.trim()) { setError('Checklist name is required'); return }
    setLoading(publish ? 'send' : 'draft')
    setError('')

    startTransition(async () => {
      try {
        const payload = {
          name: name.trim(),
          description: description.trim() || null,
          type,
          department: department.trim() || 'General',
          priority,
          assignMode,
          assigneeIds: [...assigneeIds],
          assignedRole: assignedRole || null,
          startDate: startDate || null,
          endDate: endDate || null,
          dueDate: dueDate || null,
          repeatable,
          companyId,
          usePositionGroups,
        }
        if (publish) {
          await publishChecklist(payload)
          onSuccess()
        } else {
          await saveDraftChecklist(payload)
          if (onDraftSaved) onDraftSaved()
        }
        onClose()
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Something went wrong')
        setLoading(null)
      }
    })
  }

  if (!mounted) return null

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      <div
        className="relative w-full sm:max-w-md bg-surface rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        style={{ maxHeight: 'calc(100vh - 48px)' }}
      >
        {/* Header */}
        <div className="flex-shrink-0 flex items-center justify-between px-6 py-4 border-b border-line-soft">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10">
              <ListChecks className="h-5 w-5 text-accent" />
            </div>
            <h2 className="text-base font-bold text-ink">New Checklist</h2>
          </div>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-elevated transition-colors">
            <X className="h-4 w-4 text-muted" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 px-6 py-5 space-y-4">

          <Input
            label="Checklist name"
            placeholder="e.g. Morning Safety Inspection"
            value={name}
            onChange={e => { setName(e.target.value); setError('') }}
          />

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-ink">
              Description <span className="text-faint font-normal">(optional)</span>
            </label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="What is this checklist for?"
              rows={2}
              className={cn(inputCls, 'resize-none')}
            />
          </div>

          {/* Frequency */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-ink">Frequency</label>
            <div className="grid grid-cols-4 gap-2">
              {types.map(t => (
                <button key={t} type="button" onClick={() => setType(t)}
                  className={cn('py-2 rounded-xl text-xs font-medium border capitalize transition-all hover:scale-[1.04]',
                    type === t ? typeStyles[t] : 'bg-input text-muted border-line hover:border-line'
                  )}
                >{t}</button>
              ))}
            </div>
          </div>

          {/* Priority */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-ink">Priority</label>
            <div className="grid grid-cols-3 gap-2">
              {priorities.map(p => (
                <button key={p.value} type="button" onClick={() => setPriority(p.value)}
                  className={cn('py-2.5 rounded-xl text-sm font-semibold border capitalize transition-all hover:scale-[1.04]',
                    priority === p.value ? p.active : `bg-input ${p.inactive} hover:border-line`
                  )}
                >{p.label}</button>
              ))}
            </div>
          </div>

          {/* Assign to */}
          {teamMembers.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-ink">Assign to</label>
                {(assignedRole || assigneeIds.size > 0) && (
                  <button onClick={() => { setAssignedRole(''); setAssigneeIds(new Set()) }}
                    className="text-xs text-faint hover:text-muted transition-colors">
                    Clear
                  </button>
                )}
              </div>

              {/* Group / Individual toggle */}
              <div className="flex gap-1 p-1 bg-elevated rounded-xl">
                <button
                  type="button"
                  onClick={() => { setAssignMode('group'); setAssigneeIds(new Set()) }}
                  className={cn(
                    'flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all hover:scale-[1.03]',
                    assignMode === 'group' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
                  )}
                >
                  <Users className="h-3.5 w-3.5" /> Group
                </button>
                <button
                  type="button"
                  onClick={() => { setAssignMode('individual'); setAssignedRole('') }}
                  className={cn(
                    'flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all',
                    assignMode === 'individual' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
                  )}
                >
                  <User className="h-3.5 w-3.5" /> Members
                </button>
              </div>

              {/* Group — position or role cards */}
              {assignMode === 'group' && (
                <div className="space-y-2">
                  {usePositionGroups
                    ? positionGroups.map(({ key, label, color, members }) => {
                        const posColor = getPositionColor(color)
                        const isSelected = assignedRole === key
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setAssignedRole(isSelected ? '' : key)}
                            className={cn(
                              'w-full flex items-center gap-3 px-4 py-3 rounded-2xl border-2 transition-all text-left hover:scale-[1.02]',
                              isSelected ? `${posColor.light} border-current` : 'bg-input border-line-soft hover:border-line'
                            )}
                          >
                            <div className={cn(
                              'flex h-9 w-9 items-center justify-center rounded-xl flex-shrink-0 transition-all',
                              isSelected ? 'bg-surface/60' : 'bg-elevated'
                            )}>
                              {isSelected ? <Check className="h-4 w-4" /> : <Users className="h-4 w-4 text-faint" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-ink">All {label}</p>
                              <p className="text-xs text-faint mt-0.5">
                                {members.length} {members.length === 1 ? 'person' : 'people'}
                              </p>
                            </div>
                            <div className="flex -space-x-1.5 flex-shrink-0">
                              {members.slice(0, 4).map(m => (
                                <div key={m.id} title={m.full_name}
                                  className="flex h-6 w-6 items-center justify-center rounded-full bg-elevated text-[9px] font-bold text-muted ring-2 ring-surface"
                                >{getInitials(m.full_name)}</div>
                              ))}
                              {members.length > 4 && (
                                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-elevated text-[9px] font-bold text-muted ring-2 ring-surface">
                                  +{members.length - 4}
                                </div>
                              )}
                            </div>
                          </button>
                        )
                      })
                    : roleGroups.map(({ role, members }) => {
                        const colors = roleColors[role] ?? { bg: 'bg-elevated', text: 'text-ink', avatarBg: 'bg-elevated' }
                        const isSelected = assignedRole === role
                        return (
                          <button
                            key={role}
                            type="button"
                            onClick={() => setAssignedRole(isSelected ? '' : role)}
                            className={cn(
                              'w-full flex items-center gap-3 px-4 py-3 rounded-2xl border-2 transition-all text-left hover:scale-[1.02]',
                              isSelected
                                ? `${colors.bg} border-current ${colors.text}`
                                : 'bg-input border-line-soft hover:border-line'
                            )}
                          >
                            <div className={cn(
                              'flex h-9 w-9 items-center justify-center rounded-xl flex-shrink-0 transition-all',
                              isSelected ? colors.avatarBg : 'bg-elevated'
                            )}>
                              {isSelected
                                ? <Check className={cn('h-4 w-4', colors.text)} />
                                : <Users className="h-4 w-4 text-faint" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className={cn('text-sm font-semibold', isSelected ? colors.text : 'text-ink')}>
                                All {getRoleLabel(role)}s
                              </p>
                              <p className="text-xs text-faint mt-0.5">
                                {members.length} {members.length === 1 ? 'person' : 'people'}
                              </p>
                            </div>
                            <div className="flex -space-x-1.5 flex-shrink-0">
                              {members.slice(0, 4).map(m => (
                                <div key={m.id} title={m.full_name}
                                  className={cn(
                                    'flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-bold ring-2 ring-surface',
                                    isSelected ? `${colors.avatarBg} ${colors.text}` : 'bg-elevated text-muted'
                                  )}
                                >{getInitials(m.full_name)}</div>
                              ))}
                              {members.length > 4 && (
                                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-elevated text-[9px] font-bold text-muted ring-2 ring-surface">
                                  +{members.length - 4}
                                </div>
                              )}
                            </div>
                          </button>
                        )
                      })
                  }
                </div>
              )}

              {/* Individual — multi-select members */}
              {assignMode === 'individual' && (
                <div className="space-y-1.5">
                  {assigneeIds.size > 0 && (
                    <p className="text-xs text-accent font-medium px-1">
                      {assigneeIds.size} {assigneeIds.size === 1 ? 'member' : 'members'} selected
                    </p>
                  )}
                  {teamMembers.map(m => {
                    const isSelected = assigneeIds.has(m.id)
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleMember(m.id)}
                        className={cn(
                          'w-full flex items-center gap-3 px-4 py-2.5 rounded-xl border transition-all text-left hover:scale-[1.02]',
                          isSelected
                            ? 'bg-accent/10 border-accent/40'
                            : 'bg-input border-line-soft hover:border-line'
                        )}
                      >
                        <div className={cn(
                          'flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold flex-shrink-0 transition-all',
                          isSelected ? 'bg-accent text-white' : 'bg-elevated text-muted'
                        )}>
                          {isSelected ? <Check className="h-3.5 w-3.5" /> : getInitials(m.full_name)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={cn('text-sm font-semibold truncate', isSelected ? 'text-accent' : 'text-ink')}>
                            {m.full_name}
                          </p>
                          <p className="text-xs text-faint">{getRoleLabel(m.role)}</p>
                        </div>
                        <div className={cn(
                          'flex h-5 w-5 items-center justify-center rounded-md border-2 flex-shrink-0 transition-all',
                          isSelected ? 'bg-accent border-accent' : 'border-line'
                        )}>
                          {isSelected && <Check className="h-3 w-3 text-white" />}
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* Department */}
          <Input
            label="Department"
            placeholder="e.g. Operations"
            value={department}
            onChange={e => setDepartment(e.target.value)}
          />

          {/* Start + End dates */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-ink">Start date</label>
              <input
                type="date"
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                className={dateCls}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-ink">End date</label>
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={e => setEndDate(e.target.value)}
                className={dateCls}
              />
            </div>
          </div>

          {/* Due date */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-ink">
              Due date <span className="text-faint font-normal">(optional)</span>
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={e => setDueDate(e.target.value)}
              className={dateCls}
            />
          </div>

          {/* Repeatable */}
          <div className="flex items-center justify-between py-1">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-elevated">
                <RefreshCw className="h-4 w-4 text-faint" />
              </div>
              <div>
                <p className="text-sm font-medium text-ink">Repeatable checklist</p>
                <p className="text-xs text-faint">
                  {repeatable
                    ? `Recurs every ${type.replace('daily','day').replace('weekly','week').replace('monthly','month').replace('quarterly','quarter')}`
                    : 'One-time only'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRepeatable(r => !r)}
              className="relative flex-shrink-0 rounded-full transition-all"
              style={{ width: 44, height: 24, backgroundColor: repeatable ? 'var(--color-accent)' : 'var(--color-line)' }}
            >
              <span
                className="absolute top-[3px] rounded-full bg-white shadow transition-all"
                style={{ width: 18, height: 18, left: repeatable ? 23 : 3 }}
              />
            </button>
          </div>

          {error && (
            <div className="rounded-xl bg-danger/10 border border-danger/25 px-4 py-2.5">
              <p className="text-sm text-danger">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex-shrink-0 px-6 py-4 border-t border-line-soft space-y-2">
          <OriginButton
            onClick={() => handleSave(true)}
            disabled={loading !== null}
            className="w-full py-3 h-auto rounded-xl text-sm font-semibold"
          >
            {loading === 'send'
              ? <span className="h-4 w-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              : <Send className="h-4 w-4" />
            }
            Send now
          </OriginButton>
          <div className="flex gap-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 rounded-xl text-sm font-medium text-muted bg-elevated hover:bg-elevated/80 hover:scale-[1.02] transition-all duration-150">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleSave(false)}
              disabled={loading !== null}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-medium text-muted bg-elevated hover:bg-elevated/80 hover:scale-[1.02] disabled:opacity-60 transition-all duration-150"
            >
              {loading === 'draft'
                ? <span className="h-3.5 w-3.5 border-2 border-line border-t-muted rounded-full animate-spin" />
                : <Save className="h-3.5 w-3.5" />
              }
              Save draft
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
