'use server'

import { createClient } from '@/lib/supabase-server'

export interface Reminder {
  id: string
  user_id: string
  task_id?: string | null
  event_id?: string | null
  remind_at: string
  reminded: boolean
  type: 'in_app' | 'push'
}

export async function setReminder(data: {
  task_id?: string
  event_id?: string
  remind_at: string
  type?: 'in_app' | 'push'
}): Promise<{ reminder?: Reminder; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: reminder, error } = await supabase
    .from('reminders')
    .insert({ user_id: user.id, type: 'in_app', ...data })
    .select()
    .single()

  if (error) return { error: error.message }
  return { reminder: reminder as Reminder }
}

export async function deleteReminder(id: string): Promise<void> {
  const supabase = await createClient()
  await supabase.from('reminders').delete().eq('id', id)
}

export async function getTaskReminders(taskId: string): Promise<Reminder[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []
  const { data } = await supabase
    .from('reminders')
    .select('*')
    .eq('user_id', user.id)
    .eq('task_id', taskId)
    .eq('reminded', false)
    .order('remind_at')
  return (data ?? []) as Reminder[]
}

export async function getEventReminders(eventId: string): Promise<Reminder[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []
  const { data } = await supabase
    .from('reminders')
    .select('*')
    .eq('user_id', user.id)
    .eq('event_id', eventId)
    .eq('reminded', false)
    .order('remind_at')
  return (data ?? []) as Reminder[]
}
