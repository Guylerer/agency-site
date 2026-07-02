'use server'

import { createClient } from '@/lib/supabase-server'
import { revalidatePath } from 'next/cache'

export async function updateTaskCheckedItems(taskId: string, checkedItems: string[]) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')
  await supabase.from('tasks').update({ checked_items: checkedItems }).eq('id', taskId)
  revalidatePath('/my-tasks')
}

export interface TaskItem {
  id: string
  title: string
  checked: boolean
}

export async function updateTaskItems(taskId: string, items: TaskItem[]) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')
  const { error } = await supabase.from('tasks').update({ task_items: items }).eq('id', taskId)
  if (error) throw new Error(error.message)
  revalidatePath('/my-tasks')
  revalidatePath('/tasks')
}

async function tryNotify(supabase: Awaited<ReturnType<typeof createClient>>, payload: object) {
  try {
    await supabase.from('notifications').insert(payload)
  } catch {
    // Notifications table may not exist yet — fail silently
  }
}

export async function markTaskDone(taskId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: task } = await supabase
    .from('tasks')
    .select('id, title, assignee_id, manager_id')
    .eq('id', taskId)
    .single()

  if (!task) throw new Error('Task not found')
  if (task.assignee_id !== user.id) throw new Error('Only the assignee can submit this task')

  await supabase.from('tasks').update({ status: 2, rejection_reason: null }).eq('id', taskId)

  await tryNotify(supabase, {
    user_id: task.manager_id,
    title: 'Task ready for review',
    body: `"${task.title}" has been submitted for your approval.`,
    task_id: taskId,
  })

  revalidatePath('/tasks')
  revalidatePath('/my-tasks')
  revalidatePath('/overview')
}

export async function approveTask(taskId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: task } = await supabase
    .from('tasks')
    .select('id, title, assignee_id, manager_id')
    .eq('id', taskId)
    .single()

  if (!task) throw new Error('Task not found')
  if (task.manager_id !== user.id) throw new Error('Only the assigned manager can approve this task')

  await supabase.from('tasks').update({ status: 1, completed_at: new Date().toISOString() }).eq('id', taskId)

  await tryNotify(supabase, {
    user_id: task.assignee_id,
    title: 'Task approved!',
    body: `"${task.title}" was approved. Great work!`,
    task_id: taskId,
  })

  revalidatePath('/tasks')
  revalidatePath('/my-tasks')
  revalidatePath('/overview')
}

export async function rejectTask(taskId: string, reason: string, newItems: TaskItem[] = []) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: task } = await supabase
    .from('tasks')
    .select('id, title, assignee_id, manager_id, task_items')
    .eq('id', taskId)
    .single()

  if (!task) throw new Error('Task not found')
  if (task.manager_id !== user.id) throw new Error('Only the assigned manager can reject this task')

  const existing: TaskItem[] = (task.task_items as TaskItem[] | null) ?? []
  const updatedItems = newItems.length > 0
    ? [...existing, ...newItems.map(i => ({ id: i.id, title: i.title, checked: false }))]
    : existing.length > 0 ? existing : null

  await supabase.from('tasks').update({
    status: 3,
    rejection_reason: reason || null,
    task_items: updatedItems,
  }).eq('id', taskId)

  await tryNotify(supabase, {
    user_id: task.assignee_id,
    title: 'Task needs revision',
    body: `"${task.title}" was sent back${reason ? ': ' + reason : '.'}`,
    task_id: taskId,
  })

  revalidatePath('/tasks')
  revalidatePath('/my-tasks')
  revalidatePath('/overview')
}

export async function updateTask(taskId: string, updates: {
  title: string
  description: string | null
  priority: string | null
  task_items: TaskItem[] | null
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: task } = await supabase
    .from('tasks')
    .select('manager_id')
    .eq('id', taskId)
    .single()

  if (!task) throw new Error('Task not found')
  if (task.manager_id !== user.id) throw new Error('Only the manager can edit this task')

  const { error } = await supabase.from('tasks').update(updates).eq('id', taskId)
  if (error) throw new Error(error.message)

  revalidatePath('/tasks')
  revalidatePath('/my-tasks')
  revalidatePath('/overview')
}

export async function updateTaskStatus(taskId: string, updates: { status?: number; priority?: string }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')
  const { error } = await supabase.from('tasks').update(updates).eq('id', taskId)
  if (error) throw new Error(error.message)
  revalidatePath('/tasks')
  revalidatePath('/my-tasks')
  revalidatePath('/overview')
}

export async function createTask(data: {
  title: string
  assignee_id?: string
  priority?: string
  department?: string
  checklist_type?: string
}): Promise<{ error?: string; id?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: profile } = await supabase
    .from('users').select('company_id').eq('id', user.id).single()
  if (!profile?.company_id) return { error: 'No company' }

  const { data: task, error } = await supabase.from('tasks').insert({
    company_id: profile.company_id,
    title: data.title.trim(),
    status: 3,
    assignee_id: data.assignee_id || user.id,
    manager_id: user.id,
    priority: data.priority || null,
    department: data.department || '',
    checklist_type: data.checklist_type || 'daily',
  }).select('id').single()

  if (error) return { error: error.message }

  revalidatePath('/tasks')
  revalidatePath('/my-tasks')
  revalidatePath('/overview')
  return { id: (task as { id: string }).id }
}
