'use server'

import { createClient } from '@/lib/supabase-server'
import { revalidatePath } from 'next/cache'
import { getEffectiveLevel } from '@/lib/roles'
import { startOfWeek, endOfWeek, subWeeks, format, subDays, startOfMonth, endOfMonth, subMonths, parseISO } from 'date-fns'

export interface WorkerRate {
  user_id: string
  pay_type: 'hourly' | 'salary'
  hourly_rate: number
  monthly_salary: number
  overtime_multiplier: number
}

export interface TimeEntry {
  id: string
  user_id: string
  user_name: string
  date: string
  hours: number
  description: string | null
  status: 'submitted' | 'approved' | 'rejected'
  rejection_reason: string | null
  created_at: string
}

export interface WorkerSummary {
  id: string
  full_name: string
  role: string
  rate: WorkerRate | null
  entries: TimeEntry[]
  hoursThisWeek: number
  costThisWeek: number
  pendingCount: number
}

export interface WeeklyTotal {
  weekStart: string
  label: string
  totalHours: number
  totalCost: number
}

export interface SalaryPageData {
  isManager: boolean
  currentUserId: string
  weekStart: string
  weekEnd: string
  members: WorkerSummary[]
  weeklyTotals: WeeklyTotal[]
  dailyTotals: WeeklyTotal[]
  monthlyTotals: WeeklyTotal[]
  myEntries: TimeEntry[]
  myRate: WorkerRate | null
  myHoursToday: number
  myHoursThisWeek: number
  myEarningsThisWeek: number
  totalHoursThisWeek: number
  totalCostThisWeek: number
  pendingApprovalCount: number
  activeWorkerCount: number
}

function calcCost(hours: number, rate: WorkerRate | null): number {
  if (!rate) return 0
  if (rate.pay_type === 'salary') {
    const dailyRate = rate.monthly_salary / 30
    return +(dailyRate * (hours / 8)).toFixed(2)
  }
  const regular = Math.min(hours, 8) * rate.hourly_rate
  const overtime = Math.max(0, hours - 8) * rate.hourly_rate * rate.overtime_multiplier
  return +(regular + overtime).toFixed(2)
}

async function tryNotify(supabase: Awaited<ReturnType<typeof createClient>>, payload: object | object[]) {
  try { await supabase.from('notifications').insert(payload as never) } catch { /* fail silently */ }
}

