'use server'

import { createClient } from '@/lib/supabase-server'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export type PeriodKey = '30d' | '90d' | '6m' | '12m' | 'ytd'

export interface MonthPoint {
  month: string        // "Jan"
  fullMonth: string    // "Jan 2025"
  revenue: number
  expenses: number
  profit: number
  subscribers: number
}

export interface ExpenseCategory {
  category: string
  amount: number
  pct: number
  color: string
}

export interface SubscriptionPlan {
  id: string
  name: string
  price: number
  billing_period: 'monthly' | 'annual'
  subscriber_count: number
  mrr: number
  color: string
}

export interface Transaction {
  id: string
  date: string
  description: string
  category: string
  type: 'revenue' | 'expense'
  amount: number
  vendor?: string | null
}

export interface FinanceDashboard {
  // Meta
  isDemo: boolean
  period: PeriodKey

  // KPIs
  totalRevenue: number
  totalExpenses: number
  netProfit: number
  profitMargin: number
  mrr: number
  arr: number
  totalSubscribers: number
  arpu: number
  ltv: number
  churnRate: number
  grossMargin: number
  cac: number

  // Trends vs previous equal period (% change)
  revenueTrend: number
  expensesTrend: number
  profitTrend: number
  subscriberTrend: number
  mrrTrend: number

  // Chart data
  monthlyData: MonthPoint[]
  expenseBreakdown: ExpenseCategory[]
  plans: SubscriptionPlan[]
  transactions: Transaction[]
}

// ─────────────────────────────────────────────────────────────────────────────
// Demo data (deterministic — used when real tables don't exist)
// ─────────────────────────────────────────────────────────────────────────────

const MONTH_LABELS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

