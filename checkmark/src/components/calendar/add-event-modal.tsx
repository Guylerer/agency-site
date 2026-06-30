'use client'

import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X, Calendar, Clock, Bell, Users, Palette, Loader2, Trash2 } from 'lucide-react'
import { OriginButton } from '@/components/ui/origin-button'
import { cn } from '@/lib/utils'
import { createCalendarEvent, updateCalendarEvent, deleteCalendarEvent, type CalendarEvent } from '@/app/actions/events'
import { setReminder, deleteReminder, getEventReminders, type Reminder } from '@/app/actions/reminders'
import { AttachmentZone } from '@/components/calendar/attachment-zone'

const EVENT_COLORS = [
  { value: 'indigo',  bg: 'bg-accent',        preview: 'bg-[#6366F1]' },
  { value: 'sky',     bg: 'bg-sky-500',       preview: 'bg-sky-500' },
  { value: 'violet',  bg: 'bg-violet-500',    preview: 'bg-violet-500' },
  { value: 'emerald', bg: 'bg-emerald-500',   preview: 'bg-emerald-500' },
  { value: 'amber',   bg: 'bg-amber-500',     preview: 'bg-amber-500' },
  { value: 'rose',    bg: 'bg-rose-500',      preview: 'bg-rose-500' },
  { value: 'slate',   bg: 'bg-slate-500',     preview: 'bg-slate-500' },
]

const REMINDER_OPTIONS = [
  { label: 'No reminder',    value: '' },
  { label: 'At event time',  value: '0' },
  { label: '15 min before',  value: '15' },
  { label: '1 hour before',  value: '60' },
  { label: '1 day before',   value: '1440' },
]

interface TeamMember { id: string; full_name: string; role: string }

interface AddEventModalProps {
  isOpen: boolean
  onClose: () => void
  defaultDate: string
  companyId: string
  currentUserId: string
  teamMembers: TeamMember[]
  event?: CalendarEvent
}

function buildRemindAt(date: string, startTime: string | null, minutesBefore: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const [h, min]  = (startTime ?? '09:00').split(':').map(Number)
  const dt = new Date(y, m - 1, d, h, min)
  dt.setMinutes(dt.getMinutes() - minutesBefore)
  return dt.toISOString()
}