function fmtDateLabel(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export async function getSalaryPageData(): Promise<SalaryPageData> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: profile } = await supabase
    .from('users')
    .select('company_id, role, roles')
    .eq('id', user.id)
    .single()
  if (!profile?.company_id) throw new Error('No company')

  const userRoles: string[] = (profile.roles as string[] | null)?.length
    ? (profile.roles as string[]) : [profile.role ?? 'worker']
  const effectiveLevel = getEffectiveLevel(userRoles)
  const isManager = effectiveLevel >= 2

  const now = new Date()
  const weekStart = format(startOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd')
  const weekEnd   = format(endOfWeek(now,   { weekStartsOn: 1 }), 'yyyy-MM-dd')
  const chartStart = format(subMonths(now, 13), 'yyyy-MM-dd')

  const [
    { data: members },
    { data: rates },
    { data: entries },
    { data: histEntries },
  ] = await Promise.all([
    supabase.from('users').select('id, full_name, role').eq('company_id', profile.company_id).order('full_name'),
    supabase.from('worker_rates').select('*').eq('company_id', profile.company_id),
    supabase.from('time_entries')
      .select('*')
      .eq('company_id', profile.company_id)
      .gte('date', weekStart)
      .lte('date', weekEnd)
      .order('date', { ascending: false }),
    supabase.from('time_entries')
      .select('user_id, date, hours, status')
      .eq('company_id', profile.company_id)
      .gte('date', chartStart)
      .lte('date', weekEnd),
  ])

  const memberList = members ?? []
  const rateList   = rates ?? []
  const entryList  = entries ?? []
  const histList   = histEntries ?? []

  const nameById = new Map(memberList.map(m => [m.id as string, m.full_name as string]))
  const rateById = new Map(rateList.map(r => [r.user_id as string, {
    user_id: r.user_id as string,
    pay_type: (r.pay_type ?? 'hourly') as 'hourly' | 'salary',
    hourly_rate: Number(r.hourly_rate ?? 0),
    monthly_salary: Number(r.monthly_salary ?? 0),
    overtime_multiplier: Number(r.overtime_multiplier ?? 1.5),
  }]))

  const annotated: TimeEntry[] = entryList.map(e => ({
    id: e.id as string,
    user_id: e.user_id as string,
    user_name: nameById.get(e.user_id as string) ?? 'Unknown',
    date: e.date as string,
    hours: Number(e.hours),
    description: e.description as string | null,
    status: (e.status ?? 'submitted') as 'submitted' | 'approved' | 'rejected',
    rejection_reason: e.rejection_reason as string | null,
    created_at: e.created_at as string,
  }))

  const workerSummaries: WorkerSummary[] = memberList.map(m => {
    const rate = rateById.get(m.id as string) ?? null
    const workerEntries = annotated.filter(e => e.user_id === m.id)
    const hoursThisWeek = +(workerEntries.reduce((s, e) => s + e.hours, 0)).toFixed(2)
    const costThisWeek  = +(workerEntries.filter(e => e.status !== 'rejected')
      .reduce((s, e) => s + calcCost(e.hours, rate), 0)).toFixed(2)
    const pendingCount = workerEntries.filter(e => e.status === 'submitted').length
    return { id: m.id as string, full_name: m.full_name as string, role: m.role as string, rate, entries: workerEntries, hoursThisWeek, costThisWeek, pendingCount }
  })

  // Daily totals — last 7 days
  const dailyTotals: WeeklyTotal[] = Array.from({ length: 7 }, (_, i) => {
    const d = format(subDays(now, 6 - i), 'yyyy-MM-dd')
    const dayEntries = histList.filter(e => (e.date as string) === d)
    const totalHours = +(dayEntries.reduce((s, e) => s + Number(e.hours), 0)).toFixed(1)
    const totalCost  = +(dayEntries.reduce((s, e) => {
      const rate = rateById.get(e.user_id as string) ?? null
      return s + calcCost(Number(e.hours), rate)
    }, 0)).toFixed(2)
    return { weekStart: d, label: format(parseISO(d), 'EEE d'), totalHours, totalCost }
  })

  // Weekly totals — last 13 weeks (~3 months)
  const weeklyTotals: WeeklyTotal[] = Array.from({ length: 13 }, (_, i) => {
    const ws  = startOfWeek(subWeeks(now, 12 - i), { weekStartsOn: 1 })
    const we  = endOfWeek(ws, { weekStartsOn: 1 })
    const wsStr = format(ws, 'yyyy-MM-dd')
    const weStr = format(we, 'yyyy-MM-dd')
    const weekEntries = histList.filter(e => (e.date as string) >= wsStr && (e.date as string) <= weStr)
    const totalHours = +(weekEntries.reduce((s, e) => s + Number(e.hours), 0)).toFixed(1)
    const totalCost  = +(weekEntries.reduce((s, e) => {
      const rate = rateById.get(e.user_id as string) ?? null
      return s + calcCost(Number(e.hours), rate)
    }, 0)).toFixed(2)
    return { weekStart: wsStr, label: format(ws, 'MMM d'), totalHours, totalCost }
  })

  // Monthly totals — last 13 months (~1 year + current)
  const monthlyTotals: WeeklyTotal[] = Array.from({ length: 13 }, (_, i) => {
    const ms = startOfMonth(subMonths(now, 12 - i))
    const me = endOfMonth(ms)
    const msStr = format(ms, 'yyyy-MM-dd')
    const meStr = format(me, 'yyyy-MM-dd')
    const monthEntries = histList.filter(e => (e.date as string) >= msStr && (e.date as string) <= meStr)
    const totalHours = +(monthEntries.reduce((s, e) => s + Number(e.hours), 0)).toFixed(1)
    const totalCost  = +(monthEntries.reduce((s, e) => {
      const rate = rateById.get(e.user_id as string) ?? null
      return s + calcCost(Number(e.hours), rate)
    }, 0)).toFixed(2)
    return { weekStart: msStr, label: format(ms, 'MMM yy'), totalHours, totalCost }
  })

  const myEntries = annotated.filter(e => e.user_id === user.id)
  const myRate    = rateById.get(user.id) ?? null
  const todayStr  = format(now, 'yyyy-MM-dd')
  const myHoursToday      = +(myEntries.filter(e => e.date === todayStr).reduce((s, e) => s + e.hours, 0)).toFixed(2)
  const myHoursThisWeek   = +(myEntries.reduce((s, e) => s + e.hours, 0)).toFixed(2)
  const myEarningsThisWeek = +(myEntries.filter(e => e.status !== 'rejected').reduce((s, e) => s + calcCost(e.hours, myRate), 0)).toFixed(2)

  const totalHoursThisWeek = +(annotated.reduce((s, e) => s + e.hours, 0)).toFixed(1)
  const totalCostThisWeek  = +(annotated.filter(e => e.status !== 'rejected').reduce((s, e) => {
    return s + calcCost(e.hours, rateById.get(e.user_id) ?? null)
  }, 0)).toFixed(2)
  const pendingApprovalCount = annotated.filter(e => e.status === 'submitted').length
  const activeWorkerCount    = new Set(annotated.map(e => e.user_id)).size

  return {
    isManager, currentUserId: user.id, weekStart, weekEnd,
    members: workerSummaries, weeklyTotals, dailyTotals, monthlyTotals,
    myEntries, myRate, myHoursToday, myHoursThisWeek, myEarningsThisWeek,
    totalHoursThisWeek, totalCostThisWeek, pendingApprovalCount, activeWorkerCount,
  }
}