function buildDemoData(period: PeriodKey): FinanceDashboard {
  // 12-month growth curve — realistic SaaS company
  const now = new Date()
  const currentMonth = now.getMonth()
  const currentYear = now.getFullYear()

  // Monthly revenue follows an S-curve growth pattern
  const revenueBase   = [3200, 3900, 4800, 5600, 6500, 7400, 8100, 8900, 9800, 10600, 11400, 12200]
  const expensesBase  = [2800, 3100, 3500, 3900, 4300, 4700, 5000, 5300, 5800, 6100, 6400, 6700]
  const subscriberBase = [24, 30, 38, 47, 57, 67, 76, 86, 97, 107, 117, 128]

  // Build 12 month points ending at the current month
  const allMonths: MonthPoint[] = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(currentYear, currentMonth - 11 + i, 1)
    const mi = d.getMonth()
    const noise = 0.97 + (((i * 7 + 3) % 9) / 9) * 0.06 // deterministic 3-9% variation
    const rev = Math.round(revenueBase[i] * noise)
    const exp = Math.round(expensesBase[i] * noise)
    return {
      month: MONTH_LABELS[mi],
      fullMonth: `${MONTH_LABELS[mi]} ${d.getFullYear()}`,
      revenue: rev,
      expenses: exp,
      profit: rev - exp,
      subscribers: subscriberBase[i],
    }
  })

  // Slice to requested period
  const periodsMap: Record<PeriodKey, number> = { '30d': 1, '90d': 3, '6m': 6, '12m': 12, ytd: currentMonth + 1 }
  const monthCount = Math.min(periodsMap[period], allMonths.length)
  const slice = allMonths.slice(-monthCount)
  const prevSlice = allMonths.slice(-monthCount * 2, -monthCount)

  // For 30d, build weekly chart data (4 weeks) from the current month
  // so the area chart always has enough points to render
  let chartData: MonthPoint[]
  if (period === '30d') {
    const lastMonth = allMonths[allMonths.length - 1]
    const weekWeights = [0.22, 0.26, 0.25, 0.27] // sums to 1.0
    chartData = weekWeights.map((w, i) => {
      const noise = 0.93 + (((i * 13 + 7) % 9) / 9) * 0.14 // deterministic variation
      const rev = Math.round(lastMonth.revenue * w * noise)
      const exp = Math.round(lastMonth.expenses * w * noise)
      return {
        month: `Wk ${i + 1}`,
        fullMonth: `Week ${i + 1} · ${lastMonth.month}`,
        revenue: rev,
        expenses: exp,
        profit: rev - exp,
        subscribers: lastMonth.subscribers,
      }
    })
  } else {
    chartData = slice
  }

  const sum = (arr: MonthPoint[], key: keyof MonthPoint) =>
    arr.reduce((s, m) => s + (m[key] as number), 0)

  const totalRevenue  = sum(slice, 'revenue')
  const totalExpenses = sum(slice, 'expenses')
  const netProfit     = totalRevenue - totalExpenses
  const prevRevenue   = sum(prevSlice, 'revenue')
  const prevExpenses  = sum(prevSlice, 'expenses')
  const prevProfit    = prevRevenue - prevExpenses

  const trend = (curr: number, prev: number) =>
    prev === 0 ? 0 : Math.round(((curr - prev) / prev) * 100 * 10) / 10

  // Plans
  const plans: SubscriptionPlan[] = [
    { id: 'starter', name: 'Starter', price: 29,  billing_period: 'monthly', subscriber_count: 52, mrr: 52 * 29,  color: '#6366f1' },
    { id: 'pro',     name: 'Pro',     price: 79,  billing_period: 'monthly', subscriber_count: 45, mrr: 45 * 79,  color: '#ec4899' },
    { id: 'growth',  name: 'Growth',  price: 149, billing_period: 'monthly', subscriber_count: 21, mrr: 21 * 149, color: '#f59e0b' },
    { id: 'enterprise', name: 'Enterprise', price: 399, billing_period: 'monthly', subscriber_count: 10, mrr: 10 * 399, color: '#10b981' },
  ]

  const totalSubscribers = plans.reduce((s, p) => s + p.subscriber_count, 0)
  const mrr = plans.reduce((s, p) => s + p.mrr, 0)
  const churnRate = 2.4

  const expenseBreakdown: ExpenseCategory[] = [
    { category: 'Payroll',     amount: Math.round(totalExpenses * 0.41), pct: 41, color: '#6366f1' },
    { category: 'Marketing',   amount: Math.round(totalExpenses * 0.22), pct: 22, color: '#ec4899' },
    { category: 'COGS',        amount: Math.round(totalExpenses * 0.16), pct: 16, color: '#f59e0b' },
    { category: 'Software',    amount: Math.round(totalExpenses * 0.10), pct: 10, color: '#10b981' },
    { category: 'Fulfillment', amount: Math.round(totalExpenses * 0.07), pct: 7,  color: '#0ea5e9' },
    { category: 'Other',       amount: Math.round(totalExpenses * 0.04), pct: 4,  color: '#8b5cf6' },
  ]

  const transactions: Transaction[] = [
    { id: '1', date: now.toISOString().split('T')[0], description: 'Monthly subscription – Pro plan', category: 'subscription', type: 'revenue', amount: 79 },
    { id: '2', date: now.toISOString().split('T')[0], description: 'Shopify order #8821', category: 'product', type: 'revenue', amount: 247 },
    { id: '3', date: fmtDate(now, -1), description: 'AWS infrastructure', category: 'software', type: 'expense', amount: 312, vendor: 'Amazon Web Services' },
    { id: '4', date: fmtDate(now, -1), description: 'Monthly subscription – Enterprise plan', category: 'subscription', type: 'revenue', amount: 399 },
    { id: '5', date: fmtDate(now, -2), description: 'Facebook Ads campaign', category: 'marketing', type: 'expense', amount: 850, vendor: 'Meta' },
    { id: '6', date: fmtDate(now, -2), description: 'Shopify order #8818', category: 'product', type: 'revenue', amount: 134 },
    { id: '7', date: fmtDate(now, -3), description: 'Product fulfillment – batch 44', category: 'fulfillment', type: 'expense', amount: 620, vendor: 'ShipBob' },
    { id: '8', date: fmtDate(now, -3), description: 'Monthly subscription – Starter plan ×4', category: 'subscription', type: 'revenue', amount: 116 },
    { id: '9', date: fmtDate(now, -4), description: 'Payroll – Design team', category: 'payroll', type: 'expense', amount: 3400, vendor: 'Internal' },
    { id: '10', date: fmtDate(now, -5), description: 'Shopify order #8810', category: 'product', type: 'revenue', amount: 89 },
    { id: '11', date: fmtDate(now, -5), description: 'Google Workspace', category: 'software', type: 'expense', amount: 72, vendor: 'Google' },
    { id: '12', date: fmtDate(now, -6), description: 'New customer onboarding – Growth plan', category: 'subscription', type: 'revenue', amount: 149 },
  ]

  const cogs = expenseBreakdown.find(e => e.category === 'COGS')?.amount ?? 0
  const arpu = mrr / totalSubscribers

  return {
    isDemo: true,
    period,
    totalRevenue,
    totalExpenses,
    netProfit,
    profitMargin: Math.round((netProfit / totalRevenue) * 1000) / 10,
    mrr,
    arr: mrr * 12,
    totalSubscribers,
    arpu: Math.round(arpu * 100) / 100,
    ltv: Math.round((arpu / (churnRate / 100)) * 100) / 100,
    churnRate,
    grossMargin: Math.round(((totalRevenue - cogs) / totalRevenue) * 1000) / 10,
    cac: 184,
    revenueTrend: trend(totalRevenue, prevRevenue),
    expensesTrend: trend(totalExpenses, prevExpenses),
    profitTrend: trend(netProfit, prevProfit),
    subscriberTrend: trend(slice.at(-1)!.subscribers, prevSlice.at(-1)?.subscribers ?? 0),
    mrrTrend: 8.3,
    monthlyData: chartData,
    expenseBreakdown,
    plans,
    transactions,
  }
}

