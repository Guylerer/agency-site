'use client'

import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { createClient } from '@/lib/supabase-browser'
import { markTaskDone, approveTask, rejectTask, updateTaskItems, updateTask, type TaskItem } from '@/app/actions/tasks'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/badge'
import { TaskStatus } from '@/types'
import { X, CheckCircle2, XCircle, Clock, Calendar, User, ChevronRight, AlertCircle, AlertTriangle, ListChecks, Loader2, Save, Plus, Pencil, GripVertical, Paperclip } from 'lucide-react'
import { AttachmentZone } from '@/components/calendar/attachment-zone'
import { updateTaskCheckedItems } from '@/app/actions/tasks'
import { getInitials, cn } from '@/lib/utils'
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

interface ChecklistItem {
  id: string
  title: string
  description?: string | null
  order_index: number
}

interface Task {
  id: string
  title: string
  description?: string | null
  status: number
  checklist_type: string
  department?: string | null
  days_open: number
  assignee_id: string
  manager_id: string
  priority?: string | null
  due_date?: string | null
  checklist_id?: string | null
  checked_items?: string[] | null
  task_items?: TaskItem[] | null
  rejection_reason?: string | null
  company_id?: string | null
}

interface TaskDetailModalProps {
  task: Task
  assigneeName: string
  managerName: string
  currentUserId: string
  onClose: () => void
  onUpdate: () => void
  onSaved?: (taskId: string, checkedItems: string[]) => void
  onTaskItemsSaved?: (taskId: string, taskItems: TaskItem[]) => void
}

const priorityConfig = {
  urgent: { label: 'Urgent', pill: 'bg-danger/15 text-red-300' },
  medium: { label: 'Medium', pill: 'bg-amber-500/15 text-amber-300' },
  low:    { label: 'Low',    pill: 'bg-elevated text-muted' },
}

function formatDate(iso: string) {
  const d = new Date(iso)
  const today    = new Date()
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1)
  if (d.toDateString() === today.toDateString())    return 'Today'
  if (d.toDateString() === tomorrow.toDateString()) return 'Tomorrow'
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function isOverdue(due_date: string | null | undefined, status: number) {
  if (!due_date || status === 1) return false
  return new Date(due_date) < new Date()
}

