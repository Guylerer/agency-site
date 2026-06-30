'use client'

import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { inviteTeamMember } from '@/app/actions/team'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { X, Users, Check, ShieldCheck } from 'lucide-react'
import { cn, getInitials } from '@/lib/utils'
import { getPositionColor, type Position } from '@/components/modals/manage-positions-modal'
import { ASSIGNABLE_ROLES } from '@/lib/roles'

interface TeamMember {
  id: string
  full_name: string
  role: string
}

interface AddMemberModalProps {
  managers: TeamMember[]
  positions?: Position[]
  isOwner?: boolean
  onClose: () => void
  onSuccess: () => void
}

export function AddMemberModal({ managers, positions = [], isOwner = false, onClose, onSuccess }: AddMemberModalProps) {
  const [mounted, setMounted]   = useState(false)
  const [fullName, setFullName] = useState('')
  const [email, setEmail]       = useState('')
  const [selectedRoles, setSelectedRoles] = useState<string[]>(['worker'])
  const [position, setPosition] = useState('')
  const [department, setDepartment] = useState('')
  const [phone, setPhone]       = useState('')
  const [managerId, setManagerId] = useState('')
  const [canInvite, setCanInvite] = useState(false)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')

  useEffect(() => { setMounted(true) }, [])

  const toggleRole = (value: string) => {
    setSelectedRoles(prev =>
      prev.includes(value) ? prev.filter(r => r !== value) : [...prev, value]
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fullName.trim()) { setError('Full name is required'); return }
    if (!email.trim()) { setError('Email is required'); return }
    if (!selectedRoles.length) { setError('Select at least one access level'); return }

    setLoading(true)
    setError('')

    try {
      await inviteTeamMember({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        roles: selectedRoles,
        position: position || undefined,
        department: department.trim(),
        phone: phone.trim(),
        manager_id: managerId || undefined,
        can_invite_members: isOwner ? canInvite : undefined,
      })
      onSuccess()
      onClose()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
      setLoading(false)
    }
  }

  if (!mounted) return null

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full sm:max-w-md bg-surface sm:rounded-3xl rounded-t-3xl shadow-2xl overflow-hidden flex flex-col" style={{ maxHeight: '95svh' }}>
        <div className="flex-shrink-0 flex justify-center pt-3 sm:hidden">
          <div className="w-10 h-1 rounded-full bg-elevated" />
        </div>

        <div className="flex-shrink-0 flex items-center justify-between px-6 py-5 border-b border-line-soft">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10">
              <Users className="h-5 w-5 text-accent" />
            </div>
            <div>
              <h2 className="text-base font-bold text-ink">Add Team Member</h2>
              <p className="text-xs text-faint">They'll receive an email invite</p>
            </div>
          </div>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-elevated transition-colors">
            <X className="h-4 w-4 text-muted" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 px-6 py-5 space-y-4">
          <Input
            label="Full name"
            placeholder="David Cohen"
            value={fullName}
            onChange={e => { setFullName(e.target.value); setError('') }}
            autoFocus
          />
          <Input
            label="Email address"
            type="email"
            placeholder="david@company.com"
            value={email}
            onChange={e => { setEmail(e.target.value); setError('') }}
          />

          {/* Position */}
          {positions.length > 0 && (
            <div className="space-y-2">
              <label className="text-sm font-medium text-ink">Position</label>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setPosition('')}
                  className={cn('px-3 py-1.5 rounded-xl text-xs font-medium border transition-all hover:scale-[1.05]',
                    !position ? 'bg-elevated text-white border-line' : 'bg-surface text-muted border-line hover:border-line'
                  )}
                >None</button>
                {positions.map(pos => {
                  const c = getPositionColor(pos.color)
                  return (
                    <button key={pos.id} type="button" onClick={() => setPosition(pos.name)}
                      className={cn('px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all hover:scale-[1.05]',
                        position === pos.name ? `${c.light} border-current` : 'bg-surface text-muted border-line hover:border-line'
                      )}
                    >{pos.name}</button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Access level (multi-select) */}
          <div className="space-y-2">
            <div>
              <label className="text-sm font-medium text-ink">Access level</label>
              <p className="text-xs text-faint mt-0.5">Select one or more — they'll have combined permissions</p>
            </div>
            <div className="space-y-2">
              {ASSIGNABLE_ROLES.map(r => {
                const active = selectedRoles.includes(r.value)
                return (
                  <button
                    key={r.value}
                    type="button"
                    onClick={() => toggleRole(r.value)}
                    className={cn(
                      'w-full flex items-center justify-between px-4 py-3 rounded-xl border-2 transition-all text-left hover:scale-[1.02]',
                      active
                        ? 'border-accent bg-accent/10'
                        : 'border-line bg-surface hover:border-line'
                    )}
                  >
                    <div>
                      <p className={cn('text-sm font-semibold', active ? 'text-accent' : 'text-ink')}>{r.label}</p>
                      <p className="text-[11px] text-faint mt-0.5">
                        {r.value === 'ceo' && 'Full access except owner data'}
                        {r.value === 'senior_manager' && 'Assign tasks, approve managers, view reports'}
                        {r.value === 'manager' && 'Distribute tasks to workers, approve worker tasks'}
                        {r.value === 'worker' && 'View and submit own tasks only'}
                      </p>
                    </div>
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
          </div>

          {/* Can invite members — owner only */}
          {isOwner && (
            <button
              type="button"
              onClick={() => setCanInvite(v => !v)}
              className={cn(
                'w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all hover:scale-[1.02]',
                canInvite ? 'border-amber-400 bg-amber-500/10' : 'border-line bg-surface hover:border-line'
              )}
            >
              <ShieldCheck className={cn('h-5 w-5 flex-shrink-0', canInvite ? 'text-amber-400' : 'text-faint')} />
              <div className="flex-1 text-left">
                <p className={cn('text-sm font-semibold', canInvite ? 'text-amber-300' : 'text-muted')}>
                  Can invite team members
                </p>
                <p className="text-[11px] text-faint">Allow this person to add new members</p>
              </div>
              <div className={cn(
                'flex h-5 w-5 items-center justify-center rounded-md border-2 flex-shrink-0',
                canInvite ? 'border-amber-500 bg-amber-500' : 'border-line'
              )}>
                {canInvite && <Check className="h-3 w-3 text-white" />}
              </div>
            </button>
          )}

          {/* Department + Phone */}
          <div className="grid grid-cols-2 gap-3">
            <Input label="Department" placeholder="Operations" value={department} onChange={e => setDepartment(e.target.value)} />
            <Input label="Phone" placeholder="+972 50 000 0000" value={phone} onChange={e => setPhone(e.target.value)} />
          </div>

          {/* Manager */}
          {managers.length > 0 && (
            <div className="space-y-2">
              <label className="text-sm font-medium text-ink">Reports to</label>
              <select
                value={managerId}
                onChange={e => setManagerId(e.target.value)}
                className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all"
              >
                <option value="">No manager assigned</option>
                {managers.map(m => (
                  <option key={m.id} value={m.id}>{m.full_name}</option>
                ))}
              </select>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-danger/10 border border-danger/25 px-4 py-3">
              <p className="text-sm text-danger">{error}</p>
            </div>
          )}

          <div className="flex gap-3 pt-1 pb-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-3 rounded-xl text-sm font-medium text-muted bg-elevated hover:bg-elevated hover:scale-[1.02] transition-all duration-150"
            >Cancel</button>
            <Button type="submit" loading={loading} className="flex-1 hover:scale-[1.02] transition-all duration-150">Send invite</Button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  )
}