function fmtDate(base: Date, offsetDays: number): string {
  const d = new Date(base)
  d.setDate(d.getDate() + offsetDays)
  return d.toISOString().split('T')[0]
}

// ─────────────────────────────────────────────────────────────────────────────
// Real data (reads from Supabase when tables exist)
// ─────────────────────────────────────────────────────────────────────────────

async function fetchRealData(
  supabase: Awaited<ReturnType<typeof createClient>>,
  companyId: string,
  period: PeriodKey,
): Promise<FinanceDashboard | null> {
  const now = new Date()
  const periodsMap: Record<PeriodKey, number> = { '30d': 30, '90d': 90, '6m': 180, '12m': 365, ytd: now.getMonth() * 30 + now.getDate() }
  const days = periodsMap[period]
  const fromDate = new Date(now); fromDate.setDate(fromDate.getDate() - days)
  const prevFromDate = new Date(fromDate); prevFromDate.setDate(prevFromDate.getDate() - days)

  const fmt = (d: Date) => d.toISOString().split('T')[0]

  const [revRes, expRes, planRes] = await Promise.all([
    supabase.from('finance_revenue').select('id, date, amount, category, description, customer_name')
      .eq('company_id', companyId).gte('date', fmt(fromDate)).order('date', { ascending: false }),
    supabase.from('finance_expenses').select('id, date, amount, category, description, vendor')
      .eq('company_id', companyId).gte('date', fmt(fromDate)).order('date', { ascending: false }),
    supabase.from('finance_plans').select('id, name, price, billing_period, subscriber_count, color')
      .eq('company_id', companyId).eq('active', true),
  ])

  // 42P01 = table does not exist — fall back to demo
  if (revRes.error?.code === '42P01' || expRes.error?.code === '42P01') return null

  const revenues  = revRes.data ?? []
  const expenses  = expRes.data ?? []
  const rawPlans  = planRes.data ?? []

  // Previous period for trends
  const [prevRevRes, prevExpRes] = await Promise.all([
    supabase.from('finance_revenue').select('amount')
      .eq('company_id', companyId).gte('date', fmt(prevFromDate)).lt('date', fmt(fromDate)),
    supabase.from('finance_expenses').select('amount')
      .eq('company_id', companyId).gte('date', fmt(prevFromDate)).lt('date', fmt(fromDate)),
  ])

  const totalRevenue  = revenues.reduce((s, r) => s + Number(r.amount), 0)
  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0)
  const netProfit     = totalRevenue - totalExpenses
  const prevRevenue   = (prevRevRes.data ?? []).reduce((s, r) => s + Number(r.amount), 0)
  const prevExpenses  = (prevExpRes.data ?? []).reduce((s, e) => s + Number(e.amount), 0)
  const prevProfit    = prevRevenue - prevExpenses

  const trend = (curr: number, prev: number) =>
    prev === 0 ? 0 : Math.round(((curr - prev) / prev) * 100 * 10) / 10

  const plans: SubscriptionPlan[] = rawPlans.map(p => ({
    id: p.id,
    name: p.name,
    price: Number(p.price),
    billing_period: (p.billing_period ?? 'monthly') as 'monthly' | 'annual',
    subscriber_count: p.subscriber_count ?? 0,
    mrr: p.subscriber_count * Number(p.price) * (p.billing_period === 'annual' ? 1/12 : 1),
    color: p.color ?? '#6366f1',
  }))

  const mrr               = plans.reduce((s, p) => s + p.mrr, 0)
  const totalSubscribers  = plans.reduce((s, p) => s + p.subscriber_count, 0)
  const arpu              = totalSubscribers > 0 ? mrr / totalSubscribers : 0
  const churnRate         = 2.4 // placeholder — needs historical data
  const marketingExp      = expenses.filter(e => e.category === 'marketing').reduce((s, e) => s + Number(e.amount), 0)
  const newSubs           = Math.max(Math.round(totalSubscribers * 0.08), 1)
  const cac               = newSubs > 0 ? marketingExp / newSubs : 0
  const cogsExp           = expenses.filter(e => e.category === 'cogs').reduce((s, e) => s + Number(e.amount), 0)

  // Group expenses by category
  const expMap: Record<string, number> = {}
  for (const e of expenses) {
    expMap[e.category] = (expMap[e.category] ?? 0) + Number(e.amount)
  }
  const CAT_COLORS: Record<string, string> = {
    payroll: '#6366f1', marketing: '#ec4899', cogs: '#f59e0b',
    software: '#10b981', fulfillment: '#0ea5e9', rent: '#8b5cf6', other: '#6b7280',
  }
  const expenseBreakdown: ExpenseCategory[] = Object.entries(expMap)
    .sort((a, b) => b[1] - a[1])
    .map(([cat, amt]) => ({
      category: cat.charAt(0).toUpperCase() + cat.slice(1),
      amount: Math.round(amt),
      pct: totalExpenses > 0 ? Math.round((amt / totalExpenses) * 100) : 0,
      color: CAT_COLORS[cat] ?? '#6b7280',
    }))

  // Monthly data for chart
  const monthMap: Map<string, { revenue: number; expenses: number; subscribers: number }> = new Map()
  const addToMonth = (date: string, key: 'revenue' | 'expenses', amount: number) => {
    const d = new Date(date)
    const k = `${MONTH_LABELS[d.getMonth()]} ${d.getFullYear()}`
    const prev = monthMap.get(k) ?? { revenue: 0, expenses: 0, subscribers: totalSubscribers }
    monthMap.set(k, { ...prev, [key]: prev[key] + amount })
  }
  for (const r of revenues) addToMonth(r.date, 'revenue', Number(r.amount))
  for (const e of expenses) addToMonth(e.date, 'expenses', Number(e.amount))

  const monthlyData: MonthPoint[] = [...monthMap.entries()]
    .sort((a, b) => new Date('1 ' + a[0]).getTime() - new Date('1 ' + b[0]).getTime())
    .map(([k, v]) => ({
      month: k.split(' ')[0],
      fullMonth: k,
      revenue: Math.round(v.revenue),
      expenses: Math.round(v.expenses),
      profit: Math.round(v.revenue - v.expenses),
      subscribers: v.subscribers,
    }))

  const transactions: Transaction[] = [
    ...revenues.slice(0, 6).map(r => ({
      id: r.id,
      date: r.date,
      description: r.description ?? 'Revenue',
      category: r.category,
      type: 'revenue' as const,
      amount: Number(r.amount),
      vendor: r.customer_name,
    })),
    ...expenses.slice(0, 6).map(e => ({
      id: e.id,
      date: e.date,
      description: e.description ?? 'Expense',
      category: e.category,
      type: 'expense' as const,
      amount: Number(e.amount),
      vendor: e.vendor,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12)

  return {
    isDemo: false,
    period,
    totalRevenue,
    totalExpenses,
    netProfit,
    profitMargin: totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 1000) / 10 : 0,
    mrr,
    arr: mrr * 12,
    totalSubscribers,
    arpu: Math.round(arpu * 100) / 100,
    ltv: Math.round((arpu / (churnRate / 100)) * 100) / 100,
    churnRate,
    grossMargin: totalRevenue > 0 ? Math.round(((totalRevenue - cogsExp) / totalRevenue) * 1000) / 10 : 0,
    cac: Math.round(cac * 100) / 100,
    revenueTrend: trend(totalRevenue, prevRevenue),
    expensesTrend: trend(totalExpenses, prevExpenses),
    profitTrend: trend(netProfit, prevProfit),
    subscriberTrend: 0,
    mrrTrend: 0,
    monthlyData,
    expenseBreakdown,
    plans,
    transactions,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Public server action
// ─────────────────────────────────────────────────────────────────────────────

export async function getFinanceDashboard(period: PeriodKey = '12m'): Promise<FinanceDashboard> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return buildDemoData(period)

  const { data: profile } = await supabase.from('users').select('company_id').eq('id', user.id).single()
  if (!profile?.company_id) return buildDemoData(period)

  try {
    const real = await fetchRealData(supabase, profile.company_id, period)
    if (real && (real.transactions.length > 0 || real.plans.length > 0)) return real
  } catch {
    // fall through to demo
  }

  return buildDemoData(period)
}

export async function addRevenueEntry(data: {
  date: string
  amount: number
  category: string
  description: string
  customer_name?: string
}): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }
  const { data: profile } = await supabase.from('users').select('company_id').eq('id', user.id).single()
  if (!profile?.company_id) return { error: 'No company' }

  const { error } = await supabase.from('finance_revenue').insert({ ...data, company_id: profile.company_id })
  if (error) return { error: error.message }
  return {}
}

