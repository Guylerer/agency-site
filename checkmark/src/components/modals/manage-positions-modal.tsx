'use client'

import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { createClient } from '@/lib/supabase-browser'
import { X, Plus, Trash2, Pencil, Crown, ShieldCheck, Shield, Briefcase, User } from 'lucide-react'
import { OriginButton } from '@/components/ui/origin-button'
import { cn } from '@/lib/utils'

export interface Position {
  id: string
  name: string
  color: string
  access_level: string
  order_index: number
}

interface ManagePositionsModalProps {
  companyId: string
  initialPositions: Position[]
  onClose: () => void
  onUpdate: () => void
}

const COLORS = [
  { value: 'indigo',  bg: 'bg-accent',      light: 'bg-accent/15 text-accent' },
  { value: 'blue',    bg: 'bg-sky-500',     light: 'bg-sky-500/15 text-sky-300' },
  { value: 'purple',  bg: 'bg-purple-500',  light: 'bg-purple-500/15 text-purple-300' },
  { value: 'emerald', bg: 'bg-emerald-500', light: 'bg-emerald-500/15 text-emerald-300' },
  { value: 'amber',   bg: 'bg-amber-500',   light: 'bg-amber-500/15 text-amber-300' },
  { value: 'rose',    bg: 'bg-rose-500',    light: 'bg-rose-500/15 text-rose-300' },
  { value: 'slate',   bg: 'bg-slate-500',   light: 'bg-elevated text-ink' },
]

const ACCESS_LEVELS = [
  {
    value: 'owner',
    label: 'Owner',
    icon: Crown,
    color: 'bg-violet-500/15 text-violet-300 border-violet-500/40',
    active: 'bg-violet-600 text-white border-violet-600',
    perms: ['Full system access', 'Manage all members & settings', 'Delete company data'],
  },
  {
    value: 'ceo',
    label: 'CEO',
    icon: ShieldCheck,
    color: 'bg-accent/15 text-accent border-accent/40',
    active: 'bg-accent text-white border-accent',
    perms: ['Full access except owner data', 'Manage team & positions', 'View all reports'],
  },
  {
    value: 'senior_manager',
    label: 'Sr. Manager',
    icon: Shield,
    color: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
    active: 'bg-sky-600 text-white border-sky-600',
    perms: ['Assign tasks to managers', 'Approve manager tasks', 'View reports & team'],
  },
  {
    value: 'manager',
    label: 'Manager',
    icon: Briefcase,
    color: 'bg-teal-500/15 text-teal-300 border-teal-500/40',
    active: 'bg-teal-600 text-white border-teal-600',
    perms: ['Distribute tasks to workers', 'Approve worker tasks', 'View own team only'],
  },
  {
    value: 'worker',
    label: 'Worker',
    icon: User,
    color: 'bg-elevated text-muted border-line',
    active: 'bg-elevated text-white border-line',
    perms: ['View & complete own tasks', 'Submit tasks for approval'],
  },
]

export function getPositionColor(color: string) {
  return COLORS.find(c => c.value === color) ?? COLORS[0]
}

export function getAccessLevel(level: string) {
  return ACCESS_LEVELS.find(a => a.value === level) ?? ACCESS_LEVELS[ACCESS_LEVELS.length - 1]
}

