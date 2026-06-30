'use client'

import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { createClient } from '@/lib/supabase-browser'
import { generateChecklistSteps } from '@/app/actions/ai'
import { notifyAssignment } from '@/app/actions/push-notify'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { X, ClipboardList, RefreshCw, ListChecks, Plus, Users, User, ArrowLeft, Sparkles, ChevronRight, GripVertical, Calendar } from 'lucide-react'
import { cn, getInitials } from '@/lib/utils'
import { OriginButton } from '@/components/ui/origin-button'
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

interface TeamMember {
  id: string
  full_name: string
  role: string
  department: string
  position?: string | null
}

interface Position {
  id: string
  name: string
  color: string
  access_level: number
  order_index: number
}

interface AddTaskModalProps {
  companyId: string
  currentUserId: string
  teamMembers: TeamMember[]
  positions?: Position[]
  projectId?: string
  onClose: () => void
  onSuccess: () => void
  initialTitle?: string
  initialDescription?: string
  initialItems?: string[]
  initialIsChecklist?: boolean
  initialAssigneeId?: string
  initialUrgent?: boolean
  initialDueDate?: string
}

const checklistTypes = ['daily', 'weekly', 'monthly', 'quarterly'] as const

function SortableItem({ id, idx, title, onChange, onRemove }: {
  id: string; idx: number; title: string
  onChange: (val: string) => void; onRemove: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('flex items-center gap-2', isDragging && 'opacity-50 z-50')}
    >
      <button type="button" className="cursor-grab active:cursor-grabbing text-faint hover:text-muted flex-shrink-0 touch-none" {...attributes} {...listeners}>
        <GripVertical className="h-4 w-4" />
      </button>
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent/15 text-accent text-xs font-bold flex-shrink-0">
        {idx + 1}
      </span>
      <input
        value={title}
        onChange={e => onChange(e.target.value)}
        placeholder={`Step ${idx + 1}`}
        className="flex-1 rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-faint outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all"
      />
      <button type="button" onClick={onRemove} className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-danger/10 text-faint hover:text-danger transition-colors flex-shrink-0">
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}

const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const DAYS_SHORT   = ['Mo','Tu','We','Th','Fr','Sa','Su']