// ─────────────────────────────────────────────────────────────────────────────
// INVOICES
// ─────────────────────────────────────────────────────────────────────────────

export interface Invoice {
  id: string
  number: string
  client: string
  description: string
  amount: number
  status: 'paid' | 'pending' | 'overdue'
  issued: string
  due: string
  paid?: string
  category: string
}

export interface InvoiceDashboard {
  isDemo: boolean
  totalInvoiced: number
  totalPaid: number
  totalPending: number
  totalOverdue: number
  paidCount: number
  pendingCount: number
  overdueCount: number
  invoices: Invoice[]
  monthly: { month: string; fullMonth: string; invoiced: number; paid: number }[]
}

function buildInvoiceDemo(): InvoiceDashboard {
  const now = new Date()
  const iso = (d: Date) => d.toISOString().split('T')[0]
  const off = (n: number) => { const d = new Date(now); d.setDate(d.getDate() + n); return d }

  const invoices: Invoice[] = [
    { id: 'i1',  number: 'INV-0024', client: 'Acme Corp.',     description: 'Q2 SaaS subscription',           amount: 1188, status: 'paid',    issued: iso(off(-45)), due: iso(off(-15)), paid: iso(off(-12)), category: 'subscription' },
    { id: 'i2',  number: 'INV-0025', client: 'TechFlow Ltd.',  description: 'Enterprise plan — 3 months',     amount: 1197, status: 'paid',    issued: iso(off(-38)), due: iso(off(-8)),  paid: iso(off(-6)),  category: 'subscription' },
    { id: 'i3',  number: 'INV-0026', client: 'BuildIt Inc.',   description: 'Pro plan × 5 seats',             amount: 395,  status: 'pending', issued: iso(off(-10)), due: iso(off(20)),                       category: 'subscription' },
    { id: 'i4',  number: 'INV-0027', client: 'DesignStudio',   description: 'Custom onboarding services',     amount: 2500, status: 'overdue', issued: iso(off(-50)), due: iso(off(-20)),                      category: 'service' },
    { id: 'i5',  number: 'INV-0028', client: 'Momentum AI',    description: 'Growth plan — annual',           amount: 1788, status: 'paid',    issued: iso(off(-22)), due: iso(off(8)),  paid: iso(off(-5)),  category: 'subscription' },
    { id: 'i6',  number: 'INV-0029', client: 'Stellar Ops',    description: 'Starter plan × 3',               amount: 87,   status: 'pending', issued: iso(off(-5)),  due: iso(off(25)),                       category: 'subscription' },
    { id: 'i7',  number: 'INV-0030', client: 'PipelinePro',    description: 'API integration consulting',     amount: 1800, status: 'overdue', issued: iso(off(-65)), due: iso(off(-35)),                      category: 'service' },
    { id: 'i8',  number: 'INV-0031', client: 'DataPulse Co.',  description: 'Enterprise setup & onboarding',  amount: 4000, status: 'paid',    issued: iso(off(-28)), due: iso(off(2)),  paid: iso(off(-1)),  category: 'service' },
    { id: 'i9',  number: 'INV-0032', client: 'NovaSync',       description: 'Pro plan × 2 seats',             amount: 158,  status: 'pending', issued: iso(off(-3)),  due: iso(off(27)),                       category: 'subscription' },
    { id: 'i10', number: 'INV-0033', client: 'Craft Digital',  description: 'Growth plan monthly',            amount: 149,  status: 'paid',    issued: iso(off(-15)), due: iso(off(15)), paid: iso(off(-2)),  category: 'subscription' },
    { id: 'i11', number: 'INV-0034', client: 'Sprint Labs',    description: 'Custom feature development',     amount: 5500, status: 'pending', issued: iso(off(-8)),  due: iso(off(22)),                       category: 'service' },
    { id: 'i12', number: 'INV-0035', client: 'Grid Systems',   description: 'Enterprise plan renewal',        amount: 4788, status: 'overdue', issued: iso(off(-55)), due: iso(off(-25)),                      category: 'subscription' },
  ]

  const paid    = invoices.filter(i => i.status === 'paid')
  const pending = invoices.filter(i => i.status === 'pending')
  const overdue = invoices.filter(i => i.status === 'overdue')
  const sum     = (arr: Invoice[]) => arr.reduce((s, i) => s + i.amount, 0)
  const yr      = now.getFullYear()

  const monthly = MONTH_LABELS.slice(-6).map((m, i) => ({
    month: m, fullMonth: `${m} ${yr}`,
    invoiced: [3200, 4100, 3800, 5200, 4700, sum(invoices)][i] ?? 3000,
    paid:     [3000, 3800, 3500, 4800, 4200, sum(paid)][i]     ?? 2800,
  }))

  return {
    isDemo: true, invoices, monthly,
    totalInvoiced: sum(invoices),
    totalPaid:     sum(paid),
    totalPending:  sum(pending),
    totalOverdue:  sum(overdue),
    paidCount:     paid.length,
    pendingCount:  pending.length,
    overdueCount:  overdue.length,
  }
}

