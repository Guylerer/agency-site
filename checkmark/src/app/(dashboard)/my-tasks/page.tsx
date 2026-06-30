import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import { MyTasksClient } from './my-tasks-client'

export default async function MyTasksPage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string }>
}) {
  const { preview } = await searchParams
  const isPreview = preview === 'true'

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('users')
    .select('full_name, role, position, company_id')
    .eq('id', user.id)
    .single()

  if (!profile?.company_id) redirect('/onboarding')

  const [{ data: tasks }, { data: managers }] = await Promise.all([
    supabase
      .from('tasks')
      .select('id, title, description, status, checklist_type, priority, due_date, days_open, assignee_id, manager_id, checklist_id, checked_items, task_items, rejection_reason, created_at')
      .eq('assignee_id', user.id)
      .or(`due_date.is.null,due_date.lte.${new Date().toISOString().split('T')[0]}`)
      .order('created_at', { ascending: false }),
    supabase
      .from('users')
      .select('id, full_name')
      .eq('company_id', profile.company_id),
  ])

  return (
    <MyTasksClient
      tasks={tasks ?? []}
      managers={managers ?? []}
      userName={profile.full_name ?? 'Worker'}
      userRole={profile.role}
      userPosition={profile.position}
      currentUserId={user.id}
      isPreview={isPreview}
    />
  )
}