function SortableEditItem({ item, onChange, onRemove }: {
  item: TaskItem
  onChange: (id: string, value: string) => void
  onRemove: (id: string) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id })
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }
  return (
    <div ref={setNodeRef} style={style} className="flex items-center gap-2">
      <button type="button" {...attributes} {...listeners} className="flex h-7 w-5 items-center justify-center text-faint hover:text-muted cursor-grab active:cursor-grabbing flex-shrink-0">
        <GripVertical className="h-4 w-4" />
      </button>
      <input
        value={item.title}
        onChange={e => onChange(item.id, e.target.value)}
        className="flex-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all"
      />
      <button
        type="button"
        onClick={() => onRemove(item.id)}
        className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-danger/10 text-faint hover:text-danger transition-colors flex-shrink-0"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

export function TaskDetailModal({ task, assigneeName, managerName, currentUserId, onClose, onUpdate, onSaved, onTaskItemsSaved }: TaskDetailModalProps) {
  const [mounted, setMounted] = useState(false)
  const [loading, setLoading] = useState<string | null>(null)
  const [showRejectForm, setShowRejectForm] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectNewItems, setRejectNewItems] = useState<TaskItem[]>([])
  const [rejectNewItemInput, setRejectNewItemInput] = useState('')
  const [showReasonInput, setShowReasonInput] = useState(false)
  const [error, setError] = useState('')
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([])
  const [savedCheckedItems, setSavedCheckedItems] = useState<string[]>(task.checked_items ?? [])
  const [localCheckedItems, setLocalCheckedItems] = useState<string[]>(task.checked_items ?? [])
  const [localTaskItems, setLocalTaskItems] = useState<TaskItem[]>(task.task_items ?? [])
  const [savedTaskItems, setSavedTaskItems] = useState<TaskItem[]>(task.task_items ?? [])
  const [savingProgress, setSavingProgress] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  // Edit mode state
  const [isEditing, setIsEditing] = useState(false)
  const [editTitle, setEditTitle] = useState(task.title)
  const [editDescription, setEditDescription] = useState(task.description ?? '')
  const [editUrgent, setEditUrgent] = useState(task.priority === 'urgent')
  const [editItems, setEditItems] = useState<TaskItem[]>(task.task_items ?? [])
  const [editNewItemInput, setEditNewItemInput] = useState('')

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  const handleEditDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (over && active.id !== over.id) {
      setEditItems(prev => {
        const oldIndex = prev.findIndex(i => i.id === active.id)
        const newIndex = prev.findIndex(i => i.id === over.id)
        return arrayMove(prev, oldIndex, newIndex)
      })
    }
  }

  const addEditItem = () => {
    if (!editNewItemInput.trim()) return
    setEditItems(prev => [...prev, { id: crypto.randomUUID(), title: editNewItemInput.trim(), checked: false }])
    setEditNewItemInput('')
  }

  const handleSaveEdit = async () => {
    if (!editTitle.trim()) return
    setLoading('edit')
    setError('')
    try {
      await updateTask(task.id, {
        title: editTitle.trim(),
        description: editDescription.trim() || null,
        priority: editUrgent ? 'urgent' : null,
        task_items: editItems.length > 0 ? editItems : null,
      })
      onUpdate()
      onClose()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save changes')
      setLoading(null)
    }
  }

  const useTaskItems = (task.task_items?.length ?? 0) > 0

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (useTaskItems || !task.checklist_id) return
    const supabase = createClient()
    supabase
      .from('checklist_items')
      .select('id, title, description, order_index')
      .eq('checklist_id', task.checklist_id)
      .order('order_index', { ascending: true })
      .then(({ data }) => setChecklistItems(data ?? []))
  }, [task.checklist_id, useTaskItems])

  const displayItems: { id: string; title: string; description?: string | null; checked: boolean; savedChecked: boolean }[] =
    useTaskItems
      ? localTaskItems.map(i => ({
          id: i.id,
          title: i.title,
          checked: i.checked,
          savedChecked: savedTaskItems.find(s => s.id === i.id)?.checked ?? false,
        }))
      : checklistItems.map(i => ({
          id: i.id,
          title: i.title,
          description: i.description,
          checked: localCheckedItems.includes(i.id),
          savedChecked: savedCheckedItems.includes(i.id),
        }))

  const hasUnsaved = useTaskItems
    ? JSON.stringify(localTaskItems) !== JSON.stringify(savedTaskItems)
    : JSON.stringify([...localCheckedItems].sort()) !== JSON.stringify([...savedCheckedItems].sort())

  const toggleItem = (itemId: string) => {
    if (task.status !== 3) return
    if (useTaskItems) {
      setLocalTaskItems(prev => prev.map(i => i.id === itemId ? { ...i, checked: !i.checked } : i))
    } else {
      setLocalCheckedItems(prev =>
        prev.includes(itemId) ? prev.filter(id => id !== itemId) : [...prev, itemId]
      )
    }
  }

  const handleSaveProgress = async () => {
    setSavingProgress(true)
    try {
      if (useTaskItems) {
        await updateTaskItems(task.id, localTaskItems)
        setSavedTaskItems([...localTaskItems])
        onTaskItemsSaved?.(task.id, localTaskItems)
      } else {
        await updateTaskCheckedItems(task.id, localCheckedItems)
        setSavedCheckedItems(localCheckedItems)
        onSaved?.(task.id, localCheckedItems)
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save')
    } finally {
      setSavingProgress(false)
    }
  }

  const savedCheckedCount = useTaskItems
    ? savedTaskItems.filter(i => i.checked).length
    : savedCheckedItems.length

  const totalItems = displayItems.length
  const allSavedAndChecked = totalItems > 0 && savedCheckedCount >= totalItems && !hasUnsaved

  const isAssignee = task.assignee_id === currentUserId
  const isManager  = task.manager_id  === currentUserId
  const overdue    = isOverdue(task.due_date, task.status)
  const pri        = priorityConfig[task.priority as keyof typeof priorityConfig]

  const handleMarkDone = async () => {
    setLoading('done')
    setError('')
    setShowConfirm(false)
    try {
      await markTaskDone(task.id)
      onUpdate()
      onClose()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
      setLoading(null)
    }
  }

  const handleApprove = async () => {
    setLoading('approve')
    setError('')
    try {
      await approveTask(task.id)
      onUpdate()
      onClose()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
      setLoading(null)
    }
  }

  const handleReject = async () => {
    setLoading('reject')
    setError('')
    try {
      await rejectTask(task.id, rejectReason.trim(), rejectNewItems)
      onUpdate()
      onClose()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
      setLoading(null)
    }
  }

  const addRejectItem = () => {
    if (!rejectNewItemInput.trim()) return
    setRejectNewItems(prev => [...prev, { id: crypto.randomUUID(), title: rejectNewItemInput.trim(), checked: false }])
    setRejectNewItemInput('')
  }

  const modal = (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full sm:max-w-md bg-surface sm:rounded-3xl rounded-t-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Drag handle (mobile) */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden flex-shrink-0">
          <div className="w-10 h-1 rounded-full bg-elevated" />
        </div>

        {/* ── EDIT MODE ── */}
        {isEditing ? (
          <>
            {/* Edit header */}
            <div className="flex items-center justify-between px-6 pt-4 pb-3 border-b border-line-soft flex-shrink-0">
              <h2 className="text-base font-bold text-ink">Edit Task</h2>
              <button
                onClick={() => { setIsEditing(false); setError('') }}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-elevated transition-colors"
              >
                <X className="h-4 w-4 text-muted" />
              </button>
            </div>

            {/* Edit form */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {/* Title */}
              <div>
                <label className="text-xs font-semibold text-muted uppercase tracking-wide">Title</label>
                <input
                  value={editTitle}
                  onChange={e => setEditTitle(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-line px-4 py-2.5 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all"
                  placeholder="Task title"
                />
              </div>

              {/* Description */}
              <div>
                <label className="text-xs font-semibold text-muted uppercase tracking-wide">Description</label>
                <textarea
                  value={editDescription}
                  onChange={e => setEditDescription(e.target.value)}
                  rows={3}
                  className="mt-1.5 w-full rounded-xl border border-line px-4 py-2.5 text-sm text-ink placeholder:text-faint outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all resize-none"
                  placeholder="Optional description…"
                />
              </div>

              {/* Urgent toggle */}
              <button
                type="button"
                onClick={() => setEditUrgent(v => !v)}
                className={cn(
                  'w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-all',
                  editUrgent ? 'bg-danger/10 border-danger/40' : 'bg-surface border-line hover:bg-elevated'
                )}
              >
                <span className={cn('text-sm font-semibold', editUrgent ? 'text-red-300' : 'text-muted')}>
                  High priority
                </span>
                <div
                  className="relative flex-shrink-0 rounded-full transition-colors duration-200"
                  style={{ width: 36, height: 20, backgroundColor: editUrgent ? '#ef4444' : '#3A3A44' }}
                >
                  <span
                    className="absolute rounded-full bg-white shadow-sm transition-all duration-200"
                    style={{ width: 14, height: 14, top: 3, left: editUrgent ? 19 : 3 }}
                  />
                </div>
              </button>

              {/* Steps editor (only if task has task_items) */}
              {(useTaskItems || editItems.length > 0) && (
                <div>
                  <label className="text-xs font-semibold text-muted uppercase tracking-wide">Checklist Steps</label>
                  <div className="mt-2 space-y-2">
                    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleEditDragEnd}>
                      <SortableContext items={editItems.map(i => i.id)} strategy={verticalListSortingStrategy}>
                        {editItems.map(item => (
                          <SortableEditItem
                            key={item.id}
                            item={item}
                            onChange={(id, val) => setEditItems(prev => prev.map(i => i.id === id ? { ...i, title: val } : i))}
                            onRemove={id => setEditItems(prev => prev.filter(i => i.id !== id))}
                          />
                        ))}
                      </SortableContext>
                    </DndContext>

                    <div className="flex gap-2">
                      <input
                        value={editNewItemInput}
                        onChange={e => setEditNewItemInput(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addEditItem() } }}
                        placeholder="Add a step…"
                        className="flex-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink placeholder:text-faint outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all"
                      />
                      <button
                        type="button"
                        onClick={addEditItem}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-elevated hover:bg-line text-muted transition-colors flex-shrink-0"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <div className="rounded-xl bg-danger/10 border border-danger/25 px-4 py-3">
                  <p className="text-sm text-danger">{error}</p>
                </div>
              )}
            </div>

            {/* Edit footer */}
            <div className="px-6 py-4 border-t border-line-soft flex gap-3 flex-shrink-0">
              <button
                onClick={() => { setIsEditing(false); setError('') }}
                className="flex-1 py-3 rounded-xl text-sm font-medium text-muted bg-elevated hover:bg-elevated transition-colors"
              >
                Cancel
              </button>
              <Button
                onClick={handleSaveEdit}
                loading={loading === 'edit'}
                disabled={!editTitle.trim()}
                className="flex-1"
                size="lg"
              >
                <Save className="h-4 w-4" />
                Save changes
              </Button>
            </div>
          </>
        ) : (
          /* ── VIEW MODE ── */
          <>
            {/* Priority bar */}
            {task.priority === 'urgent' && (
              <div className="h-1 w-full bg-[#E5484D] flex-shrink-0" />
            )}

            {/* Header */}
            <div className="flex items-start justify-between px-6 pt-4 pb-3 flex-shrink-0">
              <div className="flex-1 pr-4">
                <div className="flex items-center gap-2 flex-wrap mb-1.5">
                  <StatusBadge status={task.status as TaskStatus} />
                  {pri && (
                    <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide', pri.pill)}>
                      {pri.label}
                    </span>
                  )}
                  {overdue && (
                    <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-danger/15 text-red-300 uppercase tracking-wide">
                      <AlertTriangle className="h-2.5 w-2.5" /> Overdue
                    </span>
                  )}
                </div>
                <h2 className="text-base font-bold text-ink leading-snug">{task.title}</h2>
                {task.description && (
                  <p className="text-sm text-muted mt-1.5 leading-relaxed">{task.description}</p>
                )}
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                {isManager && (
                  <button
                    onClick={() => {
                      setEditTitle(task.title)
                      setEditDescription(task.description ?? '')
                      setEditUrgent(task.priority === 'urgent')
                      setEditItems(task.task_items ? [...task.task_items] : [])
                      setEditNewItemInput('')
                      setError('')
                      setIsEditing(true)
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-elevated transition-colors"
                    title="Edit task"
                  >
                    <Pencil className="h-4 w-4 text-faint" />
                  </button>
                )}
                <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-elevated transition-colors">
                  <X className="h-4 w-4 text-muted" />
                </button>
              </div>
            </div>

            {/* Info rows */}
            <div className="px-6 py-3 space-y-3 border-t border-b border-line-soft flex-shrink-0">
              <div className="flex items-center gap-2 text-sm">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/15 text-accent text-xs font-bold flex-shrink-0">
                  {getInitials(assigneeName)}
                </div>
                <span className="text-ink font-medium">{assigneeName}</span>
                <ChevronRight className="h-4 w-4 text-faint" />
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-elevated text-muted text-xs font-bold flex-shrink-0">
                  {getInitials(managerName)}
                </div>
                <span className="text-muted">{managerName}</span>
                {task.status === 1 && <CheckCircle2 className="h-4 w-4 text-emerald-500 ml-1" />}
              </div>

              <div className="flex items-center gap-4 flex-wrap text-xs text-faint">
                <span className="flex items-center gap-1 capitalize">
                  <Calendar className="h-3.5 w-3.5" />
                  {task.checklist_type}
                </span>
                {task.due_date && (
                  <span className={cn('flex items-center gap-1 font-medium', overdue ? 'text-danger' : 'text-faint')}>
                    <Clock className="h-3.5 w-3.5" />
                    Due {formatDate(task.due_date)}
                  </span>
                )}
                {!task.due_date && task.days_open > 0 && (
                  <span className={cn('flex items-center gap-1 font-medium', task.days_open > 3 ? 'text-danger' : 'text-faint')}>
                    <Clock className="h-3.5 w-3.5" />
                    {task.days_open} day{task.days_open !== 1 ? 's' : ''} open
                  </span>
                )}
                {task.department && (
                  <span className="bg-elevated px-2 py-0.5 rounded-full">{task.department}</span>
                )}
              </div>
            </div>

            {/* Checklist items */}
            {displayItems.length > 0 && (
              <div className="flex-shrink-0 border-b border-line-soft">
                <div className="px-6 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ListChecks className="h-4 w-4 text-accent flex-shrink-0" />
                    <p className="text-xs font-bold text-muted uppercase tracking-wider">Steps</p>
                  </div>
                  <span className={cn(
                    'text-xs font-semibold px-2 py-0.5 rounded-full',
                    allSavedAndChecked ? 'bg-emerald-500/15 text-emerald-300' : 'bg-elevated text-muted'
                  )}>
                    {savedCheckedCount}/{totalItems}
                  </span>
                </div>

                <div className="mx-6 mb-1 flex justify-end">
                  <span className={cn('text-[11px] font-semibold tabular-nums', savedCheckedCount === totalItems ? 'text-emerald-400' : 'text-faint')}>
                    {totalItems > 0 ? Math.round((savedCheckedCount / totalItems) * 100) : 0}%
                  </span>
                </div>
                <div className="mx-6 mb-3 h-1.5 rounded-full bg-elevated overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                    style={{ width: totalItems > 0 ? `${(savedCheckedCount / totalItems) * 100}%` : '0%' }}
                  />
                </div>

                <div className="divide-y divide-line-soft max-h-48 overflow-y-auto">
                  {displayItems.map((item) => {
                    const isPending = item.checked !== item.savedChecked
                    const canToggle = task.status === 3
                    return (
                      <button
                        key={item.id}
                        onClick={() => canToggle && toggleItem(item.id)}
                        disabled={!canToggle}
                        className={cn(
                          'w-full flex items-start gap-3 px-6 py-3 text-left transition-colors',
                          canToggle ? 'hover:bg-elevated active:bg-elevated' : 'cursor-default',
                          item.checked ? 'bg-emerald-500/10' : ''
                        )}
                      >
                        <div className={cn(
                          'flex h-5 w-5 items-center justify-center rounded-md border-2 flex-shrink-0 mt-0.5 transition-all',
                          item.checked && item.savedChecked ? 'border-emerald-500 bg-emerald-500'
                          : item.checked                    ? 'border-accent bg-accent/10'
                                                            : 'border-line bg-surface'
                        )}>
                          {item.checked && item.savedChecked
                            ? <CheckCircle2 className="h-3.5 w-3.5 text-white" />
                            : item.checked
                              ? <div className="h-2.5 w-2.5 rounded-sm bg-accent" />
                              : null
                          }
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={cn(
                            'text-sm leading-snug transition-colors',
                            item.checked && item.savedChecked ? 'text-faint line-through' : 'text-ink font-medium'
                          )}>
                            {item.title}
                          </p>
                          {item.description && (
                            <p className="text-xs text-faint mt-0.5 leading-relaxed">{item.description}</p>
                          )}
                        </div>
                        {isPending && (
                          <span className="text-[10px] font-semibold text-accent flex-shrink-0 mt-1">unsaved</span>
                        )}
                      </button>
                    )
                  })}
                </div>

                {hasUnsaved && task.status === 3 && isAssignee && (
                  <div className="px-6 pb-3 pt-2">
                    <button
                      onClick={handleSaveProgress}
                      disabled={savingProgress}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent-hover active:scale-[0.98] disabled:opacity-60 transition-all"
                    >
                      {savingProgress
                        ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</>
                        : <><Save className="h-4 w-4" /> Save progress</>
                      }
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Attachments */}
            <div className="flex-shrink-0 border-b border-line-soft">
              <details className="group">
                <summary className="flex items-center justify-between px-6 py-3 cursor-pointer list-none hover:bg-elevated/50 transition-colors">
                  <div className="flex items-center gap-2">
                    <Paperclip className="h-4 w-4 text-faint flex-shrink-0" />
                    <p className="text-xs font-bold text-muted uppercase tracking-wider">Attachments</p>
                  </div>
                  <span className="text-xs text-faint group-open:rotate-180 transition-transform">▾</span>
                </summary>
                <div className="px-6 pb-4 pt-1">
                  <AttachmentZone taskId={task.id} companyId={task.company_id ?? ''} />
                </div>
              </details>
            </div>

            {/* Actions */}
            <div className="px-6 py-5 space-y-3 overflow-y-auto">

              {/* WORKER ACTIONS */}
              {isAssignee && task.status === 3 && !showConfirm && (
                displayItems.length > 0 && !allSavedAndChecked ? (
                  <div className="space-y-2">
                    <div className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-elevated text-faint text-sm font-semibold cursor-not-allowed">
                      <CheckCircle2 className="h-4 w-4" />
                      Submit for Approval
                    </div>
                    <p className="text-xs text-center text-faint">
                      {hasUnsaved
                        ? 'Save your progress first'
                        : `Complete all ${totalItems} steps first · ${totalItems - savedCheckedCount} remaining`
                      }
                    </p>
                  </div>
                ) : !showConfirm ? (
                  <Button onClick={() => setShowConfirm(true)} loading={false} className="w-full" size="lg">
                    <CheckCircle2 className="h-4 w-4" />
                    Submit for Approval
                  </Button>
                ) : null
              )}

              {/* Confirmation dialog */}
              {isAssignee && task.status === 3 && showConfirm && (
                <div className="rounded-2xl bg-accent/10 border border-accent/30 p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 flex-shrink-0">
                      <CheckCircle2 className="h-5 w-5 text-accent" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-ink">Submit for approval?</p>
                      <p className="text-xs text-accent mt-0.5 leading-relaxed">
                        This will notify {managerName} that your task is ready for review. You won&apos;t be able to make changes after submitting.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setShowConfirm(false)}
                      className="flex-1 py-2.5 rounded-xl text-sm font-medium text-muted bg-surface border border-line hover:bg-elevated transition-colors"
                    >
                      Cancel
                    </button>
                    <Button
                      onClick={handleMarkDone}
                      loading={loading === 'done'}
                      className="flex-1 bg-accent hover:bg-accent-hover"
                      size="lg"
                    >
                      Yes, submit
                    </Button>
                  </div>
                </div>
              )}

              {isAssignee && task.status === 3 && task.rejection_reason && (
                <div className="flex items-start gap-3 rounded-2xl bg-danger/10 border border-danger/25 px-4 py-3">
                  <XCircle className="h-5 w-5 text-danger flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-red-300">Task was sent back</p>
                    <p className="text-xs text-danger mt-0.5">From {managerName}:</p>
                    <p className="text-sm text-red-300 mt-1 leading-snug">{task.rejection_reason}</p>
                  </div>
                </div>
              )}

              {isAssignee && task.status === 1 && (
                <div className="flex items-center gap-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-500 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-emerald-300">Approved!</p>
                    <p className="text-xs text-emerald-400 mt-0.5">Approved by {managerName}</p>
                  </div>
                </div>
              )}

              {/* MANAGER ACTIONS */}
              {isManager && task.status === 2 && !showRejectForm && (
                <div className="space-y-3">
                  <div className="flex gap-3">
                    <button
                      onClick={() => setShowRejectForm(true)}
                      className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold text-danger bg-danger/10 border border-danger/25 hover:bg-danger/15 transition-colors"
                    >
                      <XCircle className="h-4 w-4" />
                      Reject
                    </button>
                    <Button onClick={handleApprove} loading={loading === 'approve'} className="flex-1 bg-emerald-600 hover:bg-emerald-700" size="lg">
                      <CheckCircle2 className="h-4 w-4" />
                      Approve
                    </Button>
                  </div>
                </div>
              )}

              {isAssignee && task.status === 2 && (
                <div className="flex items-center gap-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 px-4 py-3">
                  <AlertCircle className="h-5 w-5 text-amber-400 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-amber-300">Awaiting approval</p>
                    <p className="text-xs text-amber-400 mt-0.5">Waiting for {managerName} to review</p>
                  </div>
                </div>
              )}

              {isManager && showRejectForm && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-line bg-elevated p-3 space-y-2">
                    <p className="text-xs font-semibold text-muted uppercase tracking-wide">
                      Add steps for the worker <span className="font-normal normal-case text-faint">(optional)</span>
                    </p>

                    {rejectNewItems.length > 0 && (
                      <div className="space-y-1.5">
                        {rejectNewItems.map((item, idx) => (
                          <div key={item.id} className="flex items-center gap-2">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-danger/15 text-danger text-[10px] font-bold flex-shrink-0">
                              {idx + 1}
                            </span>
                            <input
                              value={item.title}
                              onChange={e => setRejectNewItems(prev => prev.map(i => i.id === item.id ? { ...i, title: e.target.value } : i))}
                              className="flex-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink outline-none focus:border-danger/50 focus:ring-2 focus:ring-danger/30 transition-all"
                            />
                            <button
                              type="button"
                              onClick={() => setRejectNewItems(prev => prev.filter(i => i.id !== item.id))}
                              className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-danger/10 text-faint hover:text-danger transition-colors flex-shrink-0"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        value={rejectNewItemInput}
                        onChange={e => setRejectNewItemInput(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addRejectItem() } }}
                        placeholder="e.g. Clean the floor again"
                        className="flex-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink placeholder:text-faint outline-none focus:border-danger/50 focus:ring-2 focus:ring-danger/30 transition-all"
                      />
                      <button
                        type="button"
                        onClick={addRejectItem}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-elevated hover:bg-line text-muted transition-colors flex-shrink-0"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => { setShowReasonInput(v => !v); if (showReasonInput) setRejectReason('') }}
                    className={cn(
                      'w-full flex items-center justify-between px-4 py-2.5 rounded-xl border text-sm transition-all',
                      showReasonInput ? 'bg-elevated border-line' : 'bg-surface border-line hover:bg-elevated'
                    )}
                  >
                    <span className={cn('font-medium', showReasonInput ? 'text-ink' : 'text-muted')}>
                      Add reason for rejection
                    </span>
                    <div
                      className="relative flex-shrink-0 rounded-full transition-colors duration-200"
                      style={{ width: 36, height: 20, backgroundColor: showReasonInput ? '#64748b' : '#3A3A44' }}
                    >
                      <span
                        className="absolute rounded-full bg-white shadow-sm transition-all duration-200"
                        style={{ width: 14, height: 14, top: 3, left: showReasonInput ? 19 : 3 }}
                      />
                    </div>
                  </button>

                  {showReasonInput && (
                    <textarea
                      value={rejectReason}
                      onChange={e => { setRejectReason(e.target.value); setError('') }}
                      placeholder="Explain what needs to be fixed..."
                      rows={2}
                      autoFocus
                      className="w-full rounded-xl border border-line px-4 py-3 text-sm text-ink placeholder:text-faint outline-none focus:border-danger/50 focus:ring-2 focus:ring-danger/30 transition-all resize-none"
                    />
                  )}

                  <div className="flex gap-3">
                    <button
                      onClick={() => { setShowRejectForm(false); setRejectReason(''); setRejectNewItems([]); setRejectNewItemInput(''); setShowReasonInput(false); setError('') }}
                      className="flex-1 py-3 rounded-xl text-sm font-medium text-muted bg-elevated hover:bg-elevated transition-colors"
                    >
                      Cancel
                    </button>
                    <Button onClick={handleReject} loading={loading === 'reject'} className="flex-1 bg-[#E5484D] hover:bg-[#DC3D43]" size="lg">
                      Send back
                    </Button>
                  </div>
                </div>
              )}

              {isManager && task.status === 3 && (
                <div className="rounded-2xl bg-elevated border border-line px-4 py-3">
                  <p className="text-sm text-muted text-center">Task is in progress — waiting for worker to submit</p>
                </div>
              )}

              {isManager && task.status === 1 && (
                <div className="flex items-center gap-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-500 flex-shrink-0" />
                  <p className="text-sm font-semibold text-emerald-300">You approved this task</p>
                </div>
              )}

              {!isAssignee && !isManager && (
                <div className="rounded-2xl bg-elevated border border-line-soft px-4 py-3">
                  <div className="flex items-center gap-2 text-xs text-faint">
                    <User className="h-3.5 w-3.5" />
                    <span>You are viewing this task as an observer</span>
                  </div>
                </div>
              )}

              {error && (
                <div className="rounded-xl bg-danger/10 border border-danger/25 px-4 py-3">
                  <p className="text-sm text-danger">{error}</p>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )

  if (!mounted) return null
  return createPortal(modal, document.body)
}
