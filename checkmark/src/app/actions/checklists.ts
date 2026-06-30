'use server'

import { createClient } from '@/lib/supabase-server'
import { revalidatePath } from 'next/cache'

interface PublishChecklistInput {
  name: string
  description: string | null
  type: string
  department: string
  priority: string
  assignMode: 'group' | 'individual'
  assigneeIds: string[]
  assignedRole: string | null
  startDate: string | null
  endDate: string | null
  dueDate: string | null
  repeatable: boolean
  companyId: string
  usePositionGroups: boolean
  existingId?: string
}

export async function publishChecklist(input: PublishChecklistInput) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const row = {
    name: input.name.trim(),
    description: input.description?.trim() || null,
    type: input.type,
    department: input.department.trim() || 'General',
    priority: input.priority,
    assigned_role: input.assignMode === 'group' ? (input.assignedRole || null) : null,
    assignee_id: input.assignMode === 'individual' ? (input.assigneeIds[0] || null) : null,
    start_date: input.startDate || null,
    end_date: input.endDate || null,
    due_date: input.dueDate || null,
    repeatable: input.repeatable,
    published: true,
  }

  let checklistId: string

  if (input.existingId) {
    const { error } = await supabase.from('checklists').update(row).eq('id', input.existingId)
    if (error) throw new Error(error.message)
    checklistId = input.existingId
  } else {
    const { data, error } = await supabase
      .from('checklists')
      .insert({ ...row, company_id: input.companyId, created_by: user.id })
      .select('id')
      .single()
    if (error) throw new Error(error.message)
    checklistId = data.id
  }

  // Resolve which users get a task
  let assigneeIds: string[] = []
  if (input.assignMode === 'individual' && input.assigneeIds.length > 0) {
    assigneeIds = input.assigneeIds
  } else if (input.assignedRole) {
    const { data: members } = await supabase
      .from('users')
      .select('id, role, position')
      .eq('company_id', input.companyId)
    if (members) {
      assigneeIds = input.usePositionGroups
        ? members.filter(m => m.position === input.assignedRole).map(m => m.id)
        : members.filter(m => m.role === input.assignedRole).map(m => m.id)
    }
  }

  // Create one task per assignee
  if (assigneeIds.length > 0) {
    const { error: taskError } = await supabase.from('tasks').insert(
      assigneeIds.map(id => ({
        title: input.name.trim(),
        description: input.description?.trim() || null,
        checklist_type: input.type,
        priority: input.priority,
        department: input.department.trim() || 'General',
        start_date: input.startDate || null,
        end_date: input.endDate || null,
        due_date: input.dueDate || null,
        assignee_id: id,
        manager_id: user.id,
        company_id: input.companyId,
        checklist_id: checklistId,
        status: 3,
      }))
    )
    if (taskError) throw new Error('Tasks could not be created: ' + taskError.message)

    // Notify each assignee
    try {
      await supabase.from('notifications').insert(
        assigneeIds.map(id => ({
          user_id: id,
          title: 'New task assigned',
          body: `You have been assigned "${input.name.trim()}".`,
        }))
      )
    } catch { /* fail silently */ }
  }

  revalidatePath('/my-tasks')
  revalidatePath('/tasks')
  revalidatePath('/checklists')
  revalidatePath('/overview')
}

export async function saveDraftChecklist(input: {
  name: string
  description: string | null
  type: string
  department: string
  priority: string
  assignMode: 'group' | 'individual'
  assigneeIds: string[]
  assignedRole: string | null
  startDate: string | null
  endDate: string | null
  dueDate: string | null
  repeatable: boolean
  companyId: string
  existingId?: string
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const row = {
    name: input.name.trim(),
    description: input.description?.trim() || null,
    type: input.type,
    department: input.department.trim() || 'General',
    priority: input.priority,
    assigned_role: input.assignMode === 'group' ? (input.assignedRole || null) : null,
    assignee_id: input.assignMode === 'individual' ? (input.assigneeIds[0] || null) : null,
    start_date: input.startDate || null,
    end_date: input.endDate || null,
    due_date: input.dueDate || null,
    repeatable: input.repeatable,
    published: false,
  }

  if (input.existingId) {
    const { error } = await supabase.from('checklists').update(row).eq('id', input.existingId)
    if (error) throw new Error(error.message)
  } else {
    const { error } = await supabase
      .from('checklists')
      .insert({ ...row, company_id: input.companyId, created_by: user.id })
    if (error) throw new Error(error.message)
  }

  revalidatePath('/checklists')
}
