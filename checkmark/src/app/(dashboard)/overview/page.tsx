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

  if (getEffectiveLevel(userRoles) < 2) redirect('/my-tasks')

  const companyId = profile.company_id

  const now = new Date()
  // Monday-start week (matches the salary page)
  const weekStart = new Date(now)
  const dayOfWeek = now.getDay()
  const daysFromMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
  weekStart.setDate(now.getDate() - daysFromMonday)
  weekStart.setHours(0, 0, 0, 0)
  const weekStartStr = weekStart.toISOString().split('T')[0]

  const [
    { data: tasks },
    { data: teamMembers },
    { data: positions },
    { data: projects },
    { data: notes },
    { data: calendarEvents },
    { data: repeatableTasks },
    { data: invoices },
    { data: transactions },
    { data: budgets },
    { data: announcements },
    { data: timeEntries },
    { data: workerRates },
  ] = await Promise.all([
    supabase
      .from('tasks')
      .select('id, title, description, status, checklist_type, department, days_open, assignee_id, manager_id, priority, due_date, checklist_id, checked_items, task_items, rejection_reason, created_at, updated_at')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false }),
    supabase
      .from('users')
      .select('id, full_name, role, department, position, created_at')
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
    supabase
      .from('notes')
      .select('id, user_id, title, content, pinned, created_at, updated_at')
      .eq('company_id', companyId)
      .order('updated_at', { ascending: false })
      .limit(50),
    supabase
      .from('calendar_events')
      .select('id, user_id, title, description, date, start_time, end_time, all_day, color')
      .eq('company_id', companyId)
      .order('date', { ascending: true }),
    supabase
      .from('tasks')
      .select('id, title, status, checklist_type, due_date, created_at, assignee_id, priority')
      .eq('company_id', companyId)
      .eq('repeatable', true)
      .neq('status', 1),
    supabase
      .from('invoices')
      .select('id, client_name, amount, status, issued_date, due_date, notes')
      .eq('company_id', companyId)
      .order('due_date', { ascending: true })
      .limit(50),
    supabase
      .from('transactions')
      .select('id, type, amount, category, description, date')
      .eq('company_id', companyId)
      .order('date', { ascending: false })
      .limit(200),
    supabase
      .from('budgets')
      .select('id, category, budgeted_amount, spent_amount, period_start, period_end')
      .eq('company_id', companyId),
    supabase
      .from('announcements')
      .select('id, title, content, pinned, created_at')
      .eq('company_id', companyId)
      .order('pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('time_entries')
      .select('id, user_id, date, hours, description, status')
      .eq('company_id', companyId)
      .gte('date', weekStartStr),
    supabase
      .from('worker_rates')
      .select('id, user_id, pay_type, hourly_rate, monthly_salary')
      .eq('company_id', companyId),
  ])

  const allMembers = (teamMembers ?? []).map(m => ({
    id: m.id,
    full_name: m.full_name ?? '',
    role: m.role ?? '',
    department: m.department ?? '',
    position: m.position ?? null,
    created_at: (m.created_at as string | null) ?? null,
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
        notes={notes ?? []}
        calendarEvents={calendarEvents ?? []}
        repeatableTasks={repeatableTasks ?? []}
        invoices={invoices ?? []}
        transactions={transactions ?? []}
        budgets={budgets ?? []}
        announcements={announcements ?? []}
        timeEntries={timeEntries ?? []}
        workerRates={workerRates ?? []}
      />
    </div>
  )
}
