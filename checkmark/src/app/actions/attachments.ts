'use server'

import { createClient } from '@/lib/supabase-server'

export interface Attachment {
  id: string
  task_id?: string | null
  event_id?: string | null
  project_id?: string | null
  file_name: string
  file_path: string
  file_size?: number | null
  file_type?: string | null
  uploaded_by: string
  created_at: string
}

export async function getAttachments(taskId?: string, eventId?: string): Promise<Attachment[]> {
  const supabase = await createClient()
  let query = supabase.from('task_attachments').select('*').order('created_at', { ascending: false })
  if (taskId) query = query.eq('task_id', taskId)
  if (eventId) query = query.eq('event_id', eventId)
  const { data } = await query
  return (data ?? []) as Attachment[]
}

export async function saveAttachmentRecord(data: {
  task_id?: string
  event_id?: string
  project_id?: string
  file_name: string
  file_path: string
  file_size?: number
  file_type?: string
  company_id: string
}): Promise<{ attachment?: Attachment; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: attachment, error } = await supabase
    .from('task_attachments')
    .insert({ ...data, uploaded_by: user.id })
    .select()
    .single()

  if (error) return { error: error.message }
  return { attachment: attachment as Attachment }
}

export async function deleteAttachment(id: string, filePath: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { error: storageErr } = await supabase.storage.from('task-attachments').remove([filePath])
  if (storageErr) return { error: storageErr.message }
  await supabase.from('task_attachments').delete().eq('id', id)
  return {}
}
