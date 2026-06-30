import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import { CalendarClient } from './calendar-client'
import { getEffectiveLevel } from '@/lib/roles'
import type { CalendarNote } from '@/app/actions/calendar-notes'

export default async function CalendarPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams
  const openNewEvent = sp['new-event'] === '1'
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('users')
    .select('company_id, role, roles, full_name')
    .eq('id', user.id)
    .single()

  if (!profile?.company_id) redirect('/onboarding')

  const userRoles: string[] = (profile?.roles as string[] | null)?.length
    ? (profile.roles as string[])
    : [profile?.role ?? 'worker']

  const effectiveLevel = getEffectiveLevel(userRoles)
  const isWorker = effectiveLevel < 2

  const baseQuery = supabase
    .from('tasks')
    .select('id, title, description, status, checklist_type, department, days_open, priority, due_date, completed_at, assignee_id, manager_id, checklist_id, checked_items, task_items, rejection_reason, created_at')
    .eq('company_id', profile.company_id)
    .eq('status', 1)
    .not('completed_at', 'is', null)
    .order('completed_at', { ascending: false })

  const [
    { data: completedTasks },
    { data: teamMembers },
    { data: positions },
    scheduledResult,
    repeatableResult,
    notesResult,
  ] = await Promise.all([
    isWorker ? baseQuery.eq('assignee_id', user.id) : baseQuery,
    supabase.from('users').select('id, full_name, role, department, position').eq('company_id', profile.company_id),
    supabase.from('company_positions').select('id, name, color, access_level, order_index').eq('company_id', profile.company_id).order('order_index'),
    // One-time scheduled tasks: not completed, has a due_date, not repeatable
    isWorker
      ? supabase.from('tasks').select('id, title, description, status, checklist_type, department, days_open, priority, due_date, assignee_id, manager_id, checklist_id, checked_items, task_items, rejection_reason').eq('company_id', profile.company_id).eq('assignee_id', user.id).neq('status', 1).not('due_date', 'is', null).eq('repeatable', false).order('due_date')
      : supabase.from('tasks').select('id, title, description, status, checklist_type, department, days_open, priority, due_date, assignee_id, manager_id, checklist_id, checked_items, task_items, rejection_reason').eq('company_id', profile.company_id).eq('manager_id', user.id).neq('status', 1).not('due_date', 'is', null).eq('repeatable', false).order('due_date'),
    // Repeatable tasks: show on all future recurrence dates
    isWorker
      ? supabase.from('tasks').select('id, title, description, status, checklist_type, department, days_open, priority, due_date, assignee_id, manager_id, checklist_id, checked_items, task_items, rejection_reason, created_at').eq('company_id', profile.company_id).eq('assignee_id', user.id).eq('repeatable', true).neq('status', 1)
      : supabase.from('tasks').select('id, title, description, status, checklist_type, department, days_open, priority, due_date, assignee_id, manager_id, checklist_id, checked_items, task_items, rejection_reason, created_at').eq('company_id', profile.company_id).eq('manager_id', user.id).eq('repeatable', true).neq('status', 1),
    supabase.from('calendar_notes').select('id, date, title, content, is_locked, lock_pin').eq('user_id', user.id).order('date'),
  ])

  let notesReady = true
  let notes: CalendarNote[] = []
  if (notesResult.error?.code === '42P01') {
    notesReady = false
  } else if (!notesResult.error) {
    notes = (notesResult.data ?? []) as CalendarNote[]
  }

  // Fetch calendar events (creator + attendee)
  const { data: calendarEvents } = await supabase
    .from('calendar_events')
    .select('id, company_id, created_by, title, description, date, start_time, end_time, all_day, color, attendee_ids, created_at')
    .eq('company_id', profile.company_id)
    .order('date')

  // Fire any due reminders → create in-app notifications
  const now = new Date().toISOString()
  const { data: dueReminders } = await supabase
    .from('reminders')
    .select('id, task_id, event_id')
    .eq('user_id', user.id)
    .eq('reminded', false)
    .lte('remind_at', now)

  if (dueReminders && dueReminders.length > 0) {
    for (const r of dueReminders) {
      let body = 'Reminder'
      if (r.task_id) {
        const { data: t } = await supabase.from('tasks').select('title').eq('id', r.task_id).single()
        if (t?.title) body = t.title
      } else if (r.event_id) {
        const { data: e } = await supabase.from('calendar_events').select('title').eq('id', r.event_id).single()
        if (e?.title) body = e.title
      }
      await supabase.from('notifications').insert({ user_id: user.id, title: 'Reminder', body, task_id: r.task_id ?? null, read: false })
      await supabase.from('reminders').update({ reminded: true }).eq('id', r.id)
    }
  }

  return (
    <CalendarClient
      completedTasks={completedTasks ?? []}
      scheduledTasks={scheduledResult.data ?? []}
      repeatableTasks={repeatableResult.data ?? []}
      teamMembers={teamMembers ?? []}
      positions={positions ?? []}
      companyId={profile.company_id}
      currentUserId={user.id}
      currentUserLevel={effectiveLevel}
      initialNotes={notes}
      notesReady={notesReady}
      calendarEvents={(calendarEvents ?? []) as any[]}
      openNewEvent={openNewEvent}
    />
  )
}