function DateRangePicker({
  startDate, endDate, onChange,
}: {
  startDate: string
  endDate: string
  onChange: (start: string, end: string) => void
}) {
  const todayStr = new Date().toISOString().split('T')[0]
  const initD    = startDate ? new Date(startDate + 'T00:00:00') : new Date()
  const [open, setOpen]       = useState(false)
  const [year, setYear]       = useState(initD.getFullYear())
  const [month, setMonth]     = useState(initD.getMonth())
  const [picking, setPicking] = useState<'start' | 'end'>(startDate ? 'end' : 'start')
  const [hover, setHover]     = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [open])

  const prevMonth = () => { if (month === 0) { setMonth(11); setYear(y => y-1) } else setMonth(m => m-1) }
  const nextMonth = () => { if (month === 11) { setMonth(0); setYear(y => y+1) } else setMonth(m => m+1) }

  const handleDayClick = (key: string) => {
    if (picking === 'start' || !startDate) {
      onChange(key, '')
      setPicking('end')
    } else {
      if (key < startDate) {
        onChange(key, '')
        setPicking('end')
      } else {
        onChange(startDate, key)
        setPicking('start')
        setOpen(false)
      }
    }
  }

  // Effective end for hover preview
  const effectiveEnd = picking === 'end' && hover && startDate && hover >= startDate ? hover : endDate

  const firstDow   = (new Date(year, month, 1).getDay() + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells: (number | null)[] = [
    ...Array(firstDow).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]
  while (cells.length % 7 !== 0) cells.push(null)

  const fmtShort = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const displayLabel = !startDate
    ? 'Pick a start date'
    : !endDate
    ? `${fmtShort(startDate)} → pick due date`
    : `${fmtShort(startDate)} → due ${fmtShort(endDate)}, ${new Date(endDate + 'T00:00:00').getFullYear()}`

  return (
    <div ref={ref} className="relative">
      {/* Trigger button */}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className={cn(
          'w-full flex items-center gap-3 px-4 py-3 rounded-xl border bg-input text-sm transition-all text-left',
          open ? 'border-accent ring-2 ring-accent/30' : 'border-line hover:border-accent/50',
          startDate ? 'text-ink' : 'text-faint'
        )}
      >
        <Calendar className="h-4 w-4 text-faint flex-shrink-0" />
        <span className="flex-1">{displayLabel}</span>
        {(startDate || endDate) && (
          <span role="button" onClick={e => { e.stopPropagation(); onChange('', ''); setPicking('start') }}
            className="h-5 w-5 flex items-center justify-center rounded-full text-faint hover:text-ink hover:bg-elevated transition-colors flex-shrink-0">
            <X className="h-3 w-3" />
          </span>
        )}
      </button>

      {/* Dropdown calendar */}
      {open && (
        <div className="absolute z-50 top-[calc(100%+6px)] left-0 right-0 bg-canvas border border-line rounded-2xl shadow-2xl p-3">
          {/* Status hint */}
          <p className="text-[11px] font-medium text-center mb-2 text-faint">
            {picking === 'start' ? '👆 Click a start date' : '👆 Now click the due date'}
          </p>

          {/* Month nav */}
          <div className="flex items-center justify-between mb-2 px-1">
            <button type="button" onClick={prevMonth} className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-elevated transition-colors">
              <ChevronRight className="h-4 w-4 text-muted rotate-180" />
            </button>
            <span className="text-sm font-bold text-ink">{MONTHS_SHORT[month]} {year}</span>
            <button type="button" onClick={nextMonth} className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-elevated transition-colors">
              <ChevronRight className="h-4 w-4 text-muted" />
            </button>
          </div>

          {/* Weekday headers */}
          <div className="grid grid-cols-7 mb-0.5">
            {DAYS_SHORT.map(d => (
              <div key={d} className="text-center text-[10px] font-bold text-faint py-1">{d}</div>
            ))}
          </div>

          {/* Day grid */}
          <div className="grid grid-cols-7">
            {cells.map((day, i) => {
              if (!day) return <div key={`e-${i}`} className="h-9" />
              const key        = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`
              const isStart    = key === startDate
              const isEnd      = key === effectiveEnd && effectiveEnd !== startDate
              const inRange    = !!(startDate && effectiveEnd && effectiveEnd > startDate && key > startDate && key < effectiveEnd)
              const isToday    = key === todayStr
              const colIdx     = i % 7
              const isFirstCol = colIdx === 0
              const isLastCol  = colIdx === 6

              return (
                <div key={key} className="relative h-9 flex items-center">
                  {/* Range background strip */}
                  {(inRange || isStart || isEnd) && (
                    <div className={cn(
                      'absolute inset-y-1 bg-accent/15',
                      isStart && !isEnd ? 'left-1/2 right-0' : '',
                      isEnd && !isStart ? 'left-0 right-1/2' : '',
                      inRange ? (isFirstCol ? 'left-0 right-0' : isLastCol ? 'left-0 right-0' : 'left-0 right-0') : '',
                      (inRange && isFirstCol) ? 'rounded-l-full' : '',
                      (inRange && isLastCol) ? 'rounded-r-full' : '',
                    )} />
                  )}
                  {/* Day circle */}
                  <button
                    type="button"
                    onClick={() => handleDayClick(key)}
                    onMouseEnter={() => picking === 'end' && setHover(key)}
                    onMouseLeave={() => setHover(null)}
                    className={cn(
                      'relative z-10 flex items-center justify-center h-8 w-8 mx-auto rounded-full text-sm font-medium transition-all',
                      isStart || isEnd
                        ? 'bg-accent text-white shadow-sm'
                        : isToday
                        ? 'text-accent font-bold ring-1 ring-accent/40 hover:bg-accent/10'
                        : inRange
                        ? 'text-accent hover:bg-accent/20'
                        : 'text-ink hover:bg-elevated'
                    )}
                  >
                    {day}
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export function AddTaskModal({ companyId, currentUserId, teamMembers, positions = [], projectId, onClose, onSuccess, initialTitle, initialDescription, initialItems, initialIsChecklist, initialAssigneeId, initialUrgent, initialDueDate }: AddTaskModalProps) {
  const [mounted, setMounted] = useState(false)
  const [page, setPage] = useState<1 | 2>(1)

  // Page 1 state
  const [title, setTitle] = useState(initialTitle ?? '')
  const [description, setDescription] = useState(initialDescription ?? '')
  const [urgent, setUrgent] = useState(initialUrgent ?? false)
  const [assigneeId, setAssigneeId] = useState(initialAssigneeId ?? '')
  const [assignMode, setAssignMode] = useState<'none' | 'individual' | 'group'>(initialAssigneeId ? 'individual' : 'none')
  const [repeatable, setRepeatable] = useState(false)
  const [type, setType] = useState<string>('daily')
  const [isChecklist, setIsChecklist] = useState(initialIsChecklist || (initialItems?.length ?? 0) > 0)
  const [dueDate, setDueDate] = useState(initialDueDate ?? '')
  const [endDate, setEndDate] = useState('')

  // Page 2 state
  const [items, setItems] = useState<{ id: string; title: string }[]>(
    (initialItems ?? []).map(t => ({ id: crypto.randomUUID(), title: t }))
  )
  const [newItem, setNewItem] = useState('')

  const [loading, setLoading] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { setMounted(true) }, [])

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  const validatePage1 = () => {
    if (!title.trim()) { setError('Task title is required'); return false }
    if (!assigneeId) { setError('Please select an assignee'); return false }
    return true
  }

  const handleNext = () => {
    if (!validatePage1()) return
    setError('')
    setPage(2)
  }

  const handleSubmit = async (asDraft = false) => {
    if (!validatePage1()) return
    setLoading(true)
    setError('')
    const supabase = createClient()

    const taskItems = isChecklist && items.length > 0
      ? items.filter(i => i.title.trim()).map(i => ({ id: i.id, title: i.title.trim(), checked: false }))
      : null

    const isPosition = assigneeId.startsWith('position:')
    const positionId = isPosition ? assigneeId.replace('position:', '') : null
    const assigneeIds = isPosition
      ? teamMembers.filter(m => m.position === positionId).map(m => m.id)
      : [assigneeId]

    if (isPosition && assigneeIds.length === 0) {
      setError('No team members have that position')
      setLoading(false)
      return
    }

    const rows = assigneeIds.map(id => ({
      title: title.trim(),
      description: description.trim() || null,
      checklist_type: type,
      priority: urgent ? 'urgent' : 'medium',
      assignee_id: id,
      manager_id: currentUserId,
      department: 'General',
      company_id: companyId,
      status: 3,
      due_date: dueDate || null,
      end_date: endDate || null,
      repeatable,
      task_items: taskItems,
      project_id: projectId ?? null,
    }))

    const { error: insertError } = await supabase.from('tasks').insert(rows)
    if (insertError) { setError(insertError.message); setLoading(false); return }

    // Push notification to each assignee (fire-and-forget)
    const managerName = teamMembers.find(m => m.id === currentUserId)?.full_name ?? 'Your manager'
    for (const id of assigneeIds) {
      if (id !== currentUserId) {
        notifyAssignment(id, title.trim(), managerName).catch(() => {})
      }
    }

    onSuccess()
    onClose()
  }

  if (!mounted) return null

  const handleGenerateSteps = async () => {
    if (!title.trim()) { setError('Add a task title first so the AI knows what to generate'); return }
    setAiLoading(true)
    setError('')
    try {
      const steps = await generateChecklistSteps(title.trim(), description.trim())
      setItems(steps.map(s => ({ id: crypto.randomUUID(), title: s })))
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'AI generation failed — please try again')
    } finally {
      setAiLoading(false)
    }
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (over && active.id !== over.id) {
      setItems(prev => {
        const oldIndex = prev.findIndex(i => i.id === active.id)
        const newIndex = prev.findIndex(i => i.id === over.id)
        return arrayMove(prev, oldIndex, newIndex)
      })
    }
  }

  const addItem = () => {
    if (!newItem.trim()) return
    setItems(prev => [...prev, { id: crypto.randomUUID(), title: newItem.trim() }])
    setNewItem('')
  }

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      <div
        className="relative w-full sm:max-w-lg bg-surface rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        style={{ maxHeight: 'calc(100vh - 48px)' }}
      >
        {/* ── HEADER ── */}
        <div className="flex-shrink-0 flex items-center justify-between px-6 py-4 border-b border-line-soft">
          <div className="flex items-center gap-3">
            {page === 2 ? (
              <button
                onClick={() => { setPage(1); setError('') }}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-elevated hover:bg-elevated transition-colors"
              >
                <ArrowLeft className="h-4 w-4 text-muted" />
              </button>
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10">
                <ClipboardList className="h-5 w-5 text-accent" />
              </div>
            )}
            <div>
              <h2 className="text-base font-bold text-ink">
                {page === 1 ? 'New Task' : 'Checklist Steps'}
              </h2>
              {page === 2 && title && (
                <p className="text-xs text-faint truncate max-w-[260px]">{title}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Step indicator */}
            {isChecklist && (
              <div className="flex items-center gap-1">
                <div className={cn('h-1.5 w-6 rounded-full transition-colors', page === 1 ? 'bg-accent/100' : 'bg-elevated')} />
                <div className={cn('h-1.5 w-6 rounded-full transition-colors', page === 2 ? 'bg-accent/100' : 'bg-elevated')} />
              </div>
            )}
            {/* Urgent toggle */}
            <button
              type="button"
              onClick={() => setUrgent(v => !v)}
              title={urgent ? 'High priority — click to remove' : 'Mark as high priority'}
              className="flex items-center gap-2"
            >
              <span className="text-sm leading-none">🚨</span>
              <div
                className="relative flex-shrink-0 rounded-full transition-colors duration-200"
                style={{ width: 44, height: 24, backgroundColor: urgent ? '#ef4444' : '#3A3A44' }}
              >
                <span
                  className="absolute rounded-full bg-white shadow-sm transition-all duration-200"
                  style={{ width: 18, height: 18, top: 3, left: urgent ? 23 : 3 }}
                />
              </div>
            </button>
            <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-elevated transition-colors">
              <X className="h-4 w-4 text-muted" />
            </button>
          </div>
        </div>

        {/* ── PAGE 1 ── */}
        {page === 1 && (
          <div className="overflow-y-auto flex-1 px-6 py-4 space-y-4">

            {/* Task type selector */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-ink">Task type</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => { setIsChecklist(false); setItems([]) }}
                  className={cn(
                    'flex items-center gap-2.5 px-3 py-2.5 rounded-xl border-2 transition-all hover:scale-[1.02]',
                    !isChecklist ? 'border-accent bg-accent/8' : 'border-line bg-surface hover:bg-elevated'
                  )}
                >
                  <ClipboardList className={cn('h-4 w-4 flex-shrink-0', !isChecklist ? 'text-accent' : 'text-faint')} />
                  <div className="text-left">
                    <p className={cn('text-xs font-bold', !isChecklist ? 'text-accent' : 'text-ink')}>Standard</p>
                    <p className="text-[10px] text-faint">Simple task</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => { setIsChecklist(true); setItems([]) }}
                  className={cn(
                    'flex items-center gap-2.5 px-3 py-2.5 rounded-xl border-2 transition-all hover:scale-[1.02]',
                    isChecklist ? 'border-accent bg-accent/8' : 'border-line bg-surface hover:bg-elevated'
                  )}
                >
                  <ListChecks className={cn('h-4 w-4 flex-shrink-0', isChecklist ? 'text-accent' : 'text-faint')} />
                  <div className="text-left">
                    <p className={cn('text-xs font-bold', isChecklist ? 'text-accent' : 'text-ink')}>With Steps</p>
                    <p className="text-[10px] text-faint">Add a checklist</p>
                  </div>
                </button>
              </div>
            </div>

            <Input
              label="Task title"
              placeholder="e.g. Daily safety inspection"
              value={title}
              onChange={e => { setTitle(e.target.value); setError('') }}
            />

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-ink">
                Description <span className="text-faint font-normal">(optional)</span>
              </label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Instructions or context..."
                rows={2}
                className="w-full rounded-xl border border-line bg-input px-4 py-3 text-sm text-ink placeholder:text-faint outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all resize-none"
              />
            </div>

            {/* Date range */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-ink">
                Schedule dates <span className="text-faint font-normal">(optional)</span>
              </label>
              <DateRangePicker
                startDate={dueDate}
                endDate={endDate}
                onChange={(start, end) => { setDueDate(start); setEndDate(end) }}
              />
              {dueDate && (
                <p className="text-xs text-accent">
                  {endDate
                    ? `Workers see this from ${new Date(dueDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} until ${new Date(endDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                    : `Visible to workers from ${new Date(dueDate + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}`
                  }
                </p>
              )}
            </div>

            {/* Assign to */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-ink">Assign to</label>

              {/* Assign to myself quick button */}
              {(() => {
                const me = teamMembers.find(m => m.id === currentUserId)
                if (!me) return null
                const isMeSelected = assigneeId === currentUserId
                return (
                  <button
                    type="button"
                    onClick={() => { setAssigneeId(isMeSelected ? '' : currentUserId); setAssignMode('none'); setError('') }}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all text-left hover:scale-[1.02]',
                      isMeSelected ? 'bg-accent/10 border-accent/40' : 'bg-elevated/60 border-line hover:border-accent/30'
                    )}
                  >
                    <div className={cn('flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold flex-shrink-0', isMeSelected ? 'bg-accent text-white' : 'bg-elevated text-muted')}>
                      {getInitials(me.full_name)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={cn('text-sm font-semibold', isMeSelected ? 'text-accent' : 'text-ink')}>
                        Assign to myself
                      </p>
                      <p className="text-xs text-faint">{me.full_name}</p>
                    </div>
                    {isMeSelected && <div className="h-2 w-2 rounded-full bg-accent flex-shrink-0" />}
                  </button>
                )
              })()}

              <div className="grid grid-cols-2 gap-2 rounded-xl bg-elevated p-1">
                <button
                  type="button"
                  onClick={() => { setAssignMode(m => m === 'group' ? 'none' : 'group'); setAssigneeId('') }}
                  className={cn(
                    'flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all hover:scale-[1.03]',
                    assignMode === 'group' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
                  )}
                >
                  <Users className="h-4 w-4" /> Group
                </button>
                <button
                  type="button"
                  onClick={() => { setAssignMode(m => m === 'individual' ? 'none' : 'individual'); setAssigneeId('') }}
                  className={cn(
                    'flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all hover:scale-[1.03]',
                    assignMode === 'individual' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
                  )}
                >
                  <User className="h-4 w-4" /> Individual
                </button>
              </div>

              {assignMode === 'individual' && (
                <div className="space-y-1.5">
                  {teamMembers.filter(m => m.id !== currentUserId).map(m => {
                    const selected = assigneeId === m.id
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => { setAssigneeId(selected ? '' : m.id); setError('') }}
                        className={cn(
                          'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all text-left hover:scale-[1.02]',
                          selected ? 'bg-accent/10 border-accent/40' : 'bg-surface border-line hover:border-line'
                        )}
                      >
                        <div className={cn('flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold flex-shrink-0', selected ? 'bg-accent/100 text-white' : 'bg-elevated text-muted')}>
                          {getInitials(m.full_name)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={cn('text-sm font-semibold', selected ? 'text-accent' : 'text-ink')}>{m.full_name}</p>
                          <p className="text-xs text-faint capitalize">{m.role.replace('_', ' ')}</p>
                        </div>
                        {selected && <div className="h-2 w-2 rounded-full bg-accent/100 flex-shrink-0" />}
                      </button>
                    )
                  })}
                </div>
              )}

              {assignMode === 'group' && (
                <div className="space-y-1.5">
                  {positions.length === 0 ? (
                    <p className="text-sm text-faint text-center py-3">No positions set up yet</p>
                  ) : positions.map(p => {
                    const val = `position:${p.id}`
                    const selected = assigneeId === val
                    const count = teamMembers.filter(m => m.position === p.id).length
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => { setAssigneeId(selected ? '' : val); setError('') }}
                        className={cn(
                          'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all text-left hover:scale-[1.02]',
                          selected ? 'bg-accent/10 border-accent/40' : 'bg-surface border-line hover:border-line'
                        )}
                      >
                        <div className={cn('flex h-9 w-9 items-center justify-center rounded-full flex-shrink-0', selected ? 'bg-accent/100' : 'bg-elevated')}>
                          <Users className={cn('h-4 w-4', selected ? 'text-white' : 'text-muted')} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={cn('text-sm font-semibold', selected ? 'text-accent' : 'text-ink')}>{p.name}</p>
                          <p className="text-xs text-faint">{count} {count === 1 ? 'member' : 'members'}</p>
                        </div>
                        {selected && <div className="h-2 w-2 rounded-full bg-accent/100 flex-shrink-0" />}
                      </button>
                    )
                  })}
                </div>
              )}

              {assignMode === 'none' && assigneeId && (
                <p className="text-xs text-accent font-medium px-1">
                  ✓ {assigneeId.startsWith('position:')
                    ? positions.find(p => `position:${p.id}` === assigneeId)?.name + ' (group)'
                    : teamMembers.find(m => m.id === assigneeId)?.full_name}
                </p>
              )}
            </div>

            {/* Repeatable toggle */}
            <div className={cn('rounded-xl border transition-all', repeatable ? 'bg-accent/10 border-accent/30' : 'bg-surface border-line')}>
              <button
                type="button"
                onClick={() => setRepeatable(r => !r)}
                className="w-full flex items-center justify-between px-4 py-3 hover:bg-black/[0.02] hover:scale-[1.01] rounded-xl transition-all duration-150"
              >
                <div className="flex items-center gap-3">
                  <RefreshCw className={cn('h-4 w-4 flex-shrink-0', repeatable ? 'text-accent' : 'text-faint')} />
                  <div className="text-left">
                    <p className={cn('text-sm font-medium', repeatable ? 'text-accent' : 'text-ink')}>Repeatable task</p>
                    <p className={cn('text-xs', repeatable ? 'text-accent' : 'text-faint')}>
                      {repeatable ? `Repeats ${type}` : 'One-time task'}
                    </p>
                  </div>
                </div>
                <div
                  className="relative flex-shrink-0 rounded-full transition-colors duration-200"
                  style={{ width: 44, height: 24, backgroundColor: repeatable ? '#4f46e5' : '#3A3A44' }}
                >
                  <span
                    className="absolute rounded-full bg-white shadow-sm transition-all duration-200"
                    style={{ width: 18, height: 18, top: 3, left: repeatable ? 23 : 3 }}
                  />
                </div>
              </button>
              {repeatable && (
                <div className="px-4 pb-3 grid grid-cols-4 gap-2">
                  {checklistTypes.map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setType(t)}
                      className={cn(
                        'py-1.5 rounded-lg text-xs font-medium border capitalize transition-all hover:scale-[1.04]',
                        type === t ? 'bg-accent text-white border-accent' : 'bg-surface text-accent border-accent/30 hover:border-accent'
                      )}
                    >{t}</button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── PAGE 2: CHECKLIST STEPS ── */}
        {page === 2 && (
          <div className="overflow-y-auto flex-1 px-6 py-4 space-y-4">
            {/* AI button */}
            <button
              type="button"
              onClick={handleGenerateSteps}
              disabled={aiLoading}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-line bg-elevated hover:bg-elevated/80 hover:scale-[1.02] transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-wait"
            >
              <Sparkles className={cn('h-4 w-4 flex-shrink-0', aiLoading ? 'animate-pulse text-violet-400' : 'text-violet-400')} />
              <span
                className="text-sm font-semibold bg-clip-text text-transparent"
                style={{ backgroundImage: 'linear-gradient(135deg, #6366f1, #a855f7, #ec4899, #22d3ee)' }}
              >
                {aiLoading ? 'Generating…' : items.length > 0 ? 'Regenerate with AI' : 'Generate steps with AI'}
              </span>
            </button>

            {/* Steps list */}
            <div className="space-y-2">
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={items.map(i => i.id)} strategy={verticalListSortingStrategy}>
                  {items.map((item, idx) => (
                    <SortableItem
                      key={item.id}
                      id={item.id}
                      idx={idx}
                      title={item.title}
                      onChange={val => setItems(prev => prev.map(i => i.id === item.id ? { ...i, title: val } : i))}
                      onRemove={() => setItems(prev => prev.filter(i => i.id !== item.id))}
                    />
                  ))}
                </SortableContext>
              </DndContext>

              {/* Add step input */}
              <div className="flex gap-2">
                <input
                  value={newItem}
                  onChange={e => setNewItem(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addItem() } }}
                  placeholder={items.length === 0 ? 'Add your first step…' : 'Add another step…'}
                  className="flex-1 rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-faint outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all"
                />
                <button
                  type="button"
                  onClick={addItem}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-white hover:bg-accent-hover transition-colors flex-shrink-0"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              {items.length === 0 && (
                <p className="text-xs text-center text-faint py-2">No steps yet — you can still create the task and add them later</p>
              )}
            </div>
          </div>
        )}

        {/* ── FOOTER ── */}
        <div className="flex-shrink-0 px-6 py-4 border-t border-line-soft space-y-3">
          {error && (
            <div className="rounded-xl bg-danger/10 border border-danger/25 px-4 py-2.5">
              <p className="text-sm text-danger">{error}</p>
            </div>
          )}

          {page === 1 && (
            <div className="flex gap-3">
              <button type="button" onClick={onClose}
                className="flex-1 py-3 rounded-xl text-sm font-medium text-muted bg-elevated hover:bg-elevated hover:scale-[1.02] transition-all duration-150">
                Cancel
              </button>
              {isChecklist ? (
                <OriginButton
                  onClick={handleNext}
                  className="flex-1 py-3 h-auto rounded-xl text-sm font-semibold"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </OriginButton>
              ) : (
                <OriginButton loading={loading} className="flex-1 py-3 h-auto rounded-xl text-sm font-semibold" onClick={() => handleSubmit()}>
                  Create task
                </OriginButton>
              )}
            </div>
          )}

          {page === 2 && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleSubmit(true)}
                disabled={loading}
                className="flex-1 py-3 rounded-xl text-sm font-medium text-muted bg-elevated hover:bg-elevated hover:scale-[1.02] transition-all duration-150 disabled:opacity-50"
              >
                Save draft
              </button>
              <OriginButton loading={loading} className="flex-1 py-3 h-auto rounded-xl text-sm font-semibold" onClick={() => handleSubmit()}>
                Create task
              </OriginButton>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