export function ManagePositionsModal({ companyId, initialPositions, onClose, onUpdate }: ManagePositionsModalProps) {
  const [mounted, setMounted]       = useState(false)
  const [positions, setPositions]   = useState<Position[]>(initialPositions)
  const [newName, setNewName]       = useState('')
  const [newColor, setNewColor]     = useState('indigo')
  const [newAccess, setNewAccess]   = useState('worker')
  const [adding, setAdding]         = useState(false)
  const [editingId, setEditingId]   = useState<string | null>(null)
  const [editName, setEditName]     = useState('')
  const [editColor, setEditColor]   = useState('indigo')
  const [editAccess, setEditAccess] = useState('worker')
  const [savingEdit, setSavingEdit] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError]           = useState('')

  useEffect(() => { setMounted(true) }, [])

  const handleAdd = async () => {
    if (!newName.trim()) return
    setAdding(true)
    setError('')
    const supabase = createClient()
    const { data, error: err } = await supabase
      .from('company_positions')
      .insert({ company_id: companyId, name: newName.trim(), color: newColor, access_level: newAccess, order_index: positions.length })
      .select('id, name, color, access_level, order_index')
      .single()
    if (err) { setError(err.message); setAdding(false); return }
    setPositions(prev => [...prev, data])
    setNewName(''); setNewColor('indigo'); setNewAccess('worker')
    setAdding(false)
    onUpdate()
  }

  const startEdit = (pos: Position) => {
    setEditingId(pos.id); setEditName(pos.name); setEditColor(pos.color); setEditAccess(pos.access_level)
  }
  const cancelEdit = () => { setEditingId(null) }

  const saveEdit = async (id: string) => {
    if (!editName.trim()) return
    setSavingEdit(true)
    const supabase = createClient()
    const { error: err } = await supabase
      .from('company_positions')
      .update({ name: editName.trim(), color: editColor, access_level: editAccess })
      .eq('id', id)
    if (!err) {
      setPositions(prev => prev.map(p => p.id === id ? { ...p, name: editName.trim(), color: editColor, access_level: editAccess } : p))
      cancelEdit(); onUpdate()
    }
    setSavingEdit(false)
  }

  const handleDelete = async (id: string) => {
    setDeletingId(id)
    const supabase = createClient()
    await supabase.from('company_positions').delete().eq('id', id)
    setPositions(prev => prev.filter(p => p.id !== id))
    setDeletingId(null); onUpdate()
  }

  if (!mounted) return null

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full sm:max-w-lg bg-surface rounded-2xl shadow-2xl flex flex-col overflow-hidden" style={{ maxHeight: 'calc(100vh - 48px)' }}>

        {/* Header */}
        <div className="flex-shrink-0 flex items-center justify-between px-6 py-4 border-b border-line-soft">
          <div>
            <h2 className="text-base font-bold text-ink">Manage Positions</h2>
            <p className="text-xs text-faint mt-0.5">Define roles and what each one can do</p>
          </div>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-elevated transition-colors">
            <X className="h-4 w-4 text-muted" />
          </button>
        </div>

        {/* Access level reference card */}
        <div className="flex-shrink-0 mx-6 mt-4 mb-2 rounded-2xl border border-line-soft overflow-hidden">
          <div className="bg-elevated px-4 py-2 border-b border-line-soft">
            <p className="text-xs font-semibold text-muted uppercase tracking-wide">Access levels — 5 tiers</p>
          </div>
          <div className="divide-y divide-line-soft">
            {ACCESS_LEVELS.map(a => {
              const Icon = a.icon
              return (
                <div key={a.value} className="flex gap-3 px-4 py-3">
                  <div className={cn('flex h-7 w-7 items-center justify-center rounded-lg flex-shrink-0', a.color.split(' ').slice(0,2).join(' '))}>
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-ink">{a.label}</p>
                    <p className="text-[11px] text-faint mt-0.5">{a.perms.join(' · ')}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Positions list */}
        <div className="overflow-y-auto flex-1 px-6 py-2">
          {positions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <p className="text-sm text-muted">No positions yet — add your first one below</p>
            </div>
          ) : (
            <div className="space-y-2">
              {positions.map(pos => {
                const color = getPositionColor(pos.color)
                const access = getAccessLevel(pos.access_level)
                const AccessIcon = access.icon
                return (
                  <div key={pos.id} className="rounded-2xl border border-line-soft overflow-hidden">
                    {editingId === pos.id ? (
                      <div className="p-4 bg-elevated space-y-3">
                        <input autoFocus value={editName} onChange={e => setEditName(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') saveEdit(pos.id); if (e.key === 'Escape') cancelEdit() }}
                          className="w-full rounded-xl border border-line px-4 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 bg-surface transition-all"
                          placeholder="Position name"
                        />
                        {/* Color */}
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-faint font-medium w-12">Color:</span>
                          <div className="flex gap-2">
                            {COLORS.map(c => (
                              <button key={c.value} type="button" onClick={() => setEditColor(c.value)}
                                className={cn('h-6 w-6 rounded-full ring-2 ring-offset-1 transition-all', c.bg,
                                  editColor === c.value ? 'ring-line scale-110' : 'ring-transparent'
                                )}
                              />
                            ))}
                          </div>
                        </div>
                        {/* Access level */}
                        <div className="space-y-1.5">
                          <span className="text-xs text-faint font-medium">Access level:</span>
                          <div className="grid grid-cols-5 gap-1.5">
                            {ACCESS_LEVELS.map(a => (
                              <button key={a.value} type="button" onClick={() => setEditAccess(a.value)}
                                className={cn('py-2 rounded-xl text-xs font-semibold border transition-all hover:scale-[1.05]',
                                  editAccess === a.value ? a.active : 'bg-surface text-muted border-line hover:border-line'
                                )}
                              >{a.label}</button>
                            ))}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => saveEdit(pos.id)} disabled={savingEdit}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent text-white text-xs font-semibold hover:bg-accent-hover disabled:opacity-60 transition-colors">
                            {savingEdit && <span className="h-3 w-3 border border-white/40 border-t-white rounded-full animate-spin" />} Save
                          </button>
                          <button onClick={cancelEdit} className="px-3 py-1.5 rounded-lg bg-surface border border-line text-muted text-xs font-medium hover:bg-elevated">Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 px-4 py-3 group hover:bg-elevated transition-colors">
                        <span className={cn('text-xs font-semibold px-2.5 py-1 rounded-full flex-shrink-0', color.light)}>{pos.name}</span>
                        <div className={cn('flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0', access.color)}>
                          <AccessIcon className="h-3 w-3" />{access.label}
                        </div>
                        <div className="flex-1" />
                        <button onClick={() => startEdit(pos)}
                          className="opacity-0 group-hover:opacity-100 flex h-7 w-7 items-center justify-center rounded-lg hover:bg-elevated text-faint transition-all">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button onClick={() => handleDelete(pos.id)} disabled={deletingId === pos.id}
                          className="opacity-0 group-hover:opacity-100 flex h-7 w-7 items-center justify-center rounded-lg hover:bg-danger/10 hover:text-danger text-faint transition-all">
                          {deletingId === pos.id
                            ? <span className="h-3.5 w-3.5 border border-line border-t-red-400 rounded-full animate-spin" />
                            : <Trash2 className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Add new position */}
        <div className="flex-shrink-0 px-6 py-4 border-t border-line-soft space-y-3">
          {error && <p className="text-xs text-danger">{error}</p>}
          <input value={newName} onChange={e => { setNewName(e.target.value); setError('') }}
            onKeyDown={e => { if (e.key === 'Enter') handleAdd() }}
            placeholder="New position name (e.g. Site Supervisor)"
            className="w-full rounded-xl border border-line px-4 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all"
          />
          <div className="flex items-center gap-4">
            {/* Color */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-faint font-medium">Color:</span>
              <div className="flex gap-1.5">
                {COLORS.map(c => (
                  <button key={c.value} type="button" onClick={() => setNewColor(c.value)}
                    className={cn('h-5 w-5 rounded-full ring-2 ring-offset-1 transition-all', c.bg,
                      newColor === c.value ? 'ring-line scale-110' : 'ring-transparent'
                    )}
                  />
                ))}
              </div>
            </div>
          </div>
          {/* Access level */}
          <div className="grid grid-cols-5 gap-1.5">
            {ACCESS_LEVELS.map(a => (
              <button key={a.value} type="button" onClick={() => setNewAccess(a.value)}
                className={cn('py-2 rounded-xl text-xs font-semibold border transition-all hover:scale-[1.05]',
                  newAccess === a.value ? a.active : 'bg-surface text-muted border-line hover:border-line'
                )}
              >{a.label}</button>
            ))}
          </div>
          {newName && (
            <div className="flex items-center gap-2 text-xs text-faint">
              Preview:
              <span className={cn('font-semibold px-2.5 py-1 rounded-full', getPositionColor(newColor).light)}>{newName}</span>
              <span className={cn('flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full', getAccessLevel(newAccess).color)}>
                {(() => { const A = getAccessLevel(newAccess).icon; return <A className="h-3 w-3" /> })()}{getAccessLevel(newAccess).label}
              </span>
            </div>
          )}
          <OriginButton onClick={handleAdd} disabled={adding || !newName.trim()}
            className="w-full py-2.5 h-auto rounded-xl text-sm font-semibold">
            {adding ? <span className="h-4 w-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> : <Plus className="h-4 w-4" />}
            Add position
          </OriginButton>
        </div>
      </div>
    </div>,
    document.body
  )
}
