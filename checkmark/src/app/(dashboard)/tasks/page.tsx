import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import { TasksClient } from './tasks-client'
import { getEffectiveLevel } from '@/lib/roles'

export default async function TasksPage(props: { searchParams?: Promise<{ new?: string; steps?: string }> }) {
  const searchParams = await props.searchParams
  const openCreate = searchParams?.new === '1'
  const openAsChecklist = searchParams?.steps === '1'
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('users')
    .select('company_id, role, roles')
    .eq('id', user.id)
    .single()

  if (!profile?.company_id) redirect('/onboarding')

  const userRoles: string[] = (profile?.roles as string[] | null)?.length
    ? (profile.roles as string[])
    : [profile?.role ?? 'worker']

  const effectiveLevel = getEffectiveLevel(userRoles)

  const [{ data: tasks }, { data: teamMembers }, { data: positions }] = await Promise.all([
    supabase
      .from('tasks')
      .select('id, title, status, checklist_type, department, days_open, assignee_id, manager_id, priority, due_date, checklist_id, checked_items, task_items, rejection_reason, created_at')
      .eq('company_id', profile.company_id)
      .or(`due_date.is.null,due_date.lte.${new Date().toISOString().split('T')[0]}`)
      .order('created_at', { ascending: false }),
    supabase
      .from('users')
      .select('id, full_name, role, department, position')
      .eq('company_id', profile.company_id),
    supabase
      .from('company_positions')
      .select('id, name, color, access_level, order_index')
      .eq('company_id', profile.company_id)
      .order('order_index', { ascending: true }),
  ])

  return (
    <TasksClient
      tasks={tasks ?? []}
      teamMembers={teamMembers ?? []}
      positions={positions ?? []}
      companyId={profile.company_id}
      currentUserId={user.id}
      currentUserLevel={effectiveLevel}
      openCreate={openCreate || openAsChecklist}
      openAsChecklist={openAsChecklist}
    />
  )
}
