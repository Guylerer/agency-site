import { createClient } from '@/lib/supabase-server'
import { redirect, notFound } from 'next/navigation'
import { getEffectiveLevel } from '@/lib/roles'
import { TasksClient } from '@/app/(dashboard)/tasks/tasks-client'

interface Props { params: Promise<{ id: string }> }

export default async function ProjectDetailPage({ params }: Props) {
  const { id: projectId } = await params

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

  // Fetch the project
  const { data: project } = await supabase
    .from('projects')
    .select('*')
    .eq('id', projectId)
    .eq('company_id', profile.company_id)
    .single()

  if (!project) notFound()

  // Check access: must be a member OR level >= 3
  if (effectiveLevel < 3) {
    const { data: membership } = await supabase
      .from('project_members')
      .select('user_id')
      .eq('project_id', projectId)
      .eq('user_id', user.id)
      .single()

    if (!membership) redirect('/projects')
  }

  const [{ data: tasks }, { data: teamMembers }, { data: positions }] = await Promise.all([
    supabase
      .from('tasks')
      .select('id, title, status, checklist_type, department, days_open, assignee_id, manager_id, priority, due_date, checklist_id, checked_items, task_items, rejection_reason, created_at')
      .eq('company_id', profile.company_id)
      .eq('project_id', projectId)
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
      projectId={projectId}
      projectName={project.name}
    />
  )
}
