'use client'

import { useState, useEffect, useMemo, useRef, useTransition } from 'react'
import { createPortal } from 'react-dom'
import { createClient } from '@/lib/supabase-browser'
import { publishChecklist, saveDraftChecklist } from '@/app/actions/checklists'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  X, ListChecks, RefreshCw, Users, User, Check,
  Send, Save, Plus, Trash2, GripVertical, AlertTriangle
} from 'lucide-react'
import { cn, getRoleLabel, getInitials } from '@/lib/utils'

interface ChecklistItem { id: string; title: string; description?: string; order_index: number }

interface Checklist {
  id: string
  name: string
  description: string | null
  type: string
  department: string
  published: boolean | null
  priority?: string | null
  assigned_role?: string | null
  assignee_id?: string | null
  start_date?: string | null
  end_date?: string | null
  due_date?: string | null
  repeatable?: boolean | null
  company_id?: string
  items: ChecklistItem[]
}

interface TeamMember { id: string; full_name: string; role: string; department: string }

interface EditChecklistModalProps {
  checklist: Checklist
  teamMembers?: TeamMember[]
  isPublished?: boolean
  onClose: () => void
  onUpdate: () => void
}

const types = ['daily', 'weekly', 'monthly', 'quarterly'] as const

const typeStyles: Record<string, string> = {
  daily:     'bg-blue-600 text-white border-blue-600',
  weekly:    'bg-accent text-white border-accent',
  monthly:   'bg-purple-600 text-white border-purple-600',
  quarterly: 'bg-rose-600 text-white border-rose-600',
}

const priorities = [
  { value: 'low',    label: 'Low',    active: 'bg-elevated text-white border-line',  inactive: 'text-muted border-line' },
  { value: 'medium', label: 'Medium', active: 'bg-amber-500 text-white border-amber-500',  inactive: 'text-amber-400 border-amber-500/30' },
  { value: 'urgent', label: 'Urgent', active: 'bg-[#E5484D] text-white border-red-600',      inactive: 'text-danger border-danger/25' },
]

const roleOrder = ['owner', 'senior_manager', 'field_manager', 'worker']

const roleColors: Record<string, { bg: string; text: string; avatarBg: string }> = {
  owner:          { bg: 'bg-violet-50',  text: 'text-violet-700',  avatarBg: 'bg-violet-100' },
  senior_manager: { bg: 'bg-sky-500/10',    text: 'text-sky-300',    avatarBg: 'bg-blue-100' },
  field_manager:  { bg: 'bg-accent/10',  text: 'text-accent',  avatarBg: 'bg-accent/15' },
  worker:         { bg: 'bg-emerald-500/10', text: 'text-emerald-300', avatarBg: 'bg-emerald-500/15' },
}

const typeColors: Record<string, string> = {
  daily: 'bg-sky-500/10 text-sky-300', weekly: 'bg-accent/10 text-accent',
  monthly: 'bg-purple-50 text-purple-700', quarterly: 'bg-rose-50 text-rose-700',
}

