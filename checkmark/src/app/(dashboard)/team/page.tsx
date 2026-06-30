import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import { TeamClient } from './team-client'
import { getEffectiveLevel } from '@/lib/roles'

export default async function TeamPage(props: { searchParams?: Promise<{ new?: string }> }) {
  const searchParams = await props.searchParams
  const openAddMember = searchParams?.new === '1'
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('users')
    .select('company_id, role, roles, can_invite_members')
    .eq('id', user.id)
    .single()

  if (!profile?.company_id) redirect('/onboarding')

  const userRoles: string[] = (profile?.roles as string[] | null)?.length
    ? (profile.roles as string[])
    : [profile?.role ?? 'worker']

  const effectiveLevel = getEffectiveLevel(userRoles)
  const isOwner        = profile.role === 'owner'
  const canAddMembers  = isOwner || !!(profile?.can_invite_members)

  const [{ data: members }, { data: positions }] = await Promise.all([
    supabase
      .from('users')
      .select('id, full_name, role, roles, position, department, phone, flagged_for_bonus, can_invite_members')
      .eq('company_id', profile.company_id)
      .order('full_name'),
    supabase
      .from('company_positions')
      .select('id, name, color, access_level, order_index')
      .eq('company_id', profile.company_id)
      .order('order_index', { ascending: true }),
  ])

  // Compute live stats from tasks
  const { data: allTasks } = await supabase
    .from('tasks')
    .select('id, status, assignee_id')
    .eq('company_id', profile.company_id)

  const tasks = allTasks ?? []

  const membersWithStats = (members ?? []).map(m => {
    const memberTasks     = tasks.filter(t => t.assignee_id === m.id)
    const memberCompleted = memberTasks.filter(t => t.status === 1).length
    const memberTotal     = memberTasks.length
    return {
      ...m,
      roles: (m.roles as string[] | null) ?? [m.role],
      completion_rate:   memberTotal > 0 ? Math.round((memberCompleted / memberTotal) * 100) : 0,
      performance_score: memberCompleted,
    }
  })

  return (
    <TeamClient
      members={membersWithStats}
      positions={positions ?? []}
      companyId={profile.company_id}
      isOwner={isOwner}
      canAddMembers={canAddMembers}
      currentUserLevel={effectiveLevel}
      openAddMember={openAddMember}
    />
  )
}
