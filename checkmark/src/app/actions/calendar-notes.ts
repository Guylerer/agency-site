'use server'

import { createClient } from '@/lib/supabase-server'
import { revalidatePath } from 'next/cache'

export interface CalendarNote {
  id: string
  date: string
  title: string
  content: string
  is_locked: boolean
  lock_pin: string | null
}

export async function createCalendarNote(date: string, title: string, content: string): Promise<CalendarNote> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: profile } = await supabase.from('users').select('company_id').eq('id', user.id).single()
  if (!profile?.company_id) throw new Error('No company')

  const { data, error } = await supabase
    .from('calendar_notes')
    .insert({ user_id: user.id, company_id: profile.company_id, date, title: title.trim(), content: content.trim() })
    .select('id, date, title, content')
    .single()

  if (error) throw new Error(error.message)
  revalidatePath('/calendar')
  return data as CalendarNote
}

export async function updateCalendarNote(id: string, title: string, content: string): Promise<void> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { error } = await supabase
    .from('calendar_notes')
    .update({ title: title.trim(), content: content.trim() })
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) throw new Error(error.message)
  revalidatePath('/calendar')
}

export async function deleteCalendarNote(id: string): Promise<void> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')
  await supabase.from('calendar_notes').delete().eq('id', id).eq('user_id', user.id)
  revalidatePath('/calendar')
}

export async function lockCalendarNote(id: string, pin: string): Promise<void> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')
  const { error } = await supabase
    .from('calendar_notes')
    .update({ is_locked: true, lock_pin: pin })
    .eq('id', id).eq('user_id', user.id)
  if (error) throw new Error(error.message)
}

export async function unlockCalendarNote(id: string): Promise<void> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')
  const { error } = await supabase
    .from('calendar_notes')
    .update({ is_locked: false, lock_pin: null })
    .eq('id', id).eq('user_id', user.id)
  if (error) throw new Error(error.message)
}

// Legacy upsert kept for backward compatibility — no longer used
export async function upsertCalendarNote(date: string, content: string): Promise<void> {
  await createCalendarNote(date, '', content)
}