export function EditChecklistModal({ checklist, teamMembers = [], isPublished = false, onClose, onUpdate }: EditChecklistModalProps) {
  const [mounted, setMounted]           = useState(false)
  const [tab, setTab]                   = useState<'details' | 'items'>('details')
  const [name, setName]                 = useState(checklist.name)
  const [description, setDescription]   = useState(checklist.description ?? '')
  const [type, setType]                 = useState(checklist.type)
  const [department, setDepartment]     = useState(checklist.department)
  const [priority, setPriority]         = useState(checklist.priority ?? 'medium')
  const [assignMode, setAssignMode]     = useState<'group' | 'individual'>(
    checklist.assignee_id ? 'individual' : 'group'
  )
  const [assignedRole, setAssignedRole] = useState(checklist.assigned_role ?? '')
  const [assigneeId, setAssigneeId]     = useState(checklist.assignee_id ?? '')
  const [startDate, setStartDate]       = useState(checklist.start_date ?? '')
  const [endDate, setEndDate]           = useState(checklist.end_date ?? '')
  const [dueDate, setDueDate]           = useState(checklist.due_date ?? '')
  const [repeatable, setRepeatable]     = useState(checklist.repeatable ?? false)
  const [loading, setLoading]           = useState<'save' | 'publish' | null>(null)
  const [error, setError]               = useState('')

  // Items tab state
  const [items, setItems]               = useState<ChecklistItem[]>([])
  const [loadingItems, setLoadingItems] = useState(true)
  const [newItem, setNewItem]           = useState('')
  const [addingItem, setAddingItem]     = useState(false)
  const [deletingId, setDeletingId]     = useState<string | null>(null)
  const [editingId, setEditingId]       = useState<string | null>(null)
  const [editTitle, setEditTitle]       = useState('')
  const [editDesc, setEditDesc]         = useState('')
  const [savingEdit, setSavingEdit]     = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deletingChecklist, setDeletingChecklist] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    const fetch = async () => {
      setLoadingItems(true)
      const supabase = createClient()
      const { data } = await supabase
        .from('checklist_items')
        .select('id, title, description, order_index')
        .eq('checklist_id', checklist.id)
        .order('order_index', { ascending: true })
      setItems(data ?? [])
      setLoadingItems(false)
    }
    fetch()
  }, [checklist.id])

  const roleGroups = useMemo(() => {
    const groups: Record<string, TeamMember[]> = {}
    for (const m of teamMembers) {
      if (!groups[m.role]) groups[m.role] = []
      groups[m.role].push(m)
    }
    return roleOrder.filter(r => groups[r]?.length > 0).map(r => ({ role: r, members: groups[r] }))
  }, [teamMembers])

  const startEdit = (item: ChecklistItem) => { setEditingId(item.id); setEditTitle(item.title); setEditDesc(item.description ?? '') }
  const cancelEdit = () => { setEditingId(null); setEditTitle(''); setEditDesc('') }
  const saveEdit = async (id: string) => {
    if (!editTitle.trim()) return
    setSavingEdit(true)
    const supabase = createClient()
    const { error: err } = await supabase.from('checklist_items').update({ title: editTitle.trim(), description: editDesc.trim() || null }).eq('id', id)
    if (!err) { setItems(prev => prev.map(i => i.id === id ? { ...i, title: editTitle.trim(), description: editDesc.trim() || undefined } : i)); cancelEdit() }
    setSavingEdit(false)
  }

  const [isPending, startTransition] = useTransition()

  const handleSave = (publish: boolean) => {
    if (!name.trim()) { setError('Checklist name is required'); setTab('details'); return }
    setLoading(publish ? 'publish' : 'save')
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
          assigneeIds: assigneeId ? [assigneeId] : [],
          assignedRole: assignedRole || null,
          startDate: startDate || null,
          endDate: endDate || null,
          dueDate: dueDate || null,
          repeatable,
          companyId: checklist.company_id ?? '',
          usePositionGroups: false,
          existingId: checklist.id,
        }
        if (publish) {
          await publishChecklist(payload)
        } else {
          await saveDraftChecklist(payload)
        }
        onUpdate()
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Something went wrong')
        setLoading(null)
      }
    })
  }

  const handleAddItem = async () => {
    const title = newItem.trim()
    if (!title) return
    setAddingItem(true)
    const supabase = createClient()
    const { data, error: err } = await supabase
      .from('checklist_items')
      .insert({ checklist_id: checklist.id, title, order_index: items.length })
      .select('id, title, order_index')
      .single()
    if (err) { setError(err.message); setAddingItem(false); return }
    setItems(prev => [...prev, data])
    setNewItem('')
    setAddingItem(false)
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  const handleDeleteItem = async (id: string) => {
    setDeletingId(id)
    const supabase = createClient()
    await supabase.from('checklist_items').delete().eq('id', id)
    setItems(prev => prev.filter(i => i.id !== id))
    setDeletingId(null)
  }

  const handleDeleteChecklist = async () => {
    setDeletingChecklist(true)
    const supabase = createClient()
    await supabase.from('checklists').delete().eq('id', checklist.id)
    onUpdate()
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
        <div className="flex-shrink-0 px-6 py-4 border-b border-line-soft">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 flex-shrink-0">
                <ListChecks className="h-5 w-5 text-amber-400" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-ink truncate">{checklist.name}</h2>
                  {!isPublished && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 flex-shrink-0">Draft</span>
                  )}
                </div>
                <span className={cn('text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize mt-1 inline-block', typeColors[checklist.type])}>
                  {checklist.type}
                </span>
              </div>
            </div>
            <button onClick={onClose} className="flex-shrink-0 flex h-8 w-8 items-center justify-center rounded-full hover:bg-elevated transition-colors">
              <X className="h-4 w-4 text-muted" />
            </button>
          </div>

          {/* Tab switcher */}
          <div className="flex gap-1 mt-3 p-1 bg-elevated rounded-xl">
            <button
              onClick={() => setTab('details')}
              className={cn(
                'flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all',
                tab === 'details' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
              )}
            >
              Details
            </button>
            <button
              onClick={() => setTab('items')}
              className={cn(
                'flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all',
                tab === 'items' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
              )}
            >
              Items {items.length > 0 && `(${items.length})`}
            </button>
          </div>
        </div>

        {/* ── DETAILS TAB ── */}
        {tab === 'details' && (
          <div className="overflow-y-auto flex-1 px-6 py-5 space-y-4">
            <Input
              label="Checklist name"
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
                rows={2}
                className="w-full rounded-xl border border-line px-4 py-3 text-sm text-ink placeholder:text-faint outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-ink">Frequency</label>
              <div className="grid grid-cols-4 gap-2">
                {types.map(t => (
                  <button key={t} type="button" onClick={() => setType(t)}
                    className={cn('py-2 rounded-xl text-xs font-medium border capitalize transition-all',
                      type === t ? typeStyles[t] : 'bg-surface text-muted border-line hover:border-line'
                    )}
                  >{t}</button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-ink">Priority</label>
              <div className="grid grid-cols-3 gap-2">
                {priorities.map(p => (
                  <button key={p.value} type="button" onClick={() => setPriority(p.value)}
                    className={cn('py-2.5 rounded-xl text-sm font-semibold border capitalize transition-all',
                      priority === p.value ? p.active : `bg-surface ${p.inactive} hover:border-line`
                    )}
                  >{p.label}</button>
                ))}
              </div>
            </div>

            {teamMembers.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-ink">Assign to</label>
                  {(assignedRole || assigneeId) && (
                    <button onClick={() => { setAssignedRole(''); setAssigneeId('') }}
                      className="text-xs text-faint hover:text-muted">Clear</button>
                  )}
                </div>

                <div className="flex gap-1 p-1 bg-elevated rounded-xl">
                  <button type="button"
                    onClick={() => { setAssignMode('group'); setAssigneeId('') }}
                    className={cn('flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all',
                      assignMode === 'group' ? 'bg-surface text-ink shadow-sm' : 'text-muted'
                    )}
                  ><Users className="h-3.5 w-3.5" /> Group</button>
                  <button type="button"
                    onClick={() => { setAssignMode('individual'); setAssignedRole('') }}
                    className={cn('flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all',
                      assignMode === 'individual' ? 'bg-surface text-ink shadow-sm' : 'text-muted'
                    )}
                  ><User className="h-3.5 w-3.5" /> Individual</button>
                </div>

                {assignMode === 'group' && (
                  <div className="space-y-2">
                    {roleGroups.map(({ role, members }) => {
                      const colors = roleColors[role] ?? { bg: 'bg-elevated', text: 'text-ink', avatarBg: 'bg-elevated' }
                      const isSelected = assignedRole === role
                      return (
                        <button key={role} type="button"
                          onClick={() => setAssignedRole(isSelected ? '' : role)}
                          className={cn('w-full flex items-center gap-3 px-4 py-3 rounded-2xl border-2 transition-all text-left',
                            isSelected ? `${colors.bg} border-current ${colors.text}` : 'bg-surface border-line-soft hover:border-line'
                          )}
                        >
                          <div className={cn('flex h-9 w-9 items-center justify-center rounded-xl flex-shrink-0', isSelected ? colors.avatarBg : 'bg-elevated')}>
                            {isSelected ? <Check className={cn('h-4 w-4', colors.text)} /> : <Users className="h-4 w-4 text-faint" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={cn('text-sm font-semibold', isSelected ? colors.text : 'text-ink')}>All {getRoleLabel(role)}s</p>
                            <p className="text-xs text-faint">{members.length} {members.length === 1 ? 'person' : 'people'}</p>
                          </div>
                          <div className="flex -space-x-1.5">
                            {members.slice(0, 4).map(m => (
                              <div key={m.id} className={cn('flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-bold ring-2 ring-white',
                                isSelected ? `${colors.avatarBg} ${colors.text}` : 'bg-elevated text-muted'
                              )}>{getInitials(m.full_name)}</div>
                            ))}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}

                {assignMode === 'individual' && (
                  <div className="space-y-1.5">
                    {teamMembers.map(m => {
                      const isSelected = assigneeId === m.id
                      return (
                        <button key={m.id} type="button"
                          onClick={() => setAssigneeId(isSelected ? '' : m.id)}
                          className={cn('w-full flex items-center gap-3 px-4 py-2.5 rounded-xl border-2 transition-all text-left',
                            isSelected ? 'bg-accent/10 border-accent/40' : 'bg-surface border-line-soft hover:border-line'
                          )}
                        >
                          <div className={cn('flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold flex-shrink-0',
                            isSelected ? 'bg-accent/15 text-accent' : 'bg-elevated text-muted'
                          )}>
                            {isSelected ? <Check className="h-3.5 w-3.5" /> : getInitials(m.full_name)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={cn('text-sm font-semibold truncate', isSelected ? 'text-accent' : 'text-ink')}>{m.full_name}</p>
                            <p className="text-xs text-faint">{getRoleLabel(m.role)}</p>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            <Input label="Department" value={department} onChange={e => setDepartment(e.target.value)} />

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-ink">Start date</label>
                <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-line px-4 py-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-ink">End date</label>
                <input type="date" value={endDate} min={startDate || undefined} onChange={e => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-line px-4 py-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-ink">Due date <span className="text-faint font-normal">(optional)</span></label>
              <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-line px-4 py-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all"
              />
            </div>

            <div className="flex items-center justify-between py-1">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-elevated">
                  <RefreshCw className="h-4 w-4 text-faint" />
                </div>
                <div>
                  <p className="text-sm font-medium text-ink">Repeatable checklist</p>
                  <p className="text-xs text-faint">
                    {repeatable ? `Recurs every ${type.replace('daily','day').replace('weekly','week').replace('monthly','month').replace('quarterly','quarter')}` : 'One-time only'}
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setRepeatable(r => !r)}
                className="relative flex-shrink-0 rounded-full transition-all"
                style={{ width: 44, height: 24, backgroundColor: repeatable ? '#4f46e5' : '#3A3A44' }}
              >
                <span className="absolute top-[3px] rounded-full bg-surface shadow transition-all"
                  style={{ width: 18, height: 18, left: repeatable ? 23 : 3 }} />
              </button>
            </div>

            <div className="pt-1 border-t border-line-soft">
              <button onClick={() => setShowDeleteConfirm(true)}
                className="flex items-center gap-1.5 text-xs text-danger hover:text-danger transition-colors">
                <Trash2 className="h-3.5 w-3.5" /> Delete this draft
              </button>
            </div>

            {error && (
              <div className="rounded-xl bg-danger/10 border border-danger/25 px-4 py-2.5">
                <p className="text-sm text-danger">{error}</p>
              </div>
            )}
          </div>
        )}

        {/* ── ITEMS TAB ── */}
        {tab === 'items' && (
          <div className="flex flex-col flex-1 overflow-hidden">
            <div className="overflow-y-auto flex-1">
              {loadingItems ? (
                <div className="flex items-center justify-center py-10">
                  <span className="h-5 w-5 border-2 border-line border-t-accent rounded-full animate-spin" />
                </div>
              ) : items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center px-6">
                  <p className="text-sm text-muted">No items yet</p>
                  <p className="text-xs text-faint mt-1">Add items below to build your checklist</p>
                </div>
              ) : (
                <div className="divide-y divide-line-soft">
                  {items.map((item, index) => (
                    <div key={item.id}>
                      {editingId === item.id ? (
                        <div className="px-6 py-3 bg-elevated border-l-2 border-accent">
                          <input autoFocus value={editTitle} onChange={e => setEditTitle(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') saveEdit(item.id); if (e.key === 'Escape') cancelEdit() }}
                            className="w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all bg-surface"
                            placeholder="Item title"
                          />
                          <textarea value={editDesc} onChange={e => setEditDesc(e.target.value)} rows={2}
                            className="w-full mt-2 rounded-lg border border-line px-3 py-2 text-sm text-muted outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all resize-none bg-surface"
                            placeholder="Description (optional)"
                          />
                          <div className="flex gap-2 mt-2">
                            <button onClick={() => saveEdit(item.id)} disabled={savingEdit}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent text-white text-xs font-semibold hover:bg-accent-hover disabled:opacity-60 transition-colors">
                              {savingEdit && <span className="h-3 w-3 border border-white/40 border-t-white rounded-full animate-spin" />} Save
                            </button>
                            <button onClick={cancelEdit}
                              className="px-3 py-1.5 rounded-lg bg-surface border border-line text-muted text-xs font-medium hover:bg-elevated transition-colors">
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3 px-6 py-3.5 hover:bg-elevated group">
                          <button onClick={() => startEdit(item)} title="Edit item"
                            className="text-faint hover:text-accent/70 transition-colors flex-shrink-0">
                            <GripVertical className="h-4 w-4" />
                          </button>
                          <span className="text-xs text-faint w-5 text-right flex-shrink-0">{index + 1}</span>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-ink">{item.title}</p>
                            {item.description && <p className="text-xs text-faint mt-0.5 truncate">{item.description}</p>}
                          </div>
                          <button onClick={() => handleDeleteItem(item.id)} disabled={deletingId === item.id}
                            className="opacity-0 group-hover:opacity-100 flex h-7 w-7 items-center justify-center rounded-lg hover:bg-danger/10 hover:text-danger text-faint transition-all flex-shrink-0">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex-shrink-0 px-6 py-4 border-t border-line-soft">
              <div className="flex gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={newItem}
                  onChange={e => setNewItem(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleAddItem() }}
                  placeholder="Add a checklist item... (Enter to add)"
                  className="flex-1 rounded-xl border border-line px-4 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all"
                />
                <Button loading={addingItem} onClick={handleAddItem} className="px-4 py-2.5 flex-shrink-0">
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-xs text-faint mt-2">Press Enter to quickly add multiple items</p>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex-shrink-0 px-6 py-4 border-t border-line-soft space-y-2">
          {isPublished ? (
            /* Published checklist — single "Save changes" action */
            <div className="flex gap-2">
              <button onClick={onClose}
                className="flex-1 py-3 rounded-xl text-sm font-medium text-muted bg-elevated hover:bg-elevated transition-colors">
                Cancel
              </button>
              <button
                onClick={() => handleSave(true)}
                disabled={loading !== null}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold bg-accent text-white hover:bg-accent-hover disabled:opacity-60 transition-colors shadow-sm"
              >
                {loading === 'publish'
                  ? <span className="h-4 w-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  : <Save className="h-4 w-4" />}
                Save changes
              </button>
            </div>
          ) : (
            /* Draft — "Publish now" primary + "Save draft" secondary */
            <>
              <button
                onClick={() => handleSave(true)}
                disabled={loading !== null}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold bg-accent text-white hover:bg-accent-hover disabled:opacity-60 transition-colors shadow-sm"
              >
                {loading === 'publish'
                  ? <span className="h-4 w-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  : <Send className="h-4 w-4" />}
                Publish now
              </button>
              <div className="flex gap-2">
                <button onClick={onClose}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-muted bg-elevated hover:bg-elevated transition-colors">
                  Cancel
                </button>
                <button
                  onClick={() => handleSave(false)}
                  disabled={loading !== null}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-medium text-muted bg-elevated hover:bg-elevated disabled:opacity-60 transition-colors"
                >
                  {loading === 'save'
                    ? <span className="h-3.5 w-3.5 border-2 border-line border-t-muted rounded-full animate-spin" />
                    : <Save className="h-3.5 w-3.5" />}
                  Save draft
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-[210] flex items-center justify-center p-4">
          <div className="bg-surface rounded-2xl shadow-2xl p-6 w-full max-w-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-danger/15">
                <AlertTriangle className="h-5 w-5 text-danger" />
              </div>
              <div>
                <p className="text-sm font-bold text-ink">Delete draft?</p>
                <p className="text-xs text-muted mt-0.5">This cannot be undone.</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium text-muted bg-elevated hover:bg-elevated transition-colors">
                Cancel
              </button>
              <Button loading={deletingChecklist} onClick={handleDeleteChecklist} className="flex-1 bg-[#E5484D] hover:bg-[#DC3D43]">
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  )
}