export function AddEventModal({ isOpen, onClose, defaultDate, companyId, currentUserId, teamMembers, event }: AddEventModalProps) {
  const isEdit = !!event

  const [title,       setTitle]       = useState(event?.title ?? '')
  const [description, setDescription] = useState(event?.description ?? '')
  const [date,        setDate]        = useState(event?.date ?? defaultDate)
  const [allDay,      setAllDay]      = useState(event?.all_day ?? true)
  const [startTime,   setStartTime]   = useState(event?.start_time ?? '09:00')
  const [endTime,     setEndTime]     = useState(event?.end_time ?? '10:00')
  const [color,       setColor]       = useState(event?.color ?? 'indigo')
  const [attendees,   setAttendees]   = useState<string[]>(event?.attendee_ids ?? [])
  const [reminder,    setReminder_]   = useState('')
  const [activeTab,   setActiveTab]   = useState<'details' | 'files'>('details')
  const [saving,      setSaving]      = useState(false)
  const [deleting,    setDeleting]    = useState(false)
  const [existingReminder, setExistingReminder] = useState<Reminder | null>(null)
  const [mounted,     setMounted]     = useState(false)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (isEdit && event) {
      getEventReminders(event.id).then(rs => {
        if (rs.length > 0) setExistingReminder(rs[0])
      })
    }
  }, [isEdit, event])

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [onClose])

  const toggleAttendee = (id: string) => {
    setAttendees(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  const handleSubmit = async () => {
    if (!title.trim()) return
    setSaving(true)

    const payload = {
      title: title.trim(),
      description: description.trim() || undefined,
      date,
      start_time: allDay ? undefined : startTime || undefined,
      end_time:   allDay ? undefined : endTime   || undefined,
      all_day:    allDay,
      color,
      attendee_ids: attendees,
    }

    let eventId = event?.id
    if (isEdit && eventId) {
      await updateCalendarEvent(eventId, payload)
    } else {
      const { event: created, error } = await createCalendarEvent(payload)
      if (error || !created) { setSaving(false); return }
      eventId = created.id
    }

    // Handle reminder
    if (eventId && reminder && reminder !== '') {
      if (existingReminder) await deleteReminder(existingReminder.id)
      const minutesBefore = parseInt(reminder)
      const remindAt = buildRemindAt(date, allDay ? null : startTime, minutesBefore)
      await setReminder({ event_id: eventId, remind_at: remindAt })
    } else if (existingReminder && reminder === '') {
      await deleteReminder(existingReminder.id)
    }

    setSaving(false)
    onClose()
  }

  const handleDelete = async () => {
    if (!event) return
    setDeleting(true)
    await deleteCalendarEvent(event.id)
    setDeleting(false)
    onClose()
  }

  if (!mounted || !isOpen) return null

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-lg bg-surface rounded-3xl shadow-2xl flex flex-col overflow-hidden" style={{ maxHeight: 'calc(100vh - 48px)' }}>

        {/* Color bar */}
        <div className={cn('h-1 w-full flex-shrink-0 transition-all', EVENT_COLORS.find(c => c.value === color)?.preview ?? 'bg-accent')} />

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-line-soft flex-shrink-0">
          <div>
            <h2 className="text-base font-bold text-ink">{isEdit ? 'Edit event' : 'New event'}</h2>
            <p className="text-xs text-faint mt-0.5">{isEdit ? 'Update event details' : 'Add to your calendar'}</p>
          </div>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-xl hover:bg-elevated transition-colors">
            <X className="h-4 w-4 text-muted" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-line-soft flex-shrink-0">
          {(['details', 'files'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                'flex-1 py-2.5 text-xs font-semibold capitalize transition-colors',
                activeTab === tab ? 'text-accent border-b-2 border-accent' : 'text-faint hover:text-muted'
              )}
            >
              {tab === 'details' ? 'Details' : 'Files'}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {activeTab === 'details' ? (
            <div className="px-6 py-5 space-y-4">
              {/* Title */}
              <div>
                <input
                  autoFocus
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleSubmit() }}
                  placeholder="Event title…"
                  className="w-full text-lg font-semibold text-ink bg-transparent border-none outline-none placeholder:text-faint"
                />
              </div>

              {/* Description */}
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Add description…"
                rows={2}
                className="w-full text-sm text-ink bg-elevated rounded-xl px-4 py-3 border border-line-soft outline-none resize-none placeholder:text-faint focus:border-accent focus:ring-2 focus:ring-accent/20 transition-all"
              />

              {/* Date */}
              <div className="flex items-center gap-3">
                <Calendar className="h-4 w-4 text-faint flex-shrink-0" />
                <input
                  type="date"
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="flex-1 text-sm text-ink bg-elevated rounded-xl px-4 py-2.5 border border-line-soft outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-all"
                />
              </div>

              {/* All day toggle + time */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Clock className="h-4 w-4 text-faint flex-shrink-0" />
                  <span className="text-sm text-muted flex-1">All day</span>
                  <button
                    type="button"
                    onClick={() => setAllDay(v => !v)}
                    className={cn(
                      'relative inline-flex h-5 w-9 items-center rounded-full transition-colors',
                      allDay ? 'bg-accent' : 'bg-elevated border border-line'
                    )}
                  >
                    <span className={cn(
                      'inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform shadow',
                      allDay ? 'translate-x-4' : 'translate-x-1'
                    )} />
                  </button>
                </div>

                {!allDay && (
                  <div className="flex items-center gap-2 pl-7">
                    <input
                      type="time"
                      value={startTime}
                      onChange={e => setStartTime(e.target.value)}
                      className="flex-1 text-sm text-ink bg-elevated rounded-xl px-4 py-2.5 border border-line-soft outline-none focus:border-accent transition-all"
                    />
                    <span className="text-xs text-faint">to</span>
                    <input
                      type="time"
                      value={endTime}
                      onChange={e => setEndTime(e.target.value)}
                      className="flex-1 text-sm text-ink bg-elevated rounded-xl px-4 py-2.5 border border-line-soft outline-none focus:border-accent transition-all"
                    />
                  </div>
                )}
              </div>

              {/* Color */}
              <div className="flex items-center gap-3">
                <Palette className="h-4 w-4 text-faint flex-shrink-0" />
                <div className="flex gap-2">
                  {EVENT_COLORS.map(c => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setColor(c.value)}
                      className={cn(
                        'h-6 w-6 rounded-full ring-2 ring-offset-2 ring-offset-surface transition-all',
                        c.preview,
                        color === c.value ? 'ring-ink scale-110' : 'ring-transparent'
                      )}
                    />
                  ))}
                </div>
              </div>

              {/* Attendees */}
              {teamMembers.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-faint flex-shrink-0" />
                    <span className="text-sm text-muted">Invite people</span>
                  </div>
                  <div className="pl-7 flex flex-wrap gap-1.5">
                    {teamMembers.filter(m => m.id !== currentUserId).map(m => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleAttendee(m.id)}
                        className={cn(
                          'px-3 py-1 rounded-full text-xs font-medium border transition-all hover:scale-[1.06]',
                          attendees.includes(m.id)
                            ? 'bg-accent text-white border-accent'
                            : 'bg-elevated text-muted border-line hover:border-accent/50'
                        )}
                      >
                        {m.full_name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Reminder */}
              <div className="flex items-center gap-3">
                <Bell className="h-4 w-4 text-faint flex-shrink-0" />
                <select
                  value={reminder}
                  onChange={e => setReminder_(e.target.value)}
                  className="flex-1 text-sm text-ink bg-elevated rounded-xl px-4 py-2.5 border border-line-soft outline-none focus:border-accent transition-all appearance-none"
                >
                  {REMINDER_OPTIONS.map(o => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              {existingReminder && (
                <p className="pl-7 text-[11px] text-faint">
                  Reminder set · {new Date(existingReminder.remind_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </p>
              )}
            </div>
          ) : (
            <div className="px-6 py-5">
              {isEdit && event ? (
                <AttachmentZone eventId={event.id} companyId={companyId} />
              ) : (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <p className="text-sm text-muted">Save the event first to attach files</p>
                  <p className="text-xs text-faint mt-1">Create the event, then reopen it to add attachments</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex-shrink-0 flex items-center justify-between px-6 py-4 border-t border-line-soft">
          {isEdit ? (
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-danger text-xs font-semibold hover:bg-danger/10 transition-colors disabled:opacity-60"
            >
              {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              Delete
            </button>
          ) : <div />}
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-muted bg-elevated border border-line hover:text-ink hover:scale-[1.03] transition-all duration-150"
            >
              Cancel
            </button>
            <OriginButton
              onClick={handleSubmit}
              disabled={saving || !title.trim()}
              className="px-5 py-2 h-auto rounded-xl text-sm font-semibold"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isEdit ? 'Save changes' : 'Create event'}
            </OriginButton>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
