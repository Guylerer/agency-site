import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import { PreviewClient } from './preview-client'
import type { Note } from '@/app/actions/notes'

export default async function PreviewPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('users')
    .select('id, full_name, role, company_id')
    .eq('id', user.id)
    .single()

  if (!profile) redirect('/login')

  const companyId = profile.company_id

  // SM sees same rank and below
  const smRoles = ['senior_manager', 'manager', 'worker']

  const [{ data: teamMembers }, { data: myTasks }, { data: allCompanyTasks }, { data: positions }] = await Promise.all([
    supabase
      .from('users')
      .select('id, full_name, role, department, position')
      .eq('company_id', companyId)
      .in('role', smRoles)
      .neq('id', user.id)
      .order('full_name'),
    supabase
      .from('tasks')
      .select('id, title, description, status, priority, due_date, created_at, days_open, assignee_id')
      .eq('assignee_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30),
    supabase
      .from('tasks')
      .select('id, title, status, priority, due_date, created_at, days_open, assignee_id')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('positions')
      .select('id, name, color, access_level, order_index')
      .eq('company_id', companyId)
      .order('order_index'),
  ])

  // Tasks of subordinates only (manager + worker)
  const subordinateIds = new Set(
    (teamMembers ?? []).filter(m => ['manager', 'worker'].includes(m.role)).map(m => m.id)
  )
  const teamTasks = (allCompanyTasks ?? []).filter(t => subordinateIds.has(t.assignee_id))

  // Build name map for assignee lookup
  const nameMap = Object.fromEntries(
    (teamMembers ?? []).map(m => [m.id, { name: m.full_name, role: m.role }])
  )
  const teamTasksWithMeta = teamTasks.map(t => ({
    ...t,
    assignee_name: nameMap[t.assignee_id]?.name ?? 'Unknown',
    assignee_role: nameMap[t.assignee_id]?.role ?? 'worker',
  }))

  // Notes — gracefully handle missing table
  let notes: Note[] = []
  let notesReady = true
  try {
    const { data: notesData, error } = await supabase
      .from('notes')
      .select('id, title, content, checklist, is_checklist, created_at, updated_at')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
    if (error?.code === '42P01') {
      notesReady = false
    } else if (!error) {
      notes = (notesData ?? []) as Note[]
    }
  } catch {
    notesReady = false
  }

  return (
    <PreviewClient
      currentUser={{ id: profile.id, full_name: profile.full_name, role: profile.role }}
      companyId={companyId}
      teamMembers={teamMembers ?? []}
      positions={positions ?? []}
      myTasks={myTasks ?? []}
      teamTasks={teamTasksWithMeta}
      initialNotes={notes}
      notesReady={notesReady}
    />
  )
}
