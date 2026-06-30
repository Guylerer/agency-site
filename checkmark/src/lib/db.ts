import { supabase } from './supabase'

export async function getTeamMembers(companyId: string) {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('company_id', companyId)
    .neq('role', 'owner')
    .order('performance_score', { ascending: false })

  if (error) throw error
  return data
}

export async function getTasks(companyId: string) {
  const { data, error } = await supabase
    .from('tasks')
    .select(`
      *,
      assignee:users!tasks_assignee_id_fkey(id, full_name, role),
      manager:users!tasks_manager_id_fkey(id, full_name)
    `)
    .eq('company_id', companyId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data
}

export async function getOpenTasks(companyId: string) {
  const { data, error } = await supabase
    .from('tasks')
    .select(`
      *,
      assignee:users!tasks_assignee_id_fkey(id, full_name, role),
      manager:users!tasks_manager_id_fkey(id, full_name)
    `)
    .eq('company_id', companyId)
    .neq('status', 1)
    .order('days_open', { ascending: false })

  if (error) throw error
  return data
}

export async function updateTaskStatus(taskId: string, status: 1 | 2 | 3) {
  const { data, error } = await supabase
    .from('tasks')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', taskId)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function getChecklistItems(companyId: string, type: string) {
  const { data, error } = await supabase
    .from('checklist_items')
    .select('*')
    .eq('company_id', companyId)
    .eq('type', type)
    .order('order_index', { ascending: true })

  if (error) throw error
  return data
}

export async function createTask(task: {
  title: string
  assignee_id: string
  manager_id: string
  checklist_type: 'daily' | 'weekly' | 'monthly' | 'quarterly'
  department: string
  company_id: string
}) {
  const { data, error } = await supabase
    .from('tasks')
    .insert({ ...task, status: 3, days_open: 0 })
    .select()
    .single()

  if (error) throw error
  return data
}

export async function createUser(user: {
  email: string
  full_name: string
  role: 'owner' | 'senior_manager' | 'field_manager' | 'worker'
  department: string
  phone: string
  manager_id: string | null
  language: 'he' | 'en'
  company_id: string
}) {
  const { data, error } = await supabase
    .from('users')
    .insert({
      ...user,
      completion_rate: 0,
      performance_score: 0,
      flagged_for_bonus: false,
    })
    .select()
    .single()

  if (error) throw error
  return data
}

export async function getDashboardStats(companyId: string) {
  const { data: tasks, error } = await supabase
    .from('tasks')
    .select('status')
    .eq('company_id', companyId)

  if (error) throw error

  const total = tasks.length
  const completed = tasks.filter((t) => t.status === 1).length
  const awaiting = tasks.filter((t) => t.status === 2).length
  const inProgress = tasks.filter((t) => t.status === 3).length
  const rate = total > 0 ? Math.round((completed / total) * 100) : 0

  return { total, completed, awaiting, inProgress, rate }
}

export async function getCurrentUser(userId: string) {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .single()

  if (error) throw error
  return data
}