export async function getInvoiceDashboard(): Promise<InvoiceDashboard> {
  return buildInvoiceDemo()
}

// ─────────────────────────────────────────────────────────────────────────────
// BUDGET
// ─────────────────────────────────────────────────────────────────────────────

export interface BudgetCategory {
  category: string
  budgeted: number
  spent: number
  remaining: number
  pctUsed: number
  variance: number  // positive = under budget, negative = over
  color: string
}

export interface BudgetDashboard {
  isDemo: boolean
  totalBudget: number
  totalSpent: number
  totalRemaining: number
  pctUsed: number
  categories: BudgetCategory[]
  monthly: { month: string; fullMonth: string; budgeted: number; spent: number }[]
}

function buildBudgetDemo(): BudgetDashboard {
  const now = new Date()
  const yr  = now.getFullYear()

  const cats: BudgetCategory[] = [
    { category: 'Payroll',          budgeted: 7000,  spent: 6800,  remaining: 200,   pctUsed: 97,  variance:  200,  color: '#6366f1' },
    { category: 'Marketing',        budgeted: 3000,  spent: 3420,  remaining: -420,  pctUsed: 114, variance: -420,  color: '#ec4899' },
    { category: 'Infrastructure',   budgeted: 1200,  spent: 890,   remaining: 310,   pctUsed: 74,  variance:  310,  color: '#10b981' },
    { category: 'Software & Tools', budgeted: 800,   spent: 720,   remaining: 80,    pctUsed: 90,  variance:  80,   color: '#0ea5e9' },
    { category: 'Fulfillment',      budgeted: 2000,  spent: 1850,  remaining: 150,   pctUsed: 93,  variance:  150,  color: '#f59e0b' },
    { category: 'Office & Admin',   budgeted: 500,   spent: 210,   remaining: 290,   pctUsed: 42,  variance:  290,  color: '#8b5cf6' },
    { category: 'Travel',           budgeted: 600,   spent: 880,   remaining: -280,  pctUsed: 147, variance: -280,  color: '#f97316' },
  ]

  const totalBudget = cats.reduce((s, c) => s + c.budgeted, 0)
  const totalSpent  = cats.reduce((s, c) => s + c.spent, 0)

  const monthly = MONTH_LABELS.slice(-6).map((m, i) => ({
    month: m, fullMonth: `${m} ${yr}`,
    budgeted: totalBudget,
    spent: [13000, 14200, 12800, 15100, 14600, totalSpent][i] ?? totalSpent,
  }))

  return {
    isDemo: true, categories: cats, monthly,
    totalBudget,
    totalSpent,
    totalRemaining: totalBudget - totalSpent,
    pctUsed: Math.round((totalSpent / totalBudget) * 100),
  }
}

