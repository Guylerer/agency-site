'use server'

import { createClient } from '@/lib/supabase-server'
import { revalidatePath } from 'next/cache'

export interface CalendarEvent {
  id: string
  company_id: string
  created_by: string
  title: string
  description?: string | null
  date: string
  start_time?: string | null
  end_time?: string | null
  all_day: boolean
  color: string
  attendee_ids: string[]
  created_at: string
}

export async function createCalendarEvent(data: {
  title: string
  description?: string
  date: string
  start_time?: string
  end_time?: string
  all_day: boolean
  color: string
  attendee_ids?: string[]
}): Promise<{ event?: CalendarEvent; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: profile } = await supabase.from('users').select('company_id').eq('id', user.id).single()
  if (!profile?.company_id) return { error: 'No company' }

  const { data: event, error } = await supabase
    .from('calendar_events')
    .insert({
      company_id: profile.company_id,
      created_by: user.id,
      title: data.title,
      description: data.description ?? null,
      date: data.date,
      start_time: data.start_time ?? null,
      end_time: data.end_time ?? null,
      all_day: data.all_day,
      color: data.color,
      attendee_ids: data.attendee_ids ?? [],
    })
    .select()
    .single()

  if (error) return { error: error.message }
  revalidatePath('/calendar')
  return { event: event as CalendarEvent }
}

export async function updateCalendarEvent(id: string, data: Partial<{
  title: string
  description: string | null
  date: string
  start_time: string | null
  end_time: string | null
  all_day: boolean
  color: string
  attendee_ids: string[]
}>): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { error } = await supabase.from('calendar_events').update(data).eq('id', id)
  if (error) return { error: error.message }
  revalidatePath('/calendar')
  return {}
}

export async function addEventAttendee(eventId: string, memberId: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: event, error: fetchErr } = await supabase
    .from('calendar_events').select('attendee_ids').eq('id', eventId).single()
  if (fetchErr || !event) return { error: fetchErr?.message ?? 'Event not found' }
  const existing = (event.attendee_ids as string[]) ?? []
  if (existing.includes(memberId)) return {}
  const { error } = await supabase
    .from('calendar_events').update({ attendee_ids: [...existing, memberId] }).eq('id', eventId)
  if (error) return { error: error.message }
  revalidatePath('/calendar')
  return {}
}

export async function deleteCalendarEvent(id: string): Promise<void> {
  const supabase = await createClient()
  await supabase.from('calendar_events').delete().eq('id', id)
  revalidatePath('/calendar')
}
