'use client'

import { useState, useMemo, useRef, useTransition, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { TopBar } from '@/components/layout/top-bar'
import { ChevronLeft, ChevronRight, CheckCircle2, ListChecks, Plus, FileText, Clock, Trash2, RefreshCw, X, Pencil, Lock, Unlock, CalendarDays } from 'lucide-react'
import { cn } from '@/lib/utils'
import { TaskDetailModal } from '@/components/modals/task-detail-modal'
import { AddTaskModal } from '@/components/modals/add-task-modal'
import { AddEventModal } from '@/components/calendar/add-event-modal'
import { createCalendarNote, updateCalendarNote, deleteCalendarNote, lockCalendarNote, unlockCalendarNote } from '@/app/actions/calendar-notes'
import { PinModal } from '@/components/modals/pin-modal'
import type { CalendarNote } from '@/app/actions/calendar-notes'
import type { CalendarEvent } from '@/app/actions/events'
import { StatusBadge } from '@/components/ui/badge'
import { OriginButton } from '@/components/ui/origin-button'
import type { TaskStatus } from '@/types'

// ── Calendar note modal ──────────────────────────────────────────────────────
const NOTE_COLORS = [
  { bar: 'bg-violet-400', ring: 'ring-violet-400/30' },
  { bar: 'bg-amber-400',  ring: 'ring-amber-400/30' },
  { bar: 'bg-accent',     ring: 'ring-accent/30' },
  { bar: 'bg-emerald-400',ring: 'ring-emerald-400/30' },
  { bar: 'bg-pink-400',   ring: 'ring-pink-400/30' },
]

function dateColor(dateKey: string) {
  let hash = 0
  for (let i = 0; i < dateKey.length; i++) hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0
  return NOTE_COLORS[hash % NOTE_COLORS.length]
}

function CalendarNoteModal({
  dateKey, note, colorIndex, onClose, onSave, onDelete, onLock, onUnlock, isPending,
}: {
  dateKey: string
  note: CalendarNote | null
  colorIndex: number
  onClose: () => void
  onSave: (title: string, content: string) => void
  onDelete: () => void
  onLock: (pin: string) => void
  onUnlock: () => void
  isPending: boolean
}) {
  const [title,        setTitle]        = useState(note?.title   ?? '')
  const [content,      setContent]      = useState(note?.content ?? '')
  const [isLocked,     setIsLocked]     = useState(note?.is_locked ?? false)
  const [showPinModal, setShowPinModal] = useState(false)
  const color = NOTE_COLORS[colorIndex % NOTE_COLORS.length]
  const titleRef   = useRef<HTMLInputElement>(null)
  const contentRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    setTimeout(() => (note?.title ? contentRef.current : titleRef.current)?.focus(), 50)
  }, [note])

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && !showPinModal) onClose() }
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [onClose, showPinModal])

  const [y, m, d] = dateKey.split('-').map(Number)
  const dateLabel = new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

  const handleDone = () => {
    if (!title.trim() && !content.trim()) { onClose(); return }
    onSave(title, content)
  }

  const handleLockSubmit = (pin: string) => {
    setIsLocked(true)
    setShowPinModal(false)
    onLock(pin)
  }

  const handleUnlock = () => {
    setIsLocked(false)
    onUnlock()
  }

  return createPortal(
    <>
      <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 sm:p-8">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleDone} />
        <div className="relative w-full max-w-lg bg-surface rounded-xl shadow-2xl flex flex-col overflow-hidden" style={{ maxHeight: 'calc(100vh - 64px)' }}>

          <div className="flex items-center gap-3 px-6 py-4 border-b border-line-soft flex-shrink-0">
            <span className={cn('w-[3px] h-5 rounded-full flex-shrink-0', color.bar)} />
            <div className="flex-1 min-w-0">
              <p className="text-xs text-faint">{dateLabel}</p>
              <input
                ref={titleRef}
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Note title…"
                className="w-full text-base font-bold text-ink bg-transparent border-none outline-none placeholder:text-faint mt-0.5"
              />
            </div>
            <div className="flex items-center gap-1">
              {isPending && <span className="text-[10px] text-faint mr-1">Saving…</span>}
              {note && (
                <button
                  onClick={() => { onDelete(); onClose() }}
                  className="h-8 w-8 flex items-center justify-center rounded-xl text-faint hover:text-danger hover:bg-danger/10 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button onClick={handleDone} className="h-8 w-8 flex items-center justify-center rounded-xl text-faint hover:text-ink hover:bg-elevated transition-colors">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            <textarea
              ref={contentRef}
              value={content}
              onChange={e => setContent(e.target.value)}
              placeholder="Write anything…"
              className="w-full min-h-52 text-sm text-ink bg-transparent border-none outline-none resize-none placeholder:text-faint leading-relaxed"
            />
          </div>

          <div className="flex items-center justify-between px-6 py-3 border-t border-line-soft flex-shrink-0">
            {note ? (
              isLocked ? (
                <button
                  onClick={handleUnlock}
                  className="flex items-center gap-1.5 px-3 h-8 rounded-xl bg-elevated text-muted text-xs font-medium hover:text-ink transition-colors"
                >
                  <Unlock className="h-3.5 w-3.5" /> Remove lock
                </button>
              ) : (
                <button
                  onClick={() => setShowPinModal(true)}
                  className="flex items-center gap-1.5 px-3 h-8 rounded-xl bg-elevated text-muted text-xs font-medium hover:text-ink transition-colors"
                >
                  <Lock className="h-3.5 w-3.5" /> Lock note
                </button>
              )
            ) : <div />}
            <button
              onClick={handleDone}
              className="px-4 h-8 rounded-xl bg-accent text-white text-xs font-semibold hover:bg-accent-hover transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
      {showPinModal && (
        <PinModal
          mode="set"
          onSubmit={(pin) => handleLockSubmit(pin)}
          onClose={() => setShowPinModal(false)}
        />
      )}
    </>,
    document.body
  )
}

interface Task {
  id: string
  title: string
  description?: string | null
  status: number
  checklist_type: string
  department?: string | null
  days_open: number
  priority?: string | null
  due_date?: string | null
  completed_at?: string | null
  assignee_id: string
  manager_id: string
  checklist_id?: string | null
  checked_items?: string[] | null
  task_items?: { id: string; title: string; checked: boolean }[] | null
  rejection_reason?: string | null
  created_at?: string | null
}

interface ScheduledTask {
  id: string
  title: string
  description?: string | null
  status: number
  checklist_type?: string
  department?: string | null
  days_open?: number
  priority?: string | null
  due_date: string
  assignee_id: string
  manager_id: string
  checklist_id?: string | null
  checked_items?: string[] | null
  task_items?: any[] | null
  rejection_reason?: string | null
}

interface RepeatableTask {
  id: string
  title: string
  description?: string | null
  status: number
  checklist_type: string
  department?: string | null
  days_open?: number
  priority?: string | null
  due_date?: string | null
  assignee_id: string
  manager_id: string
  checklist_id?: string | null
  checked_items?: string[] | null
  task_items?: any[] | null
  rejection_reason?: string | null
  created_at?: string | null
}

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

const EVENT_COLOR_BAR: Record<string, string> = {
  indigo:  'bg-accent',
  sky:     'bg-sky-400',
  violet:  'bg-violet-400',
  emerald: 'bg-emerald-400',
  amber:   'bg-amber-400',
  rose:    'bg-rose-400',
  slate:   'bg-slate-400',
}

interface CalendarClientProps {
  completedTasks: Task[]
  scheduledTasks: ScheduledTask[]
  repeatableTasks: RepeatableTask[]
  teamMembers: TeamMember[]
  positions: Position[]
  companyId: string
  currentUserId: string
  currentUserLevel: number
  initialNotes: CalendarNote[]
  notesReady: boolean
  calendarEvents: CalendarEvent[]
  openNewEvent?: boolean
}

function getRecurringDatesInMonth(task: RepeatableTask, year: number, month: number): string[] {
  const raw = task.due_date ?? task.created_at
  if (!raw) return []

  // Parse start date in local time to avoid timezone shifting
  const [sy, sm, sd] = (raw.split('T')[0]).split('-').map(Number)
  const start = new Date(sy, sm - 1, sd)

  const firstOfMonth = new Date(year, month, 1)
  const lastOfMonth  = new Date(year, month + 1, 0)

  if (start > lastOfMonth) return [] // hasn't started yet

  const advance = (d: Date) => {
    switch (task.checklist_type) {
      case 'daily':     d.setDate(d.getDate() + 1);      break
      case 'weekly':    d.setDate(d.getDate() + 7);      break
      case 'monthly':   d.setMonth(d.getMonth() + 1);    break
      case 'quarterly': d.setMonth(d.getMonth() + 3);    break
    }
  }

  // Fast-forward to the first occurrence in or after the month
  const cur = new Date(start)
  while (cur < firstOfMonth) advance(cur)

  const results: string[] = []
  while (cur <= lastOfMonth) {
    results.push(`${cur.getFullYear()}-${String(cur.getMonth()+1).padStart(2,'0')}-${String(cur.getDate()).padStart(2,'0')}`)
    advance(cur)
  }
  return results
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']

function toDateKey(iso: string) {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}

function todayKey() { return toDateKey(new Date().toISOString()) }
function getFirstWeekday(y: number, m: number) { const d = new Date(y,m,1).getDay(); return d===0?6:d-1 }
function getDaysInMonth(y: number, m: number) { return new Date(y,m+1,0).getDate() }

const SQL_SNIPPET = `create table calendar_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  company_id uuid not null,
  date date not null,
  content text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, date)
);
alter table calendar_notes enable row level security;
create policy "calendar_notes_own" on calendar_notes for all using (user_id = auth.uid());`

export function CalendarClient({
  completedTasks, scheduledTasks, repeatableTasks, teamMembers, positions,
  companyId, currentUserId, currentUserLevel, initialNotes, notesReady, calendarEvents, openNewEvent,
}: CalendarClientProps) {
  const router = useRouter()
  const today = new Date()
  const [year, setYear]   = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth())
  const [selectedKey, setSelectedKey] = useState<string>(todayKey())
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [editingTask, setEditingTask] = useState<ScheduledTask | RepeatableTask | null>(null)
  const [showAddTask, setShowAddTask] = useState(false)
  const [showAddEvent, setShowAddEvent] = useState(openNewEvent ?? false)
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null)
  const [events, setEvents] = useState<CalendarEvent[]>(calendarEvents)
  const [editingNote, setEditingNote] = useState<CalendarNote | null | 'new'>(null)
  const [pinTarget, setPinTarget]     = useState<CalendarNote | null>(null)
  const [notes, setNotes] = useState<CalendarNote[]>(initialNotes)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const [isPending, startTransition] = useTransition()
  const tk = todayKey()

  const isManager = currentUserLevel >= 2
  const getName = (id: string) => teamMembers.find(m => m.id === id)?.full_name ?? 'Unknown'

  // Maps for fast lookup
  const completedByDate = useMemo(() => {
    const map = new Map<string, Task[]>()
    for (const t of completedTasks) {
      if (!t.completed_at) continue
      const key = toDateKey(t.completed_at)
      map.set(key, [...(map.get(key) ?? []), t])
    }
    return map
  }, [completedTasks])

  const scheduledByDate = useMemo(() => {
    const map = new Map<string, ScheduledTask[]>()
    for (const t of scheduledTasks) {
      const key = toDateKey(t.due_date)
      map.set(key, [...(map.get(key) ?? []), t])
    }
    return map
  }, [scheduledTasks])

  // Recompute recurring dates whenever month/year changes
  const recurringByDate = useMemo(() => {
    const map = new Map<string, RepeatableTask[]>()
    for (const t of repeatableTasks) {
      for (const dateKey of getRecurringDatesInMonth(t, year, month)) {
        map.set(dateKey, [...(map.get(dateKey) ?? []), t])
      }
    }
    return map
  }, [repeatableTasks, year, month])

  const notesByDate = useMemo(() => {
    const map = new Map<string, CalendarNote[]>()
    for (const n of notes) map.set(n.date, [...(map.get(n.date) ?? []), n])
    return map
  }, [notes])

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>()
    for (const e of events) {
      map.set(e.date, [...(map.get(e.date) ?? []), e])
    }
    return map
  }, [events])

  const handleDaySelect = (key: string) => {
    setSelectedKey(key)
    setEditingNote(null)
  }

  const handleSaveNote = (title: string, content: string) => {
    if (editingNote === 'new') {
      startTransition(async () => {
        const created = await createCalendarNote(selectedKey, title, content)
        setNotes(prev => [...prev, created])
        setEditingNote(null)
      })
    } else if (editingNote) {
      const id = editingNote.id
      setNotes(prev => prev.map(n => n.id === id ? { ...n, title, content } : n))
      startTransition(async () => {
        await updateCalendarNote(id, title, content)
      })
      setEditingNote(null)
    }
  }

  const handleDeleteNote = (id: string) => {
    setNotes(prev => prev.filter(n => n.id !== id))
    startTransition(() => deleteCalendarNote(id))
  }

  const handleLockNote = (id: string, pin: string) => {
    setNotes(prev => prev.map(n => n.id === id ? { ...n, is_locked: true, lock_pin: pin } : n))
    startTransition(() => lockCalendarNote(id, pin))
  }

  const handleUnlockNote = (id: string) => {
    setNotes(prev => prev.map(n => n.id === id ? { ...n, is_locked: false, lock_pin: null } : n))
    startTransition(() => unlockCalendarNote(id))
  }

  // Calendar grid
  const firstWeekday    = getFirstWeekday(year, month)
  const daysInMonth     = getDaysInMonth(year, month)
  const daysInPrevMonth = getDaysInMonth(year, month === 0 ? 11 : month - 1)
  const leadingDays  = Array.from({ length: firstWeekday }, (_, i) => ({ day: daysInPrevMonth - firstWeekday + 1 + i, current: false }))
  const currentDays  = Array.from({ length: daysInMonth }, (_, i) => ({ day: i + 1, current: true }))
  const totalCells   = leadingDays.length + currentDays.length
  const trailingDays = Array.from({ length: totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7) }, (_, i) => ({ day: i + 1, current: false }))
  const cells = [...leadingDays, ...currentDays, ...trailingDays]

  const prevMonth = () => { if (month === 0) { setMonth(11); setYear(y => y-1) } else setMonth(m => m-1) }
  const nextMonth = () => { if (month === 11) { setMonth(0); setYear(y => y+1) } else setMonth(m => m+1) }

  const formatSelectedDate = () => {
    const [y, m, d] = selectedKey.split('-').map(Number)
    const date = new Date(y, m-1, d)
    if (selectedKey === tk) return 'Today — ' + date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
    return date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  }

  const selectedCompleted  = completedByDate.get(selectedKey) ?? []
  const selectedScheduled  = scheduledByDate.get(selectedKey) ?? []
  const selectedRecurring  = recurringByDate.get(selectedKey) ?? []
  const selectedDayNotes   = notesByDate.get(selectedKey) ?? []
  const selectedEvents     = eventsByDate.get(selectedKey) ?? []
  const isFuture           = selectedKey > tk

  return (
    <div>
      <TopBar title="Calendar" />

      <div className="px-4 py-5 lg:px-6 xl:px-8 max-w-[1400px] mx-auto">
        <div className="flex flex-col xl:flex-row gap-6">

          {/* ── LEFT: Calendar ── */}
          <div className="xl:flex-[3] min-w-0 space-y-4">

            {/* Month navigation */}
            <div className="flex items-center justify-between">
              <button onClick={prevMonth} className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-elevated hover:scale-[1.08] transition-all duration-200 ease-out">
                <ChevronLeft className="h-6 w-6 text-muted" />
              </button>
              <h2 className="text-xl font-bold text-ink">{MONTHS[month]} {year}</h2>
              <button onClick={nextMonth} className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-elevated hover:scale-[1.08] transition-all duration-200 ease-out">
                <ChevronRight className="h-6 w-6 text-muted" />
              </button>
            </div>

            {/* Calendar grid */}
            <div className="bg-surface rounded-lg border border-line overflow-hidden">
              <div className="grid grid-cols-7 border-b border-line-soft">
                {WEEKDAYS.map(d => (
                  <div key={d} className="py-3 text-center text-xs font-bold text-faint uppercase tracking-widest">{d}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 divide-x divide-y divide-line-soft">
                {cells.map((cell, i) => {
                  if (!cell.current) {
                    return <div key={`ghost-${i}`} className="h-20 sm:h-24 flex flex-col p-2"><span className="text-sm text-faint font-medium">{cell.day}</span></div>
                  }

                  const cellKey       = `${year}-${String(month+1).padStart(2,'0')}-${String(cell.day).padStart(2,'0')}`
                  const dayCompleted  = completedByDate.get(cellKey) ?? []
                  const dayScheduled  = scheduledByDate.get(cellKey) ?? []
                  const dayRecurring  = recurringByDate.get(cellKey) ?? []
                  const dayNoteCount  = (notesByDate.get(cellKey) ?? []).length
                  const dayEvents     = eventsByDate.get(cellKey) ?? []
                  const isToday       = cellKey === tk
                  const isSelected    = cellKey === selectedKey

                  return (
                    <button
                      key={cellKey}
                      onClick={() => handleDaySelect(cellKey)}
                      className={cn(
                        'h-20 sm:h-24 text-left transition-all relative overflow-hidden group',
                        isSelected ? 'bg-accent/10 ring-2 ring-inset ring-accent' : 'hover:bg-elevated'
                      )}
                    >
                      <div className="flex flex-col p-2 h-full w-full group-hover:scale-[1.08] transition-transform duration-150 ease-out">
                        <span className={cn(
                          'flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold mb-1',
                          isToday ? 'bg-accent text-white' : isSelected ? 'text-accent' : 'text-ink'
                        )}>
                          {cell.day}
                        </span>

                        {/* Indicator dots */}
                        <div className="flex gap-0.5 flex-wrap">
                          {dayRecurring.slice(0,2).map(t => (
                            <div key={t.id} className={cn('h-2 w-2 rounded-full', t.priority === 'urgent' ? 'bg-danger' : 'bg-amber-400')} />
                          ))}
                          {dayScheduled.slice(0,2).map(t => (
                            <div key={t.id} className={cn('h-2 w-2 rounded-full', t.priority === 'urgent' ? 'bg-danger' : 'bg-accent')} />
                          ))}
                          {dayCompleted.slice(0,2).map(t => (
                            <div key={t.id} className={cn('h-2 w-2 rounded-full', t.priority === 'urgent' ? 'bg-danger/60' : 'bg-emerald-400')} />
                          ))}
                          {dayNoteCount > 0 && <div className="h-2 w-2 rounded-full bg-violet-400" />}
                          {dayEvents.slice(0,2).map(e => (
                            <div key={e.id} className={cn('h-2 w-2 rounded-full', EVENT_COLOR_BAR[e.color] ?? 'bg-sky-400')} />
                          ))}
                        </div>

                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Legend */}
            <div className="flex items-center gap-4 px-1 flex-wrap">
              <div className="flex items-center gap-1.5 text-xs text-faint"><div className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Recurring</div>
              <div className="flex items-center gap-1.5 text-xs text-faint"><div className="h-2.5 w-2.5 rounded-full bg-accent" /> Scheduled</div>
              <div className="flex items-center gap-1.5 text-xs text-faint"><div className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Completed</div>
              <div className="flex items-center gap-1.5 text-xs text-faint"><div className="h-2.5 w-2.5 rounded-full bg-violet-400" /> Note</div>
              <div className="flex items-center gap-1.5 text-xs text-faint"><div className="h-2.5 w-2.5 rounded-full bg-sky-400" /> Event</div>
            </div>
          </div>

          {/* ── RIGHT: Day panel ── */}
          <div className="xl:flex-[2] min-w-0 xl:sticky xl:top-6 xl:self-start xl:max-h-[calc(100vh-7rem)] xl:overflow-y-auto space-y-4 pb-4">

            {/* Day header */}
            <div className="flex items-center justify-between min-h-[2.5rem] gap-2">
              <h3 className="text-base font-bold text-ink truncate">{formatSelectedDate()}</h3>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                {isManager && (
                  <OriginButton
                    onClick={() => setShowAddTask(true)}
                    className="h-8 rounded-xl bg-elevated border border-line text-xs font-semibold text-muted hover:text-ink"
                    fillClassName="bg-black/50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Task
                  </OriginButton>
                )}
                <OriginButton
                  onClick={() => { setEditingEvent(null); setShowAddEvent(true) }}
                  className="h-8 rounded-xl text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Event
                </OriginButton>
              </div>
            </div>

            {/* Notes section */}
            {notesReady ? (() => {
              const dayNotes = notesByDate.get(selectedKey) ?? []
              return (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText className="h-3.5 w-3.5 text-violet-400" />
                      <span className="text-xs font-bold text-muted uppercase tracking-wider">
                        Notes{dayNotes.length > 0 ? ` · ${dayNotes.length}` : ''}
                      </span>
                    </div>
                    <button
                      onClick={() => setEditingNote('new')}
                      className="flex items-center gap-1 px-2.5 h-6 rounded-lg text-accent text-xs font-semibold hover:bg-accent/10 transition-colors duration-150"
                    >
                      <Plus className="h-3 w-3" /> Add
                    </button>
                  </div>

                  {dayNotes.length === 0 ? (
                    <button
                      onClick={() => setEditingNote('new')}
                      className="w-full text-left bg-surface rounded-lg border border-line overflow-hidden transition-colors hover:bg-elevated/50 relative"
                    >
                      <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-violet-400/60" />
                      <p className="px-4 pl-6 py-3 text-xs text-faint italic">Tap to add a note for this day…</p>
                    </button>
                  ) : (
                    dayNotes.map((note, i) => {
                      const color = NOTE_COLORS[i % NOTE_COLORS.length]
                      return (
                        <button
                          key={note.id}
                          onClick={() => note.is_locked ? setPinTarget(note) : setEditingNote(note)}
                          className="relative w-full text-left bg-surface rounded-lg border border-line overflow-hidden transition-colors duration-150 hover:bg-elevated/50 group"
                        >
                          <span className={cn('absolute left-0 top-0 bottom-0 w-[3px]', color.bar)} />
                          <div className="px-4 pl-6 pt-2.5 pb-3 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                {note.title && <p className="text-xs font-semibold text-ink mb-0.5 truncate">{note.title}</p>}
                                {note.is_locked ? (
                                  <p className="text-xs text-faint italic blur-[3px] select-none line-clamp-2">{note.content || 'Locked note'}</p>
                                ) : note.content ? (
                                  <p className="text-xs text-muted leading-relaxed line-clamp-3 whitespace-pre-wrap">{note.content}</p>
                                ) : (
                                  <p className="text-xs text-faint italic">Empty note</p>
                                )}
                              </div>
                              {note.is_locked && <Lock className="h-3.5 w-3.5 text-faint flex-shrink-0 mt-0.5" />}
                            </div>
                          </div>
                        </button>
                      )
                    })
                  )}
                </div>
              )
            })() : (
              <div className="bg-surface rounded-lg border border-line p-4 space-y-2">
                <p className="text-xs font-semibold text-ink flex items-center gap-2"><FileText className="h-3.5 w-3.5 text-violet-400" /> Notes not set up</p>
                <p className="text-xs text-faint">Run this SQL in Supabase to enable notes:</p>
                <pre className="text-[10px] bg-elevated rounded-xl p-3 text-muted overflow-x-auto whitespace-pre-wrap">{SQL_SNIPPET}</pre>
              </div>
            )}

            {/* Events section */}
            {selectedEvents.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <CalendarDays className="h-3.5 w-3.5 text-sky-400" />
                  <span className="text-xs font-bold text-muted uppercase tracking-wider">
                    Events · {selectedEvents.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {selectedEvents.map(ev => {
                    const barColor = EVENT_COLOR_BAR[ev.color] ?? 'bg-sky-400'
                    return (
                      <button
                        key={ev.id}
                        onClick={() => { setEditingEvent(ev); setShowAddEvent(true) }}
                        className="w-full bg-surface rounded-lg border border-line text-left hover:bg-elevated/50 hover:border-accent/40 transition-all duration-150 ease-out group overflow-hidden"
                      >
                        <div className="px-4 py-3 flex items-center gap-3 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
                          <div className={cn('h-full w-1 rounded-full flex-shrink-0 self-stretch min-h-[2rem]', barColor)} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-ink truncate">{ev.title}</p>
                            {ev.description && (
                              <p className="text-xs text-faint truncate mt-0.5">{ev.description}</p>
                            )}
                            {!ev.all_day && ev.start_time && (
                              <p className="text-xs text-faint mt-0.5">
                                {ev.start_time.slice(0, 5)}{ev.end_time ? ` – ${ev.end_time.slice(0, 5)}` : ''}
                              </p>
                            )}
                          </div>
                          <Pencil className="h-3.5 w-3.5 text-faint opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Recurring tasks */}
            {selectedRecurring.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <RefreshCw className="h-3.5 w-3.5 text-amber-400" />
                  <span className="text-xs font-bold text-muted uppercase tracking-wider">
                    Recurring · {selectedRecurring.length} task{selectedRecurring.length !== 1 ? 's' : ''}
                  </span>
                </div>
                <div className="space-y-2">
                  {selectedRecurring.map(task => (
                    <button key={task.id} onClick={() => setEditingTask(task)} className="w-full bg-surface rounded-lg border border-line text-left hover:bg-elevated/50 hover:border-amber-400/40 transition-all duration-150 ease-out group overflow-hidden">
                      <div className="px-4 py-3 flex items-center gap-3 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
                        <div className={cn('h-2.5 w-2.5 rounded-full flex-shrink-0', task.priority === 'urgent' ? 'bg-danger' : 'bg-amber-400')} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-ink truncate">{task.title}</p>
                          <p className="text-xs text-faint mt-0.5">
                            {getName(task.assignee_id)} · <span className="capitalize">{task.checklist_type}</span>
                          </p>
                        </div>
                        <StatusBadge status={task.status as TaskStatus} />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Scheduled tasks */}
            {selectedScheduled.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-accent" />
                  <span className="text-xs font-bold text-muted uppercase tracking-wider">
                    Scheduled · {selectedScheduled.length} task{selectedScheduled.length !== 1 ? 's' : ''}
                    {isFuture && <span className="ml-1 normal-case font-normal text-faint">(releases to worker this day)</span>}
                  </span>
                </div>
                <div className="space-y-2">
                  {selectedScheduled.map(task => (
                    <button key={task.id} onClick={() => setEditingTask(task)} className="w-full bg-surface rounded-lg border border-line text-left hover:bg-elevated/50 hover:border-accent/40 transition-all duration-150 ease-out group overflow-hidden">
                      <div className="px-4 py-3 flex items-center gap-3 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
                        <div className={cn('h-2.5 w-2.5 rounded-full flex-shrink-0', task.priority === 'urgent' ? 'bg-danger' : 'bg-accent')} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-ink truncate">{task.title}</p>
                          <p className="text-xs text-faint mt-0.5">{getName(task.assignee_id)}</p>
                        </div>
                        <StatusBadge status={task.status as TaskStatus} />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Completed tasks */}
            <div className="space-y-2">
              {selectedCompleted.length > 0 && (
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-xs font-bold text-muted uppercase tracking-wider">Completed · {selectedCompleted.length}</span>
                </div>
              )}
              {selectedCompleted.length === 0 && selectedScheduled.length === 0 && selectedRecurring.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 bg-surface rounded-lg border border-line text-center">
                  <CheckCircle2 className="h-9 w-9 text-faint mb-2" />
                  <p className="text-sm font-semibold text-faint">Nothing here</p>
                  <p className="text-xs text-faint mt-1">
                    {isManager ? 'Schedule a task or add a note above' : 'No tasks or notes for this day'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedCompleted.map(task => (
                    <div
                      key={task.id}
                      onClick={() => setSelectedTask(task)}
                      className="bg-surface rounded-lg border border-line cursor-pointer hover:bg-elevated/50 hover:border-accent/40 transition-all duration-150 ease-out group overflow-hidden"
                    >
                    <div className="px-4 py-3 flex items-start gap-3 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
                      <div className={cn('flex h-9 w-9 items-center justify-center rounded-xl flex-shrink-0', task.priority === 'urgent' ? 'bg-danger/10' : 'bg-emerald-500/10')}>
                        {task.checklist_id
                          ? <ListChecks className={cn('h-4 w-4', task.priority === 'urgent' ? 'text-danger' : 'text-emerald-500')} />
                          : <CheckCircle2 className={cn('h-4 w-4', task.priority === 'urgent' ? 'text-danger' : 'text-emerald-500')} />
                        }
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-ink leading-snug">{task.title}</p>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span className="text-[11px] text-faint capitalize">{task.checklist_type}</span>
                          {task.priority && task.priority !== 'medium' && (
                            <span className={cn('text-[10px] font-bold px-1.5 py-0.5 rounded-full uppercase', task.priority === 'urgent' ? 'bg-danger/15 text-red-300' : 'bg-elevated text-muted')}>
                              {task.priority}
                            </span>
                          )}
                          {currentUserLevel >= 2 && <span className="text-[11px] text-faint">· {getName(task.assignee_id)}</span>}
                        </div>
                      </div>
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                    </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

        </div>
      </div>

      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          assigneeName={getName(selectedTask.assignee_id)}
          managerName={getName(selectedTask.manager_id)}
          currentUserId={currentUserId}
          onClose={() => setSelectedTask(null)}
          onUpdate={() => { setSelectedTask(null); router.refresh() }}
        />
      )}

      {editingTask && (
        <TaskDetailModal
          task={{
            ...editingTask,
            checklist_type: editingTask.checklist_type ?? 'standard',
            days_open: editingTask.days_open ?? 0,
          }}
          assigneeName={getName(editingTask.assignee_id)}
          managerName={getName(editingTask.manager_id)}
          currentUserId={currentUserId}
          onClose={() => setEditingTask(null)}
          onUpdate={() => { setEditingTask(null); router.refresh() }}
        />
      )}

      {showAddTask && (
        <AddTaskModal
          companyId={companyId}
          currentUserId={currentUserId}
          teamMembers={teamMembers}
          positions={positions}
          initialDueDate={selectedKey}
          onClose={() => setShowAddTask(false)}
          onSuccess={() => { setShowAddTask(false); router.refresh() }}
        />
      )}

      {mounted && showAddEvent && (
        <AddEventModal
          isOpen={showAddEvent}
          onClose={() => { setShowAddEvent(false); setEditingEvent(null); router.refresh() }}
          defaultDate={selectedKey}
          companyId={companyId}
          currentUserId={currentUserId}
          teamMembers={teamMembers}
          event={editingEvent ?? undefined}
        />
      )}

      {mounted && editingNote !== null && (
        <CalendarNoteModal
          dateKey={selectedKey}
          note={editingNote === 'new' ? null : editingNote}
          colorIndex={editingNote === 'new' ? selectedDayNotes.length : selectedDayNotes.findIndex(n => n.id === (editingNote as CalendarNote).id)}
          onClose={() => setEditingNote(null)}
          onSave={handleSaveNote}
          onDelete={() => editingNote !== 'new' && handleDeleteNote((editingNote as CalendarNote).id)}
          onLock={(pin) => editingNote !== 'new' && handleLockNote((editingNote as CalendarNote).id, pin)}
          onUnlock={() => editingNote !== 'new' && handleUnlockNote((editingNote as CalendarNote).id)}
          isPending={isPending}
        />
      )}

      {mounted && pinTarget && (
        <PinModal
          mode="enter"
          onClose={() => setPinTarget(null)}
          onSubmit={(pin, setError) => {
            if (pin === pinTarget.lock_pin) {
              setEditingNote(pinTarget)
              setPinTarget(null)
            } else {
              setError('Wrong PIN — try again')
            }
          }}
        />
      )}
    </div>
  )
}