export async function getBudgetDashboard(): Promise<BudgetDashboard> {
  return buildBudgetDemo()
}

// ─────────────────────────────────────────────────────────────────────────────
// CASH FLOW
// ─────────────────────────────────────────────────────────────────────────────

export interface CashFlowPoint {
  label: string
  date: string
  balance: number
  inflow: number
  outflow: number
}

export interface CashFlowDashboard {
  isDemo: boolean
  currentBalance: number
  burnRate: number
  runway: number
  monthlyNet: number
  balanceTrend: number
  projection: CashFlowPoint[]
  monthly: { month: string; fullMonth: string; inflow: number; outflow: number; net: number }[]
}

function buildCashFlowDemo(): CashFlowDashboard {
  const now            = new Date()
  const yr             = now.getFullYear()
  const iso            = (d: Date) => d.toISOString().split('T')[0]
  const startBalance   = 45000
  const monthlyInflow  = 12200
  const monthlyOutflow = 6700
  const weeklyIn       = monthlyInflow  / 4.33
  const weeklyOut      = monthlyOutflow / 4.33

  const projection: CashFlowPoint[] = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(now); d.setDate(d.getDate() + i * 7)
    const noise   = 0.85 + (((i * 11 + 3) % 7) / 7) * 0.3
    const inflow  = Math.round(weeklyIn  * noise)
    const outflow = Math.round(weeklyOut * (1.3 - noise * 0.3))
    return {
      label:   d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      date:    iso(d),
      balance: 0,
      inflow, outflow,
    }
  })
  let bal = startBalance
  for (const pt of projection) { bal += pt.inflow - pt.outflow; pt.balance = bal }

  const monthly = MONTH_LABELS.slice(-6).map((m, i) => {
    const noise   = 0.9 + (((i * 7 + 2) % 5) / 5) * 0.2
    const inflow  = Math.round(monthlyInflow  * noise)
    const outflow = Math.round(monthlyOutflow * noise)
    return { month: m, fullMonth: `${m} ${yr}`, inflow, outflow, net: inflow - outflow }
  })

  return {
    isDemo:         true,
    currentBalance: startBalance,
    burnRate:       monthlyOutflow,
    runway:         Math.round((startBalance / monthlyOutflow) * 10) / 10,
    monthlyNet:     monthlyInflow - monthlyOutflow,
    balanceTrend:   8.2,
    projection, monthly,
  }
}

export async function getCashFlowDashboard(): Promise<CashFlowDashboard> {
  return buildCashFlowDemo()
}

// ─────────────────────────────────────────────────────────────────────────────
// REPORTS
// ─────────────────────────────────────────────────────────────────────────────

export interface PLLine {
  label:       string
  value:       number
  isTotal?:    boolean
  isSubtotal?: boolean
  indent?:     boolean
  isPercent?:  boolean
}

export interface ReportsDashboard {
  isDemo:        boolean
  period:        PeriodKey
  totalRevenue:  number
  totalExpenses: number
  netProfit:     number
  profitMargin:  number
  pnlRevenue:    PLLine[]
  pnlExpenses:   PLLine[]
  pnlSummary:    PLLine[]
  balanceSheet: {
    assets:      PLLine[]
    liabilities: PLLine[]
    equity:      PLLine[]
  }
}

