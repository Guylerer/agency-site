import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import { getEffectiveLevel } from '@/lib/roles'
import { ProjectsClient } from './projects-client'

export default async function ProjectsPage(props: { searchParams?: Promise<{ new?: string }> }) {
  const searchParams = await props.searchParams
  const openCreate = searchParams?.new === '1'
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

  // Fetch projects for this company
  const { data: projects } = await supabase
    .from('projects')
    .select('*')
    .eq('company_id', profile.company_id)
    .order('created_at', { ascending: false })

  const projectIds = (projects ?? []).map(p => p.id)

  // Fetch members and task counts in parallel
  const [{ data: membersRaw }, { data: taskCountsRaw }, { data: teamMembers }] = await Promise.all([
    projectIds.length > 0
      ? supabase
          .from('project_members')
          .select('project_id, user_id, users(id, full_name, role)')
          .in('project_id', projectIds)
      : Promise.resolve({ data: [] }),
    supabase
      .from('tasks')
      .select('project_id, status')
      .eq('company_id', profile.company_id)
      .not('project_id', 'is', null),
    supabase
      .from('users')
      .select('id, full_name, role')
      .eq('company_id', profile.company_id)
      .order('full_name'),
  ])

  const projectsWithMeta = (projects ?? []).map(project => {
    const members = (membersRaw ?? [])
      .filter((m: { project_id: string }) => m.project_id === project.id)
      .map((m: { users: unknown }) => m.users as { id: string; full_name: string; role: string })
      .filter(Boolean)

    const projectTasks = (taskCountsRaw ?? []).filter(
      (t: { project_id: string }) => t.project_id === project.id
    )

    return {
      ...project,
      members,
      taskCount: projectTasks.length,
      inProgressCount: projectTasks.filter((t: { status: number }) => t.status === 3).length,
    }
  })

  return (
    <ProjectsClient
      projects={projectsWithMeta}
      teamMembers={teamMembers ?? []}
      canCreate={effectiveLevel >= 3}
      currentUserId={user.id}
      currentUserLevel={effectiveLevel}
      openCreate={openCreate}
    />
  )
}
