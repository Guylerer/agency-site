import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import { ChecklistsClient } from './checklists-client'

export default async function ChecklistsPage(props: { searchParams?: Promise<{ new?: string }> }) {
  const searchParams = await props.searchParams
  const openCreate = searchParams?.new === '1'
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('users')
    .select('company_id, role')
    .eq('id', user.id)
    .single()

  if (!profile?.company_id) redirect('/onboarding')

  const [{ data: checklists }, { data: tasks }, { data: teamMembers }, { data: positions }] = await Promise.all([
    supabase
      .from('checklists')
      .select(`id, name, description, type, department, created_at, published, priority, assigned_role, assignee_id, due_date, repeatable, company_id, items:checklist_items(id, title, order_index)`)
      .eq('company_id', profile.company_id)
      .order('created_at', { ascending: false }),
    supabase
      .from('tasks')
      .select('id, title, description, status, checklist_type, department, days_open, assignee_id, manager_id, priority, due_date, task_items, created_at')
      .eq('company_id', profile.company_id)
      .or(`due_date.is.null,due_date.lte.${new Date().toISOString().split('T')[0]}`)
      .order('created_at', { ascending: false }),
    supabase
      .from('users')
      .select('id, full_name, role, position, department')
      .eq('company_id', profile.company_id),
    supabase
      .from('company_positions')
      .select('id, name, color, access_level, order_index')
      .eq('company_id', profile.company_id)
      .order('order_index', { ascending: true }),
  ])

  return (
    <ChecklistsClient
      checklists={(checklists ?? []).map(c => ({
        ...c,
        items: Array.isArray(c.items)
          ? [...c.items].sort((a, b) => a.order_index - b.order_index)
          : [],
      }))}
      tasks={tasks ?? []}
      teamMembers={teamMembers ?? []}
      positions={positions ?? []}
      companyId={profile.company_id}
      currentUserId={user.id}
      openCreate={openCreate}
    />
  )
}