function buildReportsDemo(period: PeriodKey): ReportsDashboard {
  const base  = buildDemoData(period)
  const { totalRevenue, totalExpenses, netProfit } = base

  const subscriptionRev = Math.round(totalRevenue * 0.72)
  const productRev      = Math.round(totalRevenue * 0.18)
  const serviceRev      = totalRevenue - subscriptionRev - productRev
  const cogs            = Math.round(totalExpenses * 0.16)
  const payroll         = Math.round(totalExpenses * 0.41)
  const marketing       = Math.round(totalExpenses * 0.22)
  const software        = Math.round(totalExpenses * 0.10)
  const fulfillment     = Math.round(totalExpenses * 0.07)
  const other           = totalExpenses - cogs - payroll - marketing - software - fulfillment
  const grossProfit     = totalRevenue - cogs
  const ebitda          = netProfit + Math.round(totalExpenses * 0.02)

  return {
    isDemo: true, period, totalRevenue, totalExpenses, netProfit,
    profitMargin: Math.round((netProfit / totalRevenue) * 1000) / 10,
    pnlRevenue: [
      { label: 'Subscription revenue',  value: subscriptionRev, indent: true },
      { label: 'Product sales',          value: productRev,      indent: true },
      { label: 'Services & consulting',  value: serviceRev,      indent: true },
      { label: 'Total Revenue',          value: totalRevenue,    isSubtotal: true },
    ],
    pnlExpenses: [
      { label: 'Cost of goods sold',     value: cogs,            indent: true },
      { label: 'Payroll & benefits',     value: payroll,         indent: true },
      { label: 'Sales & marketing',      value: marketing,       indent: true },
      { label: 'Software & infra',       value: software,        indent: true },
      { label: 'Fulfillment',            value: fulfillment,     indent: true },
      { label: 'Other operating',        value: other,           indent: true },
      { label: 'Total Expenses',         value: totalExpenses,   isSubtotal: true },
    ],
    pnlSummary: [
      { label: 'Gross Profit',           value: grossProfit },
      { label: 'Gross Margin',           value: Math.round((grossProfit / totalRevenue) * 100), isPercent: true },
      { label: 'EBITDA',                 value: ebitda },
      { label: 'Net Income',             value: netProfit,       isTotal: true },
    ],
    balanceSheet: {
      assets: [
        { label: 'Cash & equivalents',   value: 45000,  indent: true },
        { label: 'Accounts receivable',  value: 8350,   indent: true },
        { label: 'Prepaid expenses',     value: 2400,   indent: true },
        { label: 'Equipment (net)',      value: 12000,  indent: true },
        { label: 'Total Assets',         value: 67750,  isSubtotal: true },
      ],
      liabilities: [
        { label: 'Accounts payable',     value: 3200,   indent: true },
        { label: 'Accrued liabilities',  value: 1800,   indent: true },
        { label: 'Deferred revenue',     value: 5600,   indent: true },
        { label: 'Total Liabilities',    value: 10600,  isSubtotal: true },
      ],
      equity: [
        { label: 'Common stock',         value: 10000,  indent: true },
        { label: 'Retained earnings',    value: 47150,  indent: true },
        { label: 'Total Equity',         value: 57150,  isSubtotal: true },
      ],
    },
  }
}

export async function getReportsDashboard(period: PeriodKey = '12m'): Promise<ReportsDashboard> {
  return buildReportsDemo(period)
}

// ─────────────────────────────────────────────────────────────────────────────
// TRANSACTIONS (full ledger)
// ─────────────────────────────────────────────────────────────────────────────

export interface TransactionsDashboard {
  isDemo:       boolean
  totalIn:      number
  totalOut:     number
  net:          number
  transactions: Transaction[]
}

