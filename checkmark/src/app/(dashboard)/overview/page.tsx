import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import { TopBar } from '@/components/layout/top-bar'
import { getEffectiveLevel } from '@/lib/roles'
import { DashboardClient } from './dashboard-client'

export default async function OverviewPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('users')
    .select('full_name, role, roles, company_id')
    .eq('id', user.id)
    .single()

  if (!profile?.company_id) redirect('/onboarding')

  const userRoles: string[] = (profile?.roles as string[] | null)?.length
    ? (profile.roles as string[])
    : [profile?.role ?? 'worker']

  // Level 1 (workers) go to their own task view
  if (getEffectiveLevel(userRoles) < 2) redirect('/my-tasks')

  const companyId = profile.company_id

  const [{ data: tasks }, { data: teamMembers }, { data: positions }, { data: projects }] = await Promise.all([
    supabase
      .from('tasks')
      .select('id, title, description, status, checklist_type, department, days_open, assignee_id, manager_id, priority, due_date, checklist_id, checked_items, task_items, rejection_reason, created_at, updated_at')
      .eq('company_id', companyId)
      .or(`due_date.is.null,due_date.lte.${new Date().toISOString().split('T')[0]}`)
      .order('created_at', { ascending: false }),
    supabase
      .from('users')
      .select('id, full_name, role, department, position')
      .eq('company_id', companyId),
    supabase
      .from('company_positions')
      .select('id, name, color, access_level, order_index')
      .eq('company_id', companyId)
      .order('order_index', { ascending: true }),
    supabase
      .from('projects')
      .select('id, name, description, color, created_by')
      .eq('company_id', companyId)
      .order('created_at', { ascending: true }),
  ])

  const allMembers = (teamMembers ?? []).map(m => ({
    id: m.id,
    full_name: m.full_name ?? '',
    role: m.role ?? '',
    department: m.department ?? '',
    position: m.position ?? null,
  }))

  return (
    <div>
      <TopBar title="Dashboard" />
      <DashboardClient
        tasks={tasks ?? []}
        teamMembers={allMembers}
        positions={positions ?? []}
        projects={projects ?? []}
        companyId={companyId}
        currentUserId={user.id}
        userName={profile.full_name ?? 'there'}
      />
    </div>
  )
}