export async function upsertWorkerRate(userId: string, data: {
  pay_type: 'hourly' | 'salary'
  hourly_rate: number
  monthly_salary: number
  overtime_multiplier: number
}): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: profile } = await supabase.from('users').select('company_id, role').eq('id', user.id).single()
  if (!profile) return { error: 'No profile' }
  if (getEffectiveLevel([profile.role]) < 2) return { error: 'Not authorized' }

  const { error } = await supabase.from('worker_rates').upsert({
    company_id: profile.company_id,
    user_id: userId,
    pay_type: data.pay_type,
    hourly_rate: data.hourly_rate,
    monthly_salary: data.monthly_salary,
    overtime_multiplier: data.overtime_multiplier,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'company_id,user_id' })

  if (error) return { error: error.message }
  revalidatePath('/salary')
  return {}
}

export async function logTimeEntry(data: {
  date: string
  hours: number
  description?: string
}): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: profile } = await supabase
    .from('users').select('company_id, full_name').eq('id', user.id).single()
  if (!profile?.company_id) return { error: 'No company' }

  const { error } = await supabase.from('time_entries').insert({
    company_id: profile.company_id,
    user_id: user.id,
    date: data.date,
    hours: data.hours,
    description: data.description?.trim() || null,
    status: 'submitted',
  })

  if (error) return { error: error.message }

  // Notify all managers in the company
  const { data: allUsers } = await supabase
    .from('users').select('id, role, roles').eq('company_id', profile.company_id).neq('id', user.id)
  const managers = (allUsers ?? []).filter(u => {
    const roles: string[] = (u.roles as string[] | null)?.length ? (u.roles as string[]) : [u.role ?? 'worker']
    return getEffectiveLevel(roles) >= 2
  })
  if (managers.length > 0) {
    const name = (profile.full_name as string | null) ?? 'An employee'
    await tryNotify(supabase, managers.map(m => ({
      user_id: m.id,
      title: 'Hours logged for review',
      body: `${name} logged ${data.hours}h on ${fmtDateLabel(data.date)}.`,
    })))
  }

  revalidatePath('/salary')
  return {}
}

export async function approveTimeEntry(entryId: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: entry } = await supabase
    .from('time_entries').select('user_id, hours, date').eq('id', entryId).single()

  const { error } = await supabase.from('time_entries').update({
    status: 'approved', approved_by: user.id, approved_at: new Date().toISOString(),
  }).eq('id', entryId)

  if (error) return { error: error.message }

  if (entry) {
    await tryNotify(supabase, {
      user_id: entry.user_id,
      title: 'Hours approved',
      body: `Your ${entry.hours}h on ${fmtDateLabel(entry.date as string)} has been approved.`,
    })
  }

  revalidatePath('/salary')
  return {}
}

export async function rejectTimeEntry(entryId: string, reason: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: entry } = await supabase
    .from('time_entries').select('user_id, hours, date').eq('id', entryId).single()

  const { error } = await supabase.from('time_entries').update({
    status: 'rejected', rejection_reason: reason.trim() || null,
  }).eq('id', entryId)

  if (error) return { error: error.message }

  if (entry) {
    const suffix = reason.trim() ? ` Reason: ${reason.trim()}` : ''
    await tryNotify(supabase, {
      user_id: entry.user_id,
      title: 'Hours need revision',
      body: `Your ${entry.hours}h on ${fmtDateLabel(entry.date as string)} was not approved.${suffix}`,
    })
  }

  revalidatePath('/salary')
  return {}
}

export async function approveAllPendingForWorker(workerId: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: pending } = await supabase
    .from('time_entries').select('hours').eq('user_id', workerId).eq('status', 'submitted')

  const { error } = await supabase.from('time_entries').update({
    status: 'approved', approved_by: user.id, approved_at: new Date().toISOString(),
  }).eq('user_id', workerId).eq('status', 'submitted')

  if (error) return { error: error.message }

  if (pending && pending.length > 0) {
    const totalHours = pending.reduce((s, e) => s + Number(e.hours), 0)
    const count = pending.length
    await tryNotify(supabase, {
      user_id: workerId,
      title: 'Hours approved',
      body: `All ${count} pending entr${count === 1 ? 'y' : 'ies'} (${totalHours}h total) have been approved.`,
    })
  }

  revalidatePath('/salary')
  return {}
}

export async function approveAllPending(companyId?: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: profile } = await supabase.from('users').select('company_id').eq('id', user.id).single()
  const cid = companyId ?? profile?.company_id
  if (!cid) return { error: 'No company' }

  const { error } = await supabase.from('time_entries').update({
    status: 'approved', approved_by: user.id, approved_at: new Date().toISOString(),
  }).eq('company_id', cid).eq('status', 'submitted')

  if (error) return { error: error.message }
  revalidatePath('/salary')
  return {}
}

export async function deleteTimeEntry(entryId: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { error } = await supabase.from('time_entries').delete()
    .eq('id', entryId).eq('user_id', user.id).eq('status', 'submitted')

  if (error) return { error: error.message }
  revalidatePath('/salary')
  return {}
}