function buildTransactionsDemo(): TransactionsDashboard {
  const now = new Date()
  const off = (n: number) => { const d = new Date(now); d.setDate(d.getDate() + n); return d.toISOString().split('T')[0] }

  const transactions: Transaction[] = [
    { id: 'tx1',  date: off(0),   description: 'Enterprise plan — Grid Systems',       category: 'subscription', type: 'revenue',  amount: 399  },
    { id: 'tx2',  date: off(-1),  description: 'AWS EC2 & S3 services',                category: 'software',     type: 'expense',  amount: 312,  vendor: 'Amazon Web Services' },
    { id: 'tx3',  date: off(-1),  description: 'Pro plan — BuildIt Inc.',               category: 'subscription', type: 'revenue',  amount: 79   },
    { id: 'tx4',  date: off(-2),  description: 'Facebook Ads — June campaign',          category: 'marketing',    type: 'expense',  amount: 1200, vendor: 'Meta' },
    { id: 'tx5',  date: off(-2),  description: 'Starter plan × 8',                     category: 'subscription', type: 'revenue',  amount: 232  },
    { id: 'tx6',  date: off(-3),  description: 'Shopify order #9041',                  category: 'product',      type: 'revenue',  amount: 347  },
    { id: 'tx7',  date: off(-3),  description: 'ShipBob fulfillment — batch 47',       category: 'fulfillment',  type: 'expense',  amount: 620,  vendor: 'ShipBob' },
    { id: 'tx8',  date: off(-4),  description: 'Consulting — DesignStudio',            category: 'service',      type: 'revenue',  amount: 2500 },
    { id: 'tx9',  date: off(-4),  description: 'Payroll — Engineering',                category: 'payroll',      type: 'expense',  amount: 4200, vendor: 'Internal' },
    { id: 'tx10', date: off(-5),  description: 'Growth plan — Momentum AI',            category: 'subscription', type: 'revenue',  amount: 149  },
    { id: 'tx11', date: off(-5),  description: 'Google Workspace × 12',                category: 'software',     type: 'expense',  amount: 144,  vendor: 'Google' },
    { id: 'tx12', date: off(-6),  description: 'Shopify order #9038',                  category: 'product',      type: 'revenue',  amount: 89   },
    { id: 'tx13', date: off(-7),  description: 'Payroll — Design team',                category: 'payroll',      type: 'expense',  amount: 3400, vendor: 'Internal' },
    { id: 'tx14', date: off(-7),  description: 'Enterprise plan — DataPulse Co.',      category: 'subscription', type: 'revenue',  amount: 399  },
    { id: 'tx15', date: off(-8),  description: 'Notion + Figma + Linear',              category: 'software',     type: 'expense',  amount: 85,   vendor: 'Various' },
    { id: 'tx16', date: off(-9),  description: 'Pro plan × 3',                         category: 'subscription', type: 'revenue',  amount: 237  },
    { id: 'tx17', date: off(-10), description: 'Google Ads — brand campaign',          category: 'marketing',    type: 'expense',  amount: 680,  vendor: 'Google' },
    { id: 'tx18', date: off(-10), description: 'Setup fee — Sprint Labs',              category: 'service',      type: 'revenue',  amount: 1500 },
    { id: 'tx19', date: off(-11), description: 'Shopify order #9031',                  category: 'product',      type: 'revenue',  amount: 213  },
    { id: 'tx20', date: off(-12), description: 'Office supplies & shipping',           category: 'other',        type: 'expense',  amount: 145,  vendor: 'Various' },
    { id: 'tx21', date: off(-13), description: 'Starter plan — NovaSync',              category: 'subscription', type: 'revenue',  amount: 29   },
    { id: 'tx22', date: off(-14), description: 'Payroll — Sales team',                 category: 'payroll',      type: 'expense',  amount: 2800, vendor: 'Internal' },
    { id: 'tx23', date: off(-15), description: 'Annual plan — TechFlow Ltd.',          category: 'subscription', type: 'revenue',  amount: 948  },
    { id: 'tx24', date: off(-16), description: 'Vercel hosting — Pro',                 category: 'software',     type: 'expense',  amount: 20,   vendor: 'Vercel' },
    { id: 'tx25', date: off(-17), description: 'ShipBob fulfillment — batch 46',       category: 'fulfillment',  type: 'expense',  amount: 580,  vendor: 'ShipBob' },
    { id: 'tx26', date: off(-18), description: 'Growth plan — Craft Digital',          category: 'subscription', type: 'revenue',  amount: 149  },
    { id: 'tx27', date: off(-20), description: 'Facebook Ads — retargeting',           category: 'marketing',    type: 'expense',  amount: 450,  vendor: 'Meta' },
    { id: 'tx28', date: off(-21), description: 'Shopify order #9020',                  category: 'product',      type: 'revenue',  amount: 178  },
    { id: 'tx29', date: off(-22), description: 'Payroll — Engineering',                category: 'payroll',      type: 'expense',  amount: 4200, vendor: 'Internal' },
    { id: 'tx30', date: off(-23), description: 'Enterprise plan — Acme Corp.',         category: 'subscription', type: 'revenue',  amount: 399  },
  ]

  const totalIn  = transactions.filter(t => t.type === 'revenue').reduce((s, t) => s + t.amount, 0)
  const totalOut = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  return { isDemo: true, totalIn, totalOut, net: totalIn - totalOut, transactions }
}

export async function getTransactionsDashboard(): Promise<TransactionsDashboard> {
  return buildTransactionsDemo()
}

export async function addExpenseEntry(data: {
  date: string
  amount: number
  category: string
  description: string
  vendor?: string
}): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }
  const { data: profile } = await supabase.from('users').select('company_id').eq('id', user.id).single()
  if (!profile?.company_id) return { error: 'No company' }

  const { error } = await supabase.from('finance_expenses').insert({ ...data, company_id: profile.company_id })
  if (error) return { error: error.message }
  return {}
}
