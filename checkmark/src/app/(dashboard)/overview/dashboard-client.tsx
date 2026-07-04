'use client'

import { useState, useMemo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { useUIPreferences } from '@/context/ui-preferences-context'
import { AiAgentBox } from '@/components/overview/ai-agent-box'
import { TaskDetailModal } from '@/components/modals/task-detail-modal'
import { StatusBadge } from '@/components/ui/badge'
import { TaskStatus } from '@/types'
import { getInitials, cn } from '@/lib/utils'
import {
  CheckCircle2, ArrowUpRight, ChevronRight, ChevronLeft,
  ListTodo, BellRing, X, Folder, AlertTriangle,
  Activity, Users2, Users, Clock, CalendarDays, FileText,
  Receipt, TrendingUp, Target, ArrowLeftRight,
  BarChart2, BarChart3, Columns, Megaphone, PlusCircle, AtSign,
  Timer, PieChart, Wallet, Gift, CalendarCheck, Files,
  LineChart, BookOpen, DollarSign, Building2, Bookmark, RefreshCw,
} from 'lucide-react'
import type { TaskItem } from '@/app/actions/tasks'
import { createTask } from '@/app/actions/tasks'
import { logTimeEntry } from '@/app/actions/salary'

interface Task {
  id: string
  title: string
  description?: string | null
  status: number
  checklist_type: string
  department?: string | null
  days_open: number
  assignee_id: string
  manager_id: string
  priority?: string | null
  due_date?: string | null
  checklist_id?: string | null
  checked_items?: string[] | null
  task_items?: TaskItem[] | null
  rejection_reason?: string | null
  created_at?: string | null
  updated_at?: string | null
}

interface TeamMember {
  id: string; full_name: string; role: string; department: string; position?: string | null
  created_at?: string | null
}
interface Position {
  id: string; name: string; color: string; access_level: number; order_index: number
}
interface Project {
  id: string; name: string; description?: string | null; color: string; created_by: string
}
interface Note {
  id: string; user_id: string; title: string; content: string
  pinned: boolean; created_at: string; updated_at: string
}
interface CalendarEvent {
  id: string; user_id: string; title: string; description?: string | null
  date: string; start_time?: string | null
  end_time?: string | null; all_day: boolean; color: string
}
interface RepeatableTask {
  id: string; title: string; status: number; checklist_type: string
  due_date?: string | null; created_at?: string | null
  assignee_id: string; priority?: string | null
}
interface Invoice {
  id: string; client_name: string; amount: number
  status: 'pending' | 'paid' | 'overdue' | 'draft'
  issued_date: string; due_date?: string | null; notes?: string | null
}
interface Transaction {
  id: string; type: 'income' | 'expense'; amount: number
  category: string; description?: string | null; date: string
}
interface Budget {
  id: string; category: string; budgeted_amount: number; spent_amount: number
  period_start: string; period_end: string
}
interface Announcement {
  id: string; title: string; content: string; pinned: boolean; created_at: string
}
interface TimeEntry {
  id: string; user_id: string; date: string; hours: number
  description?: string | null; status: string
}
interface WorkerRate {
  id: string; user_id: string; pay_type: 'hourly' | 'salary'
  hourly_rate: number; monthly_salary: number
}

interface DashboardClientProps {
  tasks: Task[]
  teamMembers: TeamMember[]
  positions: Position[]
  projects: Project[]
  companyId: string
  currentUserId: string
  userName: string
  notes: Note[]
  calendarEvents: CalendarEvent[]
  repeatableTasks: RepeatableTask[]
  invoices: Invoice[]
  transactions: Transaction[]
  budgets: Budget[]
  announcements: Announcement[]
  timeEntries: TimeEntry[]
  workerRates: WorkerRate[]
}

function fmtDue(due: string | null | undefined, status: number): { label: string; cls: string } | null {
  if (!due) return null
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const d = new Date(due + 'T00:00:00')
  const diff = Math.round((d.getTime() - today.getTime()) / 86400000)
  const label = diff === 0 ? 'Today' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  if (status === 1) return { label, cls: 'text-faint' }
  if (diff < 0)   return { label, cls: 'text-danger font-semibold' }
  if (diff === 0) return { label, cls: 'text-amber-400 font-semibold' }
  if (diff <= 3)  return { label, cls: 'text-amber-400' }
  return { label, cls: 'text-faint' }
}

function formatTimeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

function fmtCurrency(n: number): string {
  if (n >= 1000000) return `$${(n / 1000000).toFixed(1)}M`
  if (n >= 1000) return `$${(n / 1000).toFixed(0)}K`
  return `$${Math.round(n).toLocaleString()}`
}

function fmtDate(d: string): string {
  return new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function fmtTime(t: string | null | undefined): string {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')}${h >= 12 ? 'pm' : 'am'}`
}

const INVOICE_STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Pending', cls: 'bg-amber-500/15 text-amber-400' },
  paid:    { label: 'Paid',    cls: 'bg-emerald-500/15 text-emerald-400' },
  overdue: { label: 'Overdue', cls: 'bg-danger/15 text-danger' },
  draft:   { label: 'Draft',   cls: 'bg-elevated text-faint' },
}

const EVENT_COLORS: Record<string, string> = {
  indigo: 'bg-indigo-400', violet: 'bg-violet-400', sky: 'bg-sky-400',
  emerald: 'bg-emerald-400', amber: 'bg-amber-400', rose: 'bg-rose-400',
  blue: 'bg-blue-400', red: 'bg-red-400',
}

const PROJECT_COLOR_DOT: Record<string, string> = {
  indigo: 'bg-indigo-400', violet: 'bg-violet-400', sky: 'bg-sky-400',
  emerald: 'bg-emerald-400', amber: 'bg-amber-400', rose: 'bg-rose-400',
}

// ── Quick Create Task sub-component ──────────────────────────────────────────
function QuickCreateTaskWidget({ teamMembers, currentUserId }: { teamMembers: TeamMember[]; currentUserId: string }) {
  const [title, setTitle] = useState('')
  const [assigneeId, setAssigneeId] = useState(currentUserId)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setLoading(true); setError(null)
    const result = await createTask({ title: title.trim(), assignee_id: assigneeId })
    setLoading(false)
    if (result.error) { setError(result.error) } else {
      setSuccess(true); setTitle('')
      setTimeout(() => setSuccess(false), 2500)
    }
  }

  return (
    <>
      <div className="flex items-center gap-2 px-4 h-11 border-b border-line flex-shrink-0">
        <PlusCircle className="h-3.5 w-3.5 text-accent" />
        <h2 className="text-sm font-semibold text-ink">Quick Create</h2>
      </div>
      <div className="flex-1 flex flex-col gap-2.5 px-4 py-3">
        <form onSubmit={handleSubmit} className="flex flex-col gap-2">
          <input
            className="w-full text-sm bg-elevated rounded-lg px-3 py-2 text-ink placeholder:text-faint border border-line focus:outline-none focus:border-accent/60 transition-colors"
            placeholder="Task title..."
            value={title}
            onChange={e => setTitle(e.target.value)}
            disabled={loading}
          />
          <select
            className="w-full text-sm bg-elevated rounded-lg px-3 py-2 text-ink border border-line focus:outline-none focus:border-accent/60 transition-colors"
            value={assigneeId}
            onChange={e => setAssigneeId(e.target.value)}
            disabled={loading}
          >
            {teamMembers.map(m => (
              <option key={m.id} value={m.id}>{m.full_name}{m.id === currentUserId ? ' (me)' : ''}</option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!title.trim() || loading}
            className="flex items-center justify-center gap-2 w-full rounded-lg bg-accent text-white text-sm font-medium py-2 hover:bg-accent-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? '...' : success
              ? <><CheckCircle2 className="h-4 w-4" /> Created!</>
              : <><PlusCircle className="h-4 w-4" /> Create Task</>}
          </button>
          {error && <p className="text-xs text-danger">{error}</p>}
        </form>
        <a href="/tasks" className="flex items-center justify-center gap-1 text-[11px] text-faint hover:text-accent transition-colors">
          View all tasks <ArrowUpRight className="h-3 w-3" />
        </a>
      </div>
    </>
  )
}

// ── Active Timer sub-component ────────────────────────────────────────────────
function ActiveTimerWidget() {
  const [active, setActive] = useState(false)
  const [startTime, setStartTime] = useState<number | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!active || !startTime) return
    const interval = setInterval(() => setElapsed(Math.floor((Date.now() - startTime) / 1000)), 1000)
    return () => clearInterval(interval)
  }, [active, startTime])

  function handleStart() {
    setActive(true); setStartTime(Date.now()); setElapsed(0); setError(null); setSuccess(false)
  }

  async function handleStop() {
    setActive(false)
    const hours = Math.max(0.01, Math.round((elapsed / 3600) * 100) / 100)
    setLoading(true)
    const result = await logTimeEntry({ date: new Date().toISOString().split('T')[0], hours, description: description.trim() || undefined })
    setLoading(false)
    if (result.error) { setError(result.error) } else {
      setSuccess(true); setDescription(''); setElapsed(0)
      setTimeout(() => setSuccess(false), 3000)
    }
  }

  const fmtElapsed = (s: number) => {
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
    return h > 0 ? `${h}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}` : `${m}:${String(sec).padStart(2,'0')}`
  }

  return (
    <>
      <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
        <div className="flex items-center gap-2">
          <Timer className={cn('h-3.5 w-3.5 transition-colors', active ? 'text-emerald-400' : 'text-faint')} />
          <h2 className="text-sm font-semibold text-ink">Work Timer</h2>
        </div>
        <a href="/salary/me" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
          Hours <ArrowUpRight className="h-3 w-3" />
        </a>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center px-4 gap-3">
        <div className={cn('text-4xl font-bold tabular-nums transition-all duration-300', active ? 'text-gradient-emerald' : 'text-faint')}>
          {fmtElapsed(elapsed)}
        </div>
        {active ? (
          <>
            <input
              className="w-full text-xs bg-elevated rounded-lg px-3 py-2 text-ink placeholder:text-faint border border-line focus:outline-none focus:border-accent/60 transition-colors"
              placeholder="What are you working on? (optional)"
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
            <button onClick={handleStop} disabled={loading}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-red-500/20 text-red-400 text-sm font-medium hover:bg-red-500/30 transition-colors disabled:opacity-50">
              <Timer className="h-4 w-4" /> Stop & Log
            </button>
          </>
        ) : (
          <>
            {success && <p className="text-[11px] text-emerald-400">Hours logged successfully!</p>}
            {error && <p className="text-[11px] text-danger">{error}</p>}
            <button onClick={handleStart}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500/15 text-emerald-400 text-sm font-medium hover:bg-emerald-500/25 transition-colors">
              <Timer className="h-4 w-4" /> Start Timer
            </button>
          </>
        )}
      </div>
    </>
  )
}

// ── Recurring task helper ─────────────────────────────────────────────────────
function getRecurringDaysInMonth(task: RepeatableTask, year: number, month: number): number[] {
  const raw = task.due_date ?? task.created_at
  if (!raw) return []
  const [sy, sm, sd] = raw.split('T')[0].split('-').map(Number)
  const start = new Date(sy, sm - 1, sd)
  const firstOfMonth = new Date(year, month, 1)
  const lastOfMonth  = new Date(year, month + 1, 0)
  if (start > lastOfMonth) return []
  const types = ['daily', 'weekly', 'monthly', 'quarterly']
  if (!types.includes(task.checklist_type)) {
    if (start.getFullYear() === year && start.getMonth() === month) return [start.getDate()]
    return []
  }
  const advance = (d: Date) => {
    switch (task.checklist_type) {
      case 'daily':     d.setDate(d.getDate() + 1);   break
      case 'weekly':    d.setDate(d.getDate() + 7);   break
      case 'monthly':   d.setMonth(d.getMonth() + 1); break
      case 'quarterly': d.setMonth(d.getMonth() + 3); break
    }
  }
  const cur = new Date(start)
  while (cur < firstOfMonth) advance(cur)
  const days: number[] = []
  while (cur <= lastOfMonth) {
    days.push(cur.getDate())
    advance(cur)
  }
  return days
}

// ── Calendar sub-component (needs its own state for month navigation) ────────
function CalendarWidget({
  events, tasks, repeatableTasks, onTaskClick, mounted,
}: {
  events: CalendarEvent[]
  tasks: Task[]
  repeatableTasks: RepeatableTask[]
  onTaskClick: (t: Task) => void
  mounted: boolean
}) {
  const [month, setMonth] = useState(() => new Date())
  const [selectedDay, setSelectedDay] = useState<number | null>(null)
  const year = month.getFullYear()
  const mon = month.getMonth()
  const daysInMonth = new Date(year, mon + 1, 0).getDate()
  const firstDay = new Date(year, mon, 1).getDay()
  const todayDate = useMemo(() => { const d = new Date(); d.setHours(0,0,0,0); return d }, [])
  const isCurrentMonth = mon === todayDate.getMonth() && year === todayDate.getFullYear()

  const dayMap = useMemo(() => {
    const map: Record<number, { events: CalendarEvent[]; tasks: Task[]; recurring: RepeatableTask[] }> = {}
    const ensure = (d: number) => { if (!map[d]) map[d] = { events: [], tasks: [], recurring: [] } }
    events.forEach(e => {
      const d = new Date(e.date + 'T00:00:00')
      if (d.getFullYear() === year && d.getMonth() === mon) { ensure(d.getDate()); map[d.getDate()].events.push(e) }
    })
    tasks.forEach(t => {
      if (!t.due_date) return
      const d = new Date(t.due_date + 'T00:00:00')
      if (d.getFullYear() === year && d.getMonth() === mon) { ensure(d.getDate()); map[d.getDate()].tasks.push(t) }
    })
    repeatableTasks.forEach(rt => {
      getRecurringDaysInMonth(rt, year, mon).forEach(day => { ensure(day); map[day].recurring.push(rt) })
    })
    return map
  }, [events, tasks, repeatableTasks, year, mon])

  const monthName = month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const sel = selectedDay ? (dayMap[selectedDay] ?? { events: [], tasks: [], recurring: [] }) : null
  const totalSel = sel ? sel.events.length + sel.tasks.length + sel.recurring.length : 0
  const selLabel = selectedDay
    ? new Date(year, mon, selectedDay).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
    : ''

  return (
    <div className="rounded-xl border border-line bg-surface overflow-hidden h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-3.5 w-3.5 text-faint" />
          <span className="text-sm font-semibold text-ink">{monthName}</span>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => { setMonth(new Date(year, mon - 1, 1)); setSelectedDay(null) }}
            className="flex h-6 w-6 items-center justify-center rounded-md text-faint hover:text-ink hover:bg-elevated transition-colors">
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          {!isCurrentMonth && (
            <button onClick={() => { setMonth(new Date()); setSelectedDay(null) }}
              className="text-[11px] text-accent hover:text-accent-hover font-medium px-1.5 transition-colors">Today</button>
          )}
          <button onClick={() => { setMonth(new Date(year, mon + 1, 1)); setSelectedDay(null) }}
            className="flex h-6 w-6 items-center justify-center rounded-md text-faint hover:text-ink hover:bg-elevated transition-colors">
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <a href="/calendar" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors ml-2">
            Open <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
      </div>
      {/* Day-of-week headers */}
      <div className="grid grid-cols-7 border-b border-line flex-shrink-0">
        {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => (
          <div key={d} className="text-center text-[10px] font-semibold text-faint py-1.5">{d}</div>
        ))}
      </div>
      {/* Days grid */}
      <div className="flex-1 overflow-hidden">
        <div className="grid grid-cols-7 auto-rows-fr h-full">
          {Array.from({ length: firstDay }).map((_, i) => (
            <div key={`e${i}`} className="border-b border-r border-line/30" />
          ))}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1
            const isToday = isCurrentMonth && day === todayDate.getDate()
            const data = dayMap[day]
            const total = data ? data.events.length + data.tasks.length + data.recurring.length : 0
            const isSel = selectedDay === day
            return (
              <button key={day} onClick={() => setSelectedDay(isSel ? null : day)}
                className={cn('flex flex-col items-center pt-1 border-b border-r border-line/30 hover:bg-elevated/40 transition-colors', isSel && 'bg-accent/5')}>
                <span className={cn('flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-medium leading-none',
                  isToday ? 'bg-accent text-white font-bold' : isSel ? 'text-accent' : 'text-muted')}>
                  {day}
                </span>
                {total > 0 && (
                  <div className="flex gap-0.5 mt-0.5 flex-wrap justify-center">
                    {data!.events.slice(0, 2).map((e, ei) => (
                      <div key={`ev${ei}`} className={cn('h-1 w-1 rounded-full', EVENT_COLORS[e.color] ?? 'bg-accent')} />
                    ))}
                    {data!.tasks.slice(0, 1).map((_, ti) => (
                      <div key={`tk${ti}`} className="h-1 w-1 rounded-full bg-amber-400" />
                    ))}
                    {data!.recurring.length > 0 && (
                      <div className="h-1 w-1 rounded-full bg-emerald-400" />
                    )}
                  </div>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Floating day detail modal */}
      {selectedDay !== null && sel && mounted && createPortal(
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setSelectedDay(null)} />
          <div className="relative w-full max-w-sm bg-surface border border-line rounded-2xl shadow-2xl overflow-hidden"
            style={{ animation: 'slide-up-fade 0.2s ease-out' }}>
            {/* Modal header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-line">
              <div>
                <p className="text-sm font-semibold text-ink">{selLabel}</p>
                <p className="text-[11px] text-faint mt-0.5">{totalSel} {totalSel === 1 ? 'item' : 'items'}</p>
              </div>
              <button onClick={() => setSelectedDay(null)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-faint hover:text-ink hover:bg-elevated transition-colors">
                <X className="h-4 w-4" />
              </button>
            </div>
            {/* Items */}
            <div className="max-h-72 overflow-y-auto divide-y divide-line/60">
              {totalSel === 0 && (
                <div className="flex flex-col items-center justify-center py-8 gap-2">
                  <CalendarDays className="h-8 w-8 text-faint/40" />
                  <p className="text-sm text-faint">Nothing scheduled</p>
                </div>
              )}
              {sel.events.map(e => (
                <div key={e.id} className="flex items-start gap-3 px-4 py-3">
                  <div className={cn('h-2 w-2 rounded-full flex-shrink-0 mt-1.5', EVENT_COLORS[e.color] ?? 'bg-accent')} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink truncate">{e.title}</p>
                    {e.description && <p className="text-xs text-muted mt-0.5 line-clamp-2">{e.description}</p>}
                    {e.start_time && (
                      <p className="text-[11px] text-faint mt-0.5">
                        {fmtTime(e.start_time)}{e.end_time ? ` – ${fmtTime(e.end_time)}` : ''}
                      </p>
                    )}
                  </div>
                  <span className="text-[10px] bg-elevated text-faint rounded px-1.5 py-0.5 flex-shrink-0">Event</span>
                </div>
              ))}
              {sel.tasks.map(t => (
                <button key={t.id} onClick={() => { onTaskClick(t); setSelectedDay(null) }}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-elevated/40 transition-colors text-left">
                  <CheckCircle2 className="h-4 w-4 text-amber-400 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink truncate">{t.title}</p>
                    <p className="text-[11px] text-faint mt-0.5">Due today · {t.checklist_type}</p>
                  </div>
                  <StatusBadge status={t.status as 1|2|3} />
                </button>
              ))}
              {sel.recurring.map(rt => (
                <div key={rt.id} className="flex items-center gap-3 px-4 py-3">
                  <RefreshCw className="h-3.5 w-3.5 text-emerald-400 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink truncate">{rt.title}</p>
                    <p className="text-[11px] text-faint mt-0.5 capitalize">{rt.checklist_type} · recurring</p>
                  </div>
                </div>
              ))}
            </div>
            {/* Footer */}
            <div className="px-4 py-3 border-t border-line">
              <a href="/calendar"
                className="flex items-center justify-center gap-1.5 w-full py-2 rounded-lg text-xs font-medium text-accent hover:bg-accent/10 transition-colors">
                Open full calendar <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}

export function DashboardClient({
  tasks: initialTasks, teamMembers, positions, projects, companyId, currentUserId,
  notes, calendarEvents, repeatableTasks, invoices, transactions, budgets, announcements, timeEntries, workerRates,
}: DashboardClientProps) {
  const router = useRouter()
  const { prefs } = useUIPreferences()
  const [tasks, setTasks] = useState(initialTasks)
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [listModal, setListModal] = useState<{ title: string; tasks: Task[] } | null>(null)
  const [listFilter, setListFilter] = useState<number | null>(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => { setMounted(true) }, [])
  useEffect(() => {
    document.body.style.overflow = listModal ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [listModal])

  const getName = (id: string) => teamMembers.find(m => m.id === id)?.full_name ?? 'Unknown'

  const {
    myTasks, approvals, allAssigned, inProgressList, doneThisWeekList, teamActivity, overdueList,
    myHoursWeek, myHoursToday, teamHours,
    monthlyIncome, monthlyExpenses, monthlyTxnCount,
    pendingInvoicesList, paidThisMonthCount,
    totalBudgeted, totalSpent,
    totalMonthlyPayroll,
    upcomingEventsList, todayEventsList, thisWeekEventCount,
    pinnedNotesList, todayStr,
  } = useMemo(() => {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
    const today = new Date(); today.setHours(0, 0, 0, 0)
    const _todayStr = today.toISOString().split('T')[0]
    const monthStartStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`
    const weekEndDate = new Date(today); weekEndDate.setDate(today.getDate() + (6 - today.getDay()))
    const weekEndStr = weekEndDate.toISOString().split('T')[0]

    // Time entries — fetched from week start server-side, all entries are this week
    const myEntries = timeEntries.filter(e => e.user_id === currentUserId)
    const _myHoursWeek = myEntries.reduce((s, e) => s + (e.hours ?? 0), 0)
    const _myHoursToday = myEntries.filter(e => e.date === _todayStr).reduce((s, e) => s + (e.hours ?? 0), 0)
    const _teamHours = teamMembers.map(m => ({
      ...m, hours: timeEntries.filter(e => e.user_id === m.id).reduce((s, e) => s + (e.hours ?? 0), 0)
    }))

    // Finance
    const monthlyTxns = transactions.filter(t => t.date >= monthStartStr)
    const _monthlyIncome   = monthlyTxns.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0)
    const _monthlyExpenses = monthlyTxns.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
    const _pendingInvs     = invoices.filter(i => i.status === 'pending' || i.status === 'overdue')
    const _paidThisMonth   = invoices.filter(i => i.status === 'paid' && (i.due_date ?? '') >= monthStartStr).length
    const _totalBudgeted   = budgets.reduce((s, b) => s + b.budgeted_amount, 0)
    const _totalSpent      = budgets.reduce((s, b) => s + b.spent_amount, 0)
    const rateById = new Map(workerRates.map(r => [r.user_id, r]))
    const _payroll = +timeEntries
      .filter(e => e.status !== 'rejected')
      .reduce((s, e) => {
        const rate = rateById.get(e.user_id)
        if (!rate) return s
        if (rate.pay_type === 'salary') {
          return s + (rate.monthly_salary / 30) * ((e.hours ?? 0) / 8)
        }
        return s + (e.hours ?? 0) * rate.hourly_rate
      }, 0)
      .toFixed(2)

    // Calendar
    const _upcoming = calendarEvents.filter(e => e.date >= _todayStr).slice(0, 10)
    const _todayEvts = calendarEvents.filter(e => e.date === _todayStr)
    const _weekEvtCount = calendarEvents.filter(e => e.date >= _todayStr && e.date <= weekEndStr).length

    // Notes
    const _pinned = notes.filter(n => n.pinned)

    return {
      myTasks:          tasks.filter(t => t.assignee_id === currentUserId && t.status === 3).slice(0, 8),
      approvals:        tasks.filter(t => t.manager_id === currentUserId && t.status === 2),
      allAssigned:      tasks.filter(t => t.manager_id === currentUserId).sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime()),
      inProgressList:   tasks.filter(t => t.status === 3),
      doneThisWeekList: tasks.filter(t => t.status === 1 && t.updated_at && new Date(t.updated_at).getTime() > weekAgo),
      teamActivity:     tasks
        .filter(t => t.assignee_id !== currentUserId && t.updated_at)
        .sort((a, b) => new Date(b.updated_at!).getTime() - new Date(a.updated_at!).getTime())
        .slice(0, 8),
      overdueList:      tasks
        .filter(t => t.status !== 1 && t.due_date && new Date(t.due_date + 'T00:00:00') < today)
        .sort((a, b) => new Date(a.due_date!).getTime() - new Date(b.due_date!).getTime()),
      myHoursWeek: _myHoursWeek, myHoursToday: _myHoursToday, teamHours: _teamHours,
      monthlyIncome: _monthlyIncome, monthlyExpenses: _monthlyExpenses, monthlyTxnCount: monthlyTxns.length,
      pendingInvoicesList: _pendingInvs, paidThisMonthCount: _paidThisMonth,
      totalBudgeted: _totalBudgeted, totalSpent: _totalSpent,
      totalMonthlyPayroll: _payroll,
      upcomingEventsList: _upcoming, todayEventsList: _todayEvts, thisWeekEventCount: _weekEvtCount,
      pinnedNotesList: _pinned, todayStr: _todayStr,
    }
  }, [tasks, currentUserId, timeEntries, teamMembers, transactions, invoices, budgets, workerRates, calendarEvents, notes])

  const slots = prefs.homeSlots

  // ── Small widget renderer ────────────────────────────────────────────────────
  // selfContained=false → raw content only (slot-b's outer container provides border/bg)
  // selfContained=true  → self-wrapping with border + bg (for slot-e and slot-f)
  const renderSmall = (widgetId: string, selfContained = true, extraCls?: string): React.ReactNode => {
    let inner: React.ReactNode

    switch (widgetId) {

      case 'need-approval':
        inner = (
          <>
            <div className="flex items-center gap-2 px-4 h-11 border-b border-line flex-shrink-0">
              <BellRing className="h-3.5 w-3.5 text-amber-400" />
              <h2 className="text-sm font-semibold text-ink">Need Approval</h2>
              {approvals.length > 0 && (
                <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 tabular-nums">
                  {approvals.length}
                </span>
              )}
            </div>
            <div className="flex-1 overflow-y-auto">
              {approvals.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center px-4">
                  <CheckCircle2 className="h-6 w-6 text-faint mb-2" />
                  <p className="text-xs text-faint">Nothing waiting on you</p>
                </div>
              ) : approvals.map(task => (
                <button key={task.id} onClick={() => setSelectedTask(task)}
                  className="w-full border-b border-line last:border-b-0 hover:bg-elevated/60 transition-all duration-150 ease-out text-left group overflow-hidden">
                  <div className="flex items-center gap-3 px-4 py-3 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/10 text-amber-400 text-[9px] font-bold flex-shrink-0">
                      {getInitials(getName(task.assignee_id))}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-ink truncate">{task.title}</p>
                      <p className="text-[11px] text-faint truncate">{getName(task.assignee_id)}</p>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 text-faint flex-shrink-0" />
                  </div>
                </button>
              ))}
            </div>
          </>
        )
        break

      case 'assigned-by-you':
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <h2 className="text-sm font-semibold text-ink">Assigned by you</h2>
              <button
                onClick={() => { setListFilter(null); setListModal({ title: 'Tasks you assigned', tasks: allAssigned }) }}
                className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors"
              >
                See all <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <div className="px-4 py-3 space-y-1">
                {[
                  { label: 'In progress', count: allAssigned.filter(t => t.status === 3).length, cls: 'bg-blue-500/10 text-blue-300' },
                  { label: 'Awaiting',    count: allAssigned.filter(t => t.status === 2).length, cls: 'bg-amber-500/10 text-amber-300' },
                  { label: 'Completed',   count: allAssigned.filter(t => t.status === 1).length, cls: 'bg-emerald-500/10 text-emerald-400' },
                ].map(row => (
                  <div key={row.label} className="flex items-center justify-between py-1">
                    <span className="text-xs text-muted">{row.label}</span>
                    <span className={cn('text-[11px] font-bold px-2 py-0.5 rounded tabular-nums', row.cls)}>{row.count}</span>
                  </div>
                ))}
                <div className="pt-2 mt-1 border-t border-line flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink">Total</span>
                  <span className="text-xs font-bold text-ink tabular-nums">{allAssigned.length}</span>
                </div>
              </div>
            </div>
          </>
        )
        break

      case 'projects':
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <Folder className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Projects</h2>
              </div>
              <a href="/projects" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                View all <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 overflow-y-auto min-h-0">
              {projects.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center px-4">
                  <Folder className="h-6 w-6 text-faint mb-2" />
                  <p className="text-xs text-faint">No projects yet</p>
                </div>
              ) : (
                <div className="flex flex-col gap-1 p-3">
                  {projects.map(project => (
                    <a key={project.id} href={`/projects/${project.id}`}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-md text-xs font-medium text-muted hover:text-ink hover:bg-elevated/60 transition-colors">
                      <span className={cn('h-1.5 w-1.5 rounded-full flex-shrink-0', PROJECT_COLOR_DOT[project.color] ?? 'bg-faint')} />
                      {project.name}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </>
        )
        break

      case 'team-activity':
        inner = (
          <>
            <div className="flex items-center gap-2 px-4 h-11 border-b border-line flex-shrink-0">
              <Activity className="h-3.5 w-3.5 text-faint" />
              <h2 className="text-sm font-semibold text-ink">Team Activity</h2>
            </div>
            <div className="flex-1 overflow-y-auto">
              {teamActivity.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center px-4">
                  <Activity className="h-6 w-6 text-faint mb-2" />
                  <p className="text-xs text-faint">No recent team activity</p>
                </div>
              ) : teamActivity.map(task => {
                const name = getName(task.assignee_id)
                return (
                  <button key={task.id} onClick={() => setSelectedTask(task)}
                    className="w-full border-b border-line last:border-b-0 hover:bg-elevated/60 transition-all duration-150 ease-out text-left group overflow-hidden">
                    <div className="flex items-center gap-3 px-4 py-3 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-elevated text-[9px] font-bold text-muted flex-shrink-0 ring-1 ring-white/[0.07]">
                        {getInitials(name)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-ink truncate">{task.title}</p>
                        <p className="text-[11px] text-faint truncate">{name}</p>
                      </div>
                      {task.updated_at && (
                        <span className="text-[11px] text-faint flex-shrink-0">
                          {formatTimeAgo(new Date(task.updated_at))}
                        </span>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </>
        )
        break

      case 'overdue-tasks':
        inner = (
          <>
            <div className="flex items-center gap-2 px-4 h-11 border-b border-line flex-shrink-0">
              <AlertTriangle className="h-3.5 w-3.5 text-danger" />
              <h2 className="text-sm font-semibold text-ink">Overdue</h2>
              {overdueList.length > 0 && (
                <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded bg-danger/15 text-danger tabular-nums">
                  {overdueList.length}
                </span>
              )}
            </div>
            <div className="flex-1 overflow-y-auto">
              {overdueList.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center px-4">
                  <CheckCircle2 className="h-6 w-6 text-faint mb-2" />
                  <p className="text-xs text-faint">No overdue tasks</p>
                </div>
              ) : overdueList.map(task => {
                const due = fmtDue(task.due_date, task.status)
                return (
                  <button key={task.id} onClick={() => setSelectedTask(task)}
                    className="w-full border-b border-line last:border-b-0 hover:bg-elevated/60 transition-all duration-150 ease-out text-left group overflow-hidden">
                    <div className="flex items-center gap-3 px-4 py-3 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-danger/10 text-danger text-[9px] font-bold flex-shrink-0">
                        {getInitials(getName(task.assignee_id))}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-ink truncate">{task.title}</p>
                        <p className="text-[11px] text-faint truncate">{getName(task.assignee_id)}</p>
                      </div>
                      {due && <span className={cn('text-xs tabular-nums flex-shrink-0', due.cls)}>{due.label}</span>}
                    </div>
                  </button>
                )
              })}
            </div>
          </>
        )
        break

      case 'team-members':
        inner = (
          <>
            <div className="flex items-center gap-2 px-4 h-11 border-b border-line flex-shrink-0">
              <Users2 className="h-3.5 w-3.5 text-faint" />
              <h2 className="text-sm font-semibold text-ink">Team Members</h2>
              <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded bg-elevated text-faint tabular-nums">{teamMembers.length}</span>
            </div>
            <div className="flex-1 overflow-y-auto">
              {teamMembers.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center px-4">
                  <Users2 className="h-6 w-6 text-faint mb-2" />
                  <p className="text-xs text-faint">No team members yet</p>
                </div>
              ) : teamMembers.map(member => (
                <div key={member.id} className="flex items-center gap-3 px-4 py-2.5 border-b border-line last:border-b-0">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-elevated text-[9px] font-bold text-muted flex-shrink-0 ring-1 ring-white/[0.07]">
                    {getInitials(member.full_name)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{member.full_name}</p>
                    <p className="text-[11px] text-faint truncate">{member.position ?? member.role}</p>
                  </div>
                </div>
              ))}
            </div>
          </>
        )
        break

      case 'working-hours':
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Working Hours</h2>
              </div>
              <a href="/salary/me" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                My Hours <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 flex flex-col justify-center gap-2 px-4">
              <div className="flex items-center justify-between py-2 border-b border-line">
                <span className="text-xs text-muted">This week</span>
                <span className="text-base font-bold text-gradient-accent tabular-nums">{myHoursWeek.toFixed(1)}h</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-xs text-muted">Today</span>
                <span className="text-base font-bold text-ink tabular-nums">{myHoursToday.toFixed(1)}h</span>
              </div>
              {myHoursWeek === 0 && (
                <p className="text-[11px] text-faint text-center mt-1">Log hours on the Salary page</p>
              )}
            </div>
          </>
        )
        break

      case 'upcoming-events':
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Upcoming Events</h2>
              </div>
              <a href="/calendar" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                Calendar <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 overflow-y-auto">
              {upcomingEventsList.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-2">
                  <CalendarDays className="h-6 w-6 text-faint" />
                  <p className="text-xs text-faint">No upcoming events</p>
                </div>
              ) : upcomingEventsList.map(e => (
                <div key={e.id} className="flex items-center gap-3 px-4 py-2.5 border-b border-line last:border-0">
                  <div className={cn('h-2 w-2 rounded-full flex-shrink-0', EVENT_COLORS[e.color] ?? 'bg-accent')} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{e.title}</p>
                    <p className="text-[11px] text-faint">{fmtDate(e.date)}{e.start_time ? ` · ${fmtTime(e.start_time)}` : ''}</p>
                  </div>
                </div>
              ))}
            </div>
          </>
        )
        break

      case 'recent-notes':
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Recent Notes</h2>
              </div>
              <a href="/notes" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                Notes <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 overflow-y-auto">
              {notes.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-2">
                  <FileText className="h-6 w-6 text-faint" />
                  <p className="text-xs text-faint">No notes yet</p>
                </div>
              ) : notes.slice(0, 5).map(n => (
                <a key={n.id} href="/notes" className="flex flex-col gap-0.5 px-4 py-2.5 border-b border-line last:border-0 hover:bg-elevated/40 transition-colors">
                  <p className="text-sm font-medium text-ink truncate">{n.title}</p>
                  <p className="text-[11px] text-faint truncate">{n.content.slice(0, 60)}</p>
                </a>
              ))}
            </div>
          </>
        )
        break

      case 'pending-invoices':
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <Receipt className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Pending Invoices</h2>
              </div>
              {pendingInvoicesList.length > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 tabular-nums">{pendingInvoicesList.length}</span>
              )}
              <a href="/finance/invoices" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors ml-2">
                View <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 overflow-y-auto">
              {pendingInvoicesList.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-2">
                  <CheckCircle2 className="h-6 w-6 text-faint" />
                  <p className="text-xs text-faint">All invoices settled</p>
                </div>
              ) : pendingInvoicesList.slice(0, 5).map(inv => {
                const st = INVOICE_STATUS[inv.status] ?? INVOICE_STATUS.draft
                return (
                  <div key={inv.id} className="flex items-center gap-3 px-4 py-2.5 border-b border-line last:border-0">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-ink truncate">{inv.client_name}</p>
                      <p className="text-[11px] text-faint">{fmtCurrency(inv.amount)}{inv.due_date ? ` · Due ${fmtDate(inv.due_date)}` : ''}</p>
                    </div>
                    <span className={cn('text-[10px] font-semibold px-1.5 py-0.5 rounded flex-shrink-0', st.cls)}>{st.label}</span>
                  </div>
                )
              })}
            </div>
          </>
        )
        break

      case 'cash-flow':
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <Activity className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Cash Flow</h2>
              </div>
              <a href="/finance/cashflow" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                View <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 flex flex-col justify-center gap-2 px-4">
              <div className="flex items-center justify-between py-2 border-b border-line">
                <div className="flex items-center gap-1.5">
                  <div className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span className="text-xs text-muted">Income</span>
                </div>
                <span className="text-sm font-bold text-emerald-400 tabular-nums">{fmtCurrency(monthlyIncome)}</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <div className="flex items-center gap-1.5">
                  <div className="h-1.5 w-1.5 rounded-full bg-red-400" />
                  <span className="text-xs text-muted">Expenses</span>
                </div>
                <span className="text-sm font-bold text-red-400 tabular-nums">{fmtCurrency(monthlyExpenses)}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-t border-line mt-1">
                <span className="text-xs font-semibold text-ink">Net</span>
                <span className={cn('text-sm font-bold tabular-nums', (monthlyIncome - monthlyExpenses) >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                  {(monthlyIncome - monthlyExpenses) >= 0 ? '+' : ''}{fmtCurrency(monthlyIncome - monthlyExpenses)}
                </span>
              </div>
              {transactions.length === 0 && <p className="text-[11px] text-faint text-center">No transactions this month</p>}
            </div>
          </>
        )
        break

      case 'quick-create-task':
        inner = (
          <QuickCreateTaskWidget teamMembers={teamMembers} currentUserId={currentUserId} />
        )
        break

      case 'mentions': {
        const mentionTasks = tasks
          .filter(t => t.assignee_id === currentUserId && t.manager_id !== currentUserId)
          .slice(0, 6)
        inner = (
          <>
            <div className="flex items-center gap-2 px-4 h-11 border-b border-line flex-shrink-0">
              <AtSign className="h-3.5 w-3.5 text-accent" />
              <h2 className="text-sm font-semibold text-ink">Assigned to Me</h2>
              {mentionTasks.length > 0 && (
                <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded bg-accent/10 text-accent tabular-nums">
                  {mentionTasks.length}
                </span>
              )}
            </div>
            <div className="flex-1 overflow-y-auto">
              {mentionTasks.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-2 px-4">
                  <AtSign className="h-6 w-6 text-faint" />
                  <p className="text-xs text-faint text-center">No tasks assigned<br />by teammates</p>
                </div>
              ) : mentionTasks.map(t => {
                const mgr = teamMembers.find(m => m.id === t.manager_id)
                return (
                  <button key={t.id} onClick={() => setSelectedTask(t)}
                    className="w-full flex items-center gap-3 px-4 py-2.5 border-b border-line last:border-0 hover:bg-elevated/60 transition-colors text-left">
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-elevated text-[9px] font-bold text-muted flex-shrink-0 ring-1 ring-white/[0.07]">
                      {getInitials(mgr?.full_name ?? '?')}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-ink truncate">{t.title}</p>
                      <p className="text-[11px] text-faint">{mgr?.full_name ?? 'Unknown'}</p>
                    </div>
                    <StatusBadge status={t.status as 1 | 2 | 3} />
                  </button>
                )
              })}
            </div>
          </>
        )
        break
      }

      case 'active-timer':
        inner = (
          <ActiveTimerWidget />
        )
        break

      case 'budget-status':
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <PieChart className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Budget Status</h2>
              </div>
              <a href="/finance/budget" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                Budget <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-2 space-y-3">
              {budgets.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-2">
                  <PieChart className="h-6 w-6 text-faint" />
                  <p className="text-xs text-faint">No budgets set up</p>
                </div>
              ) : budgets.slice(0, 4).map(b => {
                const pct = b.budgeted_amount > 0 ? Math.min(100, Math.round((b.spent_amount / b.budgeted_amount) * 100)) : 0
                const barCls = pct >= 90 ? 'bg-red-400/60' : pct >= 70 ? 'bg-amber-400/50' : 'bg-accent/40'
                return (
                  <div key={b.id} className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-muted truncate max-w-[60%]">{b.category}</span>
                      <span className="text-faint tabular-nums">{pct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-elevated/60 overflow-hidden">
                      <div className={cn('h-full rounded-full transition-all duration-500', barCls)} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )
        break

      case 'revenue-summary':
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <DollarSign className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Revenue</h2>
              </div>
              <a href="/finance" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                Finance <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 flex flex-col justify-center px-4 gap-3">
              <div>
                <p className="text-3xl font-bold text-gradient-emerald tabular-nums">{fmtCurrency(monthlyIncome)}</p>
                <p className="text-[11px] text-faint mt-0.5">Income this month</p>
              </div>
              <div className="h-px bg-line" />
              <div>
                <p className="text-xl font-bold text-gradient-red tabular-nums">{fmtCurrency(monthlyExpenses)}</p>
                <p className="text-[11px] text-faint mt-0.5">Expenses this month</p>
              </div>
            </div>
          </>
        )
        break

      case 'team-birthdays': {
        const now2 = new Date()
        const thisMonth = now2.getMonth()
        const thisYear = now2.getFullYear()
        const anniversaries = teamMembers
          .filter(m => m.created_at)
          .map(m => {
            const joined = new Date(m.created_at!)
            const years = thisYear - joined.getFullYear()
            const isThisMonth = joined.getMonth() === thisMonth
            const daysUntil = new Date(thisYear, joined.getMonth(), joined.getDate()).getTime() - now2.getTime()
            return { ...m, years, isThisMonth, daysUntil, joinedDay: joined.getDate() }
          })
          .filter(m => m.isThisMonth && m.years > 0)
          .sort((a, b) => a.joinedDay - b.joinedDay)
        const newMembers = teamMembers
          .filter(m => m.created_at)
          .filter(m => {
            const d = new Date(m.created_at!)
            return (now2.getTime() - d.getTime()) < 30 * 24 * 60 * 60 * 1000
          })
        inner = (
          <>
            <div className="flex items-center gap-2 px-4 h-11 border-b border-line flex-shrink-0">
              <Gift className="h-3.5 w-3.5 text-amber-400" />
              <h2 className="text-sm font-semibold text-ink">Team Milestones</h2>
            </div>
            <div className="flex-1 overflow-y-auto">
              {anniversaries.length === 0 && newMembers.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-2 px-4">
                  <Gift className="h-6 w-6 text-faint" />
                  <p className="text-xs text-faint text-center">No anniversaries<br />this month</p>
                </div>
              ) : (
                <>
                  {anniversaries.map(m => (
                    <div key={m.id} className="flex items-center gap-3 px-4 py-2.5 border-b border-line last:border-0">
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/15 text-[10px] font-bold text-amber-400 flex-shrink-0">
                        {getInitials(m.full_name)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-ink truncate">{m.full_name}</p>
                        <p className="text-[11px] text-faint">{m.years} year{m.years !== 1 ? 's' : ''} anniversary</p>
                      </div>
                      <Gift className="h-3.5 w-3.5 text-amber-400/60 flex-shrink-0" />
                    </div>
                  ))}
                  {newMembers.map(m => (
                    <div key={m.id} className="flex items-center gap-3 px-4 py-2.5 border-b border-line last:border-0">
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/10 text-[10px] font-bold text-accent flex-shrink-0">
                        {getInitials(m.full_name)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-ink truncate">{m.full_name}</p>
                        <p className="text-[11px] text-faint">New team member</p>
                      </div>
                      <span className="text-[10px] text-accent font-medium px-1.5 py-0.5 rounded bg-accent/10">New</span>
                    </div>
                  ))}
                </>
              )}
            </div>
          </>
        )
        break
      }

      case 'my-schedule':
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <CalendarCheck className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">My Schedule</h2>
              </div>
              <a href="/calendar" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                Calendar <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 overflow-y-auto">
              {todayEventsList.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-2">
                  <CalendarCheck className="h-6 w-6 text-faint" />
                  <p className="text-xs text-faint">No events today</p>
                </div>
              ) : todayEventsList.map(e => (
                <div key={e.id} className="flex items-center gap-3 px-4 py-2.5 border-b border-line last:border-0">
                  <div className={cn('h-2 w-2 rounded-full flex-shrink-0', EVENT_COLORS[e.color] ?? 'bg-accent')} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{e.title}</p>
                    {e.start_time && <p className="text-[11px] text-faint">{fmtTime(e.start_time)}{e.end_time ? ` – ${fmtTime(e.end_time)}` : ''}</p>}
                  </div>
                </div>
              ))}
            </div>
          </>
        )
        break

      case 'recent-files': {
        const taskWithFiles = tasks.filter(t => t.task_items && t.task_items.length > 0).slice(0, 5)
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <Files className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Recent Files</h2>
              </div>
              <a href="/tasks" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                Tasks <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 flex flex-col gap-2 px-4 py-3">
              <p className="text-[11px] text-faint">Files attached to tasks:</p>
              {taskWithFiles.length === 0 ? (
                <div className="flex flex-col items-center justify-center flex-1 gap-2">
                  <Files className="h-6 w-6 text-faint" />
                  <p className="text-xs text-faint text-center">No task files yet.<br />Open a task to attach files.</p>
                  <a href="/tasks" className="text-xs text-accent hover:text-accent-hover transition-colors">Browse tasks →</a>
                </div>
              ) : taskWithFiles.map(t => (
                <button key={t.id} onClick={() => setSelectedTask(t)}
                  className="flex items-center gap-2.5 rounded-lg bg-elevated hover:bg-elevated/60 px-3 py-2 transition-colors text-left">
                  <FileText className="h-4 w-4 text-faint flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-ink truncate">{t.title}</p>
                    <p className="text-[11px] text-faint">{t.task_items!.length} item{t.task_items!.length !== 1 ? 's' : ''}</p>
                  </div>
                </button>
              ))}
            </div>
          </>
        )
        break
      }

      case 'hours-team':
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <Users className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Team Hours</h2>
              </div>
              <a href="/salary" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                View <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 overflow-y-auto">
              {teamMembers.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center px-4">
                  <Users className="h-6 w-6 text-faint mb-2" />
                  <p className="text-xs text-faint">No team members yet</p>
                </div>
              ) : teamHours.slice(0, 6).map(member => (
                <div key={member.id} className="flex items-center gap-3 px-4 py-2.5 border-b border-line last:border-b-0">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-elevated text-[9px] font-bold text-muted flex-shrink-0 ring-1 ring-white/[0.07]">
                    {getInitials(member.full_name)}
                  </div>
                  <span className="text-xs text-ink truncate flex-1">{member.full_name}</span>
                  <span className={cn('text-[11px] flex-shrink-0 tabular-nums', member.hours > 0 ? 'text-ink font-medium' : 'text-faint')}>
                    {member.hours > 0 ? `${member.hours.toFixed(1)}h` : '—'}
                  </span>
                </div>
              ))}
            </div>
          </>
        )
        break

      case 'task-stats': {
        const open = inProgressList.length
        const done = doneThisWeekList.length
        const late = overdueList.length
        inner = (
          <>
            <div className="flex items-center gap-2 px-4 h-11 border-b border-line flex-shrink-0">
              <CheckCircle2 className="h-3.5 w-3.5 text-faint" />
              <h2 className="text-sm font-semibold text-ink">Task Stats</h2>
            </div>
            <div className="flex-1 grid grid-cols-3 divide-x divide-line">
              {[
                { label: 'Open', val: open, cls: 'text-gradient-blue' },
                { label: 'Done', val: done, cls: 'text-gradient-emerald' },
                { label: 'Late', val: late, cls: 'text-gradient-red' },
              ].map(s => (
                <div key={s.label} className="flex flex-col items-center justify-center gap-0.5 py-2">
                  <span className={cn('text-xl font-bold tabular-nums', s.cls)}>{s.val}</span>
                  <span className="text-[10px] text-faint">{s.label}</span>
                </div>
              ))}
            </div>
          </>
        )
        break
      }

      case 'department-summary': {
        const depts = teamMembers.reduce<Record<string, number>>((acc, m) => {
          const d = m.department || 'General'
          acc[d] = (acc[d] ?? 0) + 1
          return acc
        }, {})
        const deptColors = ['bg-indigo-400/20 text-indigo-300', 'bg-emerald-400/20 text-emerald-300', 'bg-amber-400/20 text-amber-300', 'bg-violet-400/20 text-violet-300', 'bg-sky-400/20 text-sky-300']
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <Building2 className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Departments</h2>
              </div>
              <a href="/team" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                Team <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1.5">
              {Object.keys(depts).length === 0 ? (
                <div className="flex items-center justify-center h-full">
                  <p className="text-xs text-faint">No departments yet</p>
                </div>
              ) : Object.entries(depts).map(([dept, count], i) => (
                <div key={dept} className="flex items-center gap-2">
                  <span className={cn('text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0', deptColors[i % deptColors.length])}>
                    {count}
                  </span>
                  <span className="text-xs text-ink truncate">{dept}</span>
                </div>
              ))}
            </div>
          </>
        )
        break
      }

      case 'payroll-summary':
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <DollarSign className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Payroll</h2>
              </div>
              <a href="/salary" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                Salary <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 flex flex-col justify-center gap-3 px-4">
              <div className="flex items-center justify-between py-1.5 border-b border-line">
                <span className="text-xs text-muted">Team members</span>
                <span className="text-sm font-semibold text-ink tabular-nums">{teamMembers.length}</span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-xs text-muted">Monthly total</span>
                <span className={cn('text-sm font-semibold tabular-nums', totalMonthlyPayroll > 0 ? 'text-ink' : 'text-faint')}>
                  {totalMonthlyPayroll > 0 ? fmtCurrency(totalMonthlyPayroll) : '—'}
                </span>
              </div>
            </div>
          </>
        )
        break

      case 'hr-reports':
        inner = (
          <>
            <div className="flex items-center gap-2 px-4 h-11 border-b border-line flex-shrink-0">
              <BarChart3 className="h-3.5 w-3.5 text-faint" />
              <h2 className="text-sm font-semibold text-ink">HR Reports</h2>
            </div>
            <div className="flex-1 overflow-y-auto">
              {[
                { label: 'Team Report',   href: '/reports', icon: Users2 },
                { label: 'Salary Report', href: '/salary',  icon: DollarSign },
                { label: 'Preview',       href: '/preview', icon: FileText },
              ].map(link => {
                const Icon = link.icon
                return (
                  <a key={link.href} href={link.href}
                    className="flex items-center gap-3 px-4 py-3 border-b border-line last:border-b-0 hover:bg-elevated/40 transition-colors">
                    <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-elevated/80 ring-1 ring-white/[0.05] flex-shrink-0">
                      <Icon className="h-3.5 w-3.5 text-faint" />
                    </div>
                    <span className="text-sm text-ink">{link.label}</span>
                    <ChevronRight className="h-3.5 w-3.5 text-faint ml-auto" />
                  </a>
                )
              })}
            </div>
          </>
        )
        break

      case 'calendar-today':
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Today&apos;s Events</h2>
              </div>
              <a href="/calendar" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                Calendar <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 overflow-y-auto">
              {todayEventsList.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-2">
                  <CalendarDays className="h-6 w-6 text-faint" />
                  <p className="text-xs text-faint">No events today</p>
                </div>
              ) : todayEventsList.map(e => (
                <div key={e.id} className="flex items-center gap-3 px-4 py-2.5 border-b border-line last:border-0">
                  <div className={cn('h-2 w-2 rounded-full flex-shrink-0', EVENT_COLORS[e.color] ?? 'bg-accent')} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{e.title}</p>
                    {e.start_time && <p className="text-[11px] text-faint">{fmtTime(e.start_time)}</p>}
                  </div>
                </div>
              ))}
            </div>
          </>
        )
        break

      case 'pinned-notes':
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <Bookmark className="h-3.5 w-3.5 text-accent/70" />
                <h2 className="text-sm font-semibold text-ink">Pinned Notes</h2>
              </div>
              <a href="/notes" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                Notes <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 overflow-y-auto">
              {pinnedNotesList.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-2">
                  <Bookmark className="h-6 w-6 text-faint" />
                  <p className="text-xs text-faint">No pinned notes</p>
                </div>
              ) : pinnedNotesList.map(n => (
                <a key={n.id} href="/notes" className="flex flex-col gap-0.5 px-4 py-2.5 border-b border-line last:border-0 hover:bg-elevated/40 transition-colors">
                  <div className="flex items-center gap-1.5">
                    <Bookmark className="h-3 w-3 text-accent/70 flex-shrink-0" />
                    <p className="text-sm font-medium text-ink truncate">{n.title}</p>
                  </div>
                  <p className="text-[11px] text-faint truncate pl-4">{n.content.slice(0, 50)}</p>
                </a>
              ))}
            </div>
          </>
        )
        break

      case 'recent-transactions':
        inner = (
          <>
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <ArrowLeftRight className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Transactions</h2>
              </div>
              <a href="/finance/transactions" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                View <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 overflow-y-auto">
              {transactions.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-2">
                  <ArrowLeftRight className="h-6 w-6 text-faint" />
                  <p className="text-xs text-faint">No transactions yet</p>
                </div>
              ) : transactions.slice(0, 6).map(t => (
                <div key={t.id} className="flex items-center gap-3 px-4 py-2.5 border-b border-line last:border-0">
                  <div className={cn('flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold flex-shrink-0',
                    t.type === 'income' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400')}>
                    {t.type === 'income' ? '+' : '−'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{t.description ?? t.category}</p>
                    <p className="text-[11px] text-faint">{fmtDate(t.date)} · {t.category}</p>
                  </div>
                  <span className={cn('text-sm font-semibold tabular-nums flex-shrink-0',
                    t.type === 'income' ? 'text-emerald-400' : 'text-red-400')}>
                    {t.type === 'income' ? '+' : '−'}{fmtCurrency(t.amount)}
                  </span>
                </div>
              ))}
            </div>
          </>
        )
        break

      case 'finance-reports':
        inner = (
          <>
            <div className="flex items-center gap-2 px-4 h-11 border-b border-line flex-shrink-0">
              <FileText className="h-3.5 w-3.5 text-faint" />
              <h2 className="text-sm font-semibold text-ink">Finance Reports</h2>
            </div>
            <div className="flex-1 overflow-y-auto">
              {[
                { label: 'Finance Overview', href: '/finance',               icon: TrendingUp },
                { label: 'Reports',          href: '/finance/reports',       icon: BarChart3 },
                { label: 'Transactions',     href: '/finance/transactions',  icon: ArrowLeftRight },
              ].map(link => {
                const Icon = link.icon
                return (
                  <a key={link.href} href={link.href}
                    className="flex items-center gap-3 px-4 py-3 border-b border-line last:border-b-0 hover:bg-elevated/40 transition-colors">
                    <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-elevated/80 ring-1 ring-white/[0.05] flex-shrink-0">
                      <Icon className="h-3.5 w-3.5 text-faint" />
                    </div>
                    <span className="text-sm text-ink">{link.label}</span>
                    <ChevronRight className="h-3.5 w-3.5 text-faint ml-auto" />
                  </a>
                )
              })}
            </div>
          </>
        )
        break

      default:
        inner = (
          <div className="flex-1 flex items-center justify-center px-4">
            <p className="text-xs text-faint text-center">Widget not available</p>
          </div>
        )
    }

    if (selfContained) {
      return (
        <div className={cn("rounded-xl border border-line bg-surface overflow-hidden flex flex-col", extraCls)}>
          {inner}
        </div>
      )
    }
    return inner
  }

  // ── Large widget renderer (slot-a and slot-d) ────────────────────────────────
  const renderLarge = (widgetId: string): React.ReactNode => {
    switch (widgetId) {

      case 'ai-agent':
        return (
          <AiAgentBox
            companyId={companyId}
            currentUserId={currentUserId}
            teamMembers={teamMembers}
            positions={positions}
          />
        )

      case 'my-tasks':
        return (
          <div className="rounded-xl border border-line bg-surface overflow-hidden h-full">
            <div className="flex items-center justify-between px-4 h-11 border-b border-line">
              <h2 className="text-sm font-semibold text-ink">My Tasks</h2>
              <a href="/my-tasks" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                View all <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            {myTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <CheckCircle2 className="h-7 w-7 text-faint mb-2" />
                <p className="text-sm font-medium text-faint">No tasks assigned to you</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-[1fr_80px_72px_100px] items-center gap-3 px-4 py-2 bg-elevated border-b border-line">
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider pl-1">Task</span>
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Type</span>
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Due</span>
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Status</span>
                </div>
                <div className="min-h-[320px]">
                  {myTasks.map(task => {
                    const due = fmtDue(task.due_date, task.status)
                    return (
                      <button key={task.id} onClick={() => setSelectedTask(task)}
                        className="relative w-full border-b border-line last:border-b-0 hover:bg-elevated/40 transition-all duration-150 ease-out text-left group overflow-hidden">
                        {task.priority === 'urgent' && (
                          <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-danger z-10" />
                        )}
                        <div className="grid grid-cols-[1fr_80px_72px_100px] items-center gap-3 w-full px-4 py-2.5 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
                          <div className="flex items-center gap-2 min-w-0 pl-1">
                            {task.priority === 'urgent'
                              ? <AlertTriangle className="h-3 w-3 text-danger flex-shrink-0" />
                              : <div className="h-1.5 w-1.5 rounded-full border border-line flex-shrink-0" />
                            }
                            <span className="text-sm font-medium text-ink truncate">{task.title}</span>
                          </div>
                          <span className="text-[11px] text-faint capitalize truncate">{task.checklist_type}</span>
                          <span className={cn('text-xs tabular-nums', due ? due.cls : 'text-faint')}>
                            {due ? due.label : '—'}
                          </span>
                          <StatusBadge status={task.status as TaskStatus} />
                        </div>
                      </button>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        )

      case 'all-tasks': {
        const recentTasks = [...tasks]
          .sort((a, b) => new Date(b.updated_at ?? 0).getTime() - new Date(a.updated_at ?? 0).getTime())
          .slice(0, 8)
        return (
          <div className="rounded-xl border border-line bg-surface overflow-hidden h-full">
            <div className="flex items-center justify-between px-4 h-11 border-b border-line">
              <h2 className="text-sm font-semibold text-ink">All Tasks</h2>
              <a href="/tasks" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                View all <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            {recentTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <CheckCircle2 className="h-7 w-7 text-faint mb-2" />
                <p className="text-sm font-medium text-faint">No tasks yet</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-[1fr_100px_72px_100px] items-center gap-3 px-4 py-2 bg-elevated border-b border-line">
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider pl-1">Task</span>
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Assignee</span>
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Due</span>
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Status</span>
                </div>
                <div className="min-h-[320px]">
                  {recentTasks.map(task => {
                    const due = fmtDue(task.due_date, task.status)
                    const name = getName(task.assignee_id)
                    return (
                      <button key={task.id} onClick={() => setSelectedTask(task)}
                        className="relative w-full border-b border-line last:border-b-0 hover:bg-elevated/40 transition-all duration-150 ease-out text-left group overflow-hidden">
                        {task.priority === 'urgent' && (
                          <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-danger z-10" />
                        )}
                        <div className="grid grid-cols-[1fr_100px_72px_100px] items-center gap-3 w-full px-4 py-2.5 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
                          <div className="flex items-center gap-2 min-w-0 pl-1">
                            {task.priority === 'urgent'
                              ? <AlertTriangle className="h-3 w-3 text-danger flex-shrink-0" />
                              : <div className="h-1.5 w-1.5 rounded-full border border-line flex-shrink-0" />
                            }
                            <span className="text-sm font-medium text-ink truncate">{task.title}</span>
                          </div>
                          <span className="text-[11px] text-faint truncate">{name}</span>
                          <span className={cn('text-xs tabular-nums', due ? due.cls : 'text-faint')}>
                            {due ? due.label : '—'}
                          </span>
                          <StatusBadge status={task.status as TaskStatus} />
                        </div>
                      </button>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        )
      }

      case 'team-overview': {
        const taskCountByMember = tasks.reduce<Record<string, number>>((acc, t) => {
          if (t.status === 3) acc[t.assignee_id] = (acc[t.assignee_id] ?? 0) + 1
          return acc
        }, {})
        return (
          <div className="rounded-xl border border-line bg-surface overflow-hidden h-full flex flex-col">
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <Users2 className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Team Overview</h2>
              </div>
              <a href="/team" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                View team <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 overflow-y-auto">
              {teamMembers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <Users2 className="h-7 w-7 text-faint mb-2" />
                  <p className="text-sm font-medium text-faint">No team members</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-[1fr_120px_80px] items-center gap-3 px-4 py-2 bg-elevated border-b border-line">
                    <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Member</span>
                    <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Role</span>
                    <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Active</span>
                  </div>
                  {teamMembers.map(member => {
                    const activeTasks = taskCountByMember[member.id] ?? 0
                    return (
                      <div key={member.id}
                        className="grid grid-cols-[1fr_120px_80px] items-center gap-3 px-4 py-2.5 border-b border-line last:border-b-0 hover:bg-elevated/40 transition-colors">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-elevated text-[9px] font-bold text-muted flex-shrink-0 ring-1 ring-white/[0.07]">
                            {getInitials(member.full_name)}
                          </div>
                          <span className="text-sm font-medium text-ink truncate">{member.full_name}</span>
                        </div>
                        <span className="text-[11px] text-faint truncate">{member.position ?? member.role}</span>
                        {activeTasks > 0 ? (
                          <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-300 tabular-nums w-fit">
                            {activeTasks} task{activeTasks !== 1 ? 's' : ''}
                          </span>
                        ) : (
                          <span className="text-[11px] text-faint">—</span>
                        )}
                      </div>
                    )
                  })}
                </>
              )}
            </div>
          </div>
        )
      }

      case 'finance-summary': {
        const financeLinks: { label: string; href: string; icon: React.ElementType; desc: string }[] = [
          { label: 'Overview',     href: '/finance',               icon: TrendingUp,     desc: 'Revenue & expenses'   },
          { label: 'Cash Flow',    href: '/finance/cashflow',      icon: Activity,       desc: 'Income vs. outflow'   },
          { label: 'Invoices',     href: '/finance/invoices',      icon: Receipt,        desc: 'Pending & paid'       },
          { label: 'Budget',       href: '/finance/budget',        icon: Target,         desc: 'Budget vs. actual'    },
          { label: 'Transactions', href: '/finance/transactions',  icon: ArrowLeftRight, desc: 'All transactions'     },
          { label: 'Reports',      href: '/finance/reports',       icon: FileText,       desc: 'Financial reports'    },
        ]
        return (
          <div className="rounded-xl border border-line bg-surface overflow-hidden h-full flex flex-col">
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Finance Summary</h2>
              </div>
              <a href="/finance" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                Finance <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <div className="grid grid-cols-2 gap-3">
                {financeLinks.map(link => {
                  const Icon = link.icon
                  return (
                    <a key={link.href} href={link.href}
                      className="flex items-center gap-3 p-3 rounded-xl border border-line/70 bg-elevated/20 hover:border-accent/40 hover:bg-elevated/80 transition-all duration-200 group shadow-[0_1px_4px_rgba(0,0,0,0.25)]">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-elevated/80 ring-1 ring-white/[0.06] flex-shrink-0 group-hover:bg-accent/10 transition-colors">
                        <Icon className="h-4 w-4 text-faint group-hover:text-accent transition-colors" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-ink leading-none">{link.label}</p>
                        <p className="text-[11px] text-faint mt-0.5">{link.desc}</p>
                      </div>
                    </a>
                  )
                })}
              </div>
            </div>
          </div>
        )
      }

      case 'task-completion-chart': {
        const last7 = Array.from({ length: 7 }, (_, i) => {
          const d = new Date(); d.setDate(d.getDate() - (6 - i)); d.setHours(0, 0, 0, 0)
          const dateStr = d.toISOString().split('T')[0]
          const label = i === 6 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' })
          const done = tasks.filter(t => t.status === 1 && t.updated_at && t.updated_at.startsWith(dateStr)).length
          return { label, done, dateStr }
        })
        const maxDone = Math.max(...last7.map(d => d.done), 1)
        const totalDone = tasks.filter(t => t.status === 1).length
        const totalActive = tasks.filter(t => t.status === 2).length
        const totalOpen = tasks.filter(t => t.status === 3).length
        return (
          <div className="rounded-xl border border-line bg-surface overflow-hidden h-full flex flex-col">
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <BarChart2 className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Task Completion</h2>
              </div>
              <a href="/tasks" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                Tasks <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 p-4 flex flex-col gap-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-elevated/70 border border-line/60 p-3 text-center">
                  <p className="text-3xl font-bold text-gradient-emerald tabular-nums">{totalDone}</p>
                  <p className="text-[10px] text-faint mt-0.5">Done</p>
                </div>
                <div className="rounded-xl bg-elevated/70 border border-line/60 p-3 text-center">
                  <p className="text-3xl font-bold text-gradient-amber tabular-nums">{totalActive}</p>
                  <p className="text-[10px] text-faint mt-0.5">Active</p>
                </div>
                <div className="rounded-xl bg-elevated/70 border border-line/60 p-3 text-center">
                  <p className="text-3xl font-bold text-gradient-blue tabular-nums">{totalOpen}</p>
                  <p className="text-[10px] text-faint mt-0.5">Open</p>
                </div>
              </div>
              <div className="flex-1 flex flex-col">
                <p className="text-[11px] text-faint mb-2">Completed per day — last 7 days</p>
                <div className="flex-1 flex items-end gap-1">
                  {last7.map((d, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1">
                      <div className="w-full flex items-end justify-center" style={{ height: 100 }}>
                        <div
                          className={cn('w-full rounded-t transition-all', i === 6 ? 'bg-gradient-to-t from-accent to-accent/50' : 'bg-gradient-to-t from-accent/45 to-accent/15')}
                          style={{ height: `${(d.done / maxDone) * 100}%`, minHeight: d.done > 0 ? 4 : 0 }}
                        />
                      </div>
                      {d.done > 0 && <span className="text-[10px] text-accent font-medium tabular-nums">{d.done}</span>}
                      <span className={cn('text-[9px] leading-none', i === 6 ? 'text-accent font-semibold' : 'text-faint')}>{d.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )
      }

      case 'sprint-board': {
        const myAllTasks = tasks.filter(t => t.assignee_id === currentUserId)
        const col1 = myAllTasks.filter(t => t.status === 3).slice(0, 8)
        const col2 = myAllTasks.filter(t => t.status === 2).slice(0, 8)
        const col3 = myAllTasks.filter(t => t.status === 1).slice(0, 8)
        const SPRINT_COLS = [
          { key: 'open',   label: 'Open',        tasks: col1, cls: 'text-muted',       dotCls: 'bg-muted/40' },
          { key: 'active', label: 'In Progress',  tasks: col2, cls: 'text-amber-400',   dotCls: 'bg-amber-400' },
          { key: 'done',   label: 'Done',         tasks: col3, cls: 'text-emerald-400', dotCls: 'bg-emerald-400' },
        ]
        return (
          <div className="rounded-xl border border-line bg-surface overflow-hidden h-full flex flex-col">
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <Columns className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Sprint Board</h2>
              </div>
              <a href="/tasks" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                All tasks <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 grid grid-cols-3 overflow-hidden">
              {SPRINT_COLS.map(col => (
                <div key={col.key} className="flex flex-col border-r border-line last:border-r-0 overflow-hidden">
                  <div className="flex items-center gap-2 px-3 py-2 border-b border-line bg-elevated/20 flex-shrink-0">
                    <div className={cn('h-1.5 w-1.5 rounded-full', col.dotCls)} />
                    <span className={cn('text-xs font-semibold', col.cls)}>{col.label}</span>
                    <span className="ml-auto text-[10px] text-faint tabular-nums">{col.tasks.length}</span>
                  </div>
                  <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                    {col.tasks.length === 0 ? (
                      <div className="flex items-center justify-center py-4">
                        <p className="text-[11px] text-faint">No tasks</p>
                      </div>
                    ) : col.tasks.map(t => (
                      <button key={t.id} onClick={() => setSelectedTask(t)}
                        className="w-full text-left rounded-xl bg-elevated/80 border border-line/50 hover:border-line hover:bg-elevated px-2.5 py-2.5 transition-all duration-150 shadow-[0_1px_3px_rgba(0,0,0,0.3)]">
                        <p className="text-xs font-medium text-ink leading-snug line-clamp-2">{t.title}</p>
                        {t.priority && (
                          <span className={cn('text-[10px] mt-1 inline-block font-medium',
                            t.priority === 'urgent' ? 'text-danger' : t.priority === 'high' ? 'text-amber-400' : 'text-faint')}>
                            {t.priority}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      }

      case 'recent-activity': {
        const activityFeed = [...tasks]
          .filter(t => t.updated_at)
          .sort((a, b) => new Date(b.updated_at!).getTime() - new Date(a.updated_at!).getTime())
          .slice(0, 10)
        return (
          <div className="rounded-xl border border-line bg-surface overflow-hidden h-full flex flex-col">
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <Activity className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Recent Activity</h2>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto">
              {activityFeed.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center px-4">
                  <Activity className="h-7 w-7 text-faint mb-2" />
                  <p className="text-sm font-medium text-faint">No recent activity</p>
                </div>
              ) : activityFeed.map(task => {
                const name = getName(task.assignee_id)
                return (
                  <button key={task.id} onClick={() => setSelectedTask(task)}
                    className="w-full border-b border-line last:border-b-0 hover:bg-elevated/40 transition-colors text-left">
                    <div className="flex items-center gap-3 px-4 py-3">
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-elevated text-[9px] font-bold text-muted flex-shrink-0 ring-1 ring-white/[0.07]">
                        {getInitials(name)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-ink truncate">{task.title}</p>
                        <p className="text-[11px] text-faint truncate">{name}</p>
                      </div>
                      {task.updated_at && (
                        <span className="text-[11px] text-faint flex-shrink-0">
                          {formatTimeAgo(new Date(task.updated_at))}
                        </span>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )
      }

      case 'revenue-chart': {
        const months12 = Array.from({ length: 12 }, (_, i) => {
          const d = new Date(new Date().getFullYear(), new Date().getMonth() - 11 + i, 1)
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
          const income  = transactions.filter(t => t.type === 'income'  && t.date.startsWith(key)).reduce((s, t) => s + t.amount, 0)
          const expense = transactions.filter(t => t.type === 'expense' && t.date.startsWith(key)).reduce((s, t) => s + t.amount, 0)
          return { label: d.toLocaleDateString('en-US', { month: 'short' }), income, expense, key }
        })
        const maxVal12 = Math.max(...months12.map(m => Math.max(m.income, m.expense)), 1)
        const curMonthKey = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
        return (
          <div className="rounded-xl border border-line bg-surface overflow-hidden h-full flex flex-col">
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <LineChart className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Revenue Chart</h2>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-emerald-400/70" /><span className="text-[11px] text-faint">Income</span>
                  <div className="h-1.5 w-1.5 rounded-full bg-red-400/50 ml-1" /><span className="text-[11px] text-faint">Expenses</span>
                </div>
                <a href="/finance" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                  Finance <ArrowUpRight className="h-3 w-3" />
                </a>
              </div>
            </div>
            {transactions.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3">
                <LineChart className="h-8 w-8 text-faint" />
                <p className="text-sm text-faint">No transaction data yet</p>
                <a href="/finance/transactions" className="text-xs text-accent hover:text-accent-hover">Add a transaction →</a>
              </div>
            ) : (
              <div className="flex-1 p-4 flex flex-col justify-end">
                <div className="flex items-end gap-1 flex-1">
                  {months12.map(m => {
                    const isCur = m.key === curMonthKey
                    return (
                      <div key={m.key} className="flex-1 flex flex-col items-center gap-0.5">
                        <div className="w-full flex gap-0.5 items-end" style={{ height: 160 }}>
                          <div className={cn('flex-1 rounded-t transition-all', isCur ? 'bg-gradient-to-t from-emerald-400/80 to-emerald-400/30' : 'bg-gradient-to-t from-emerald-400/35 to-emerald-400/10')}
                            style={{ height: `${(m.income / maxVal12) * 100}%`, minHeight: m.income > 0 ? 2 : 0 }} />
                          <div className={cn('flex-1 rounded-t transition-all', isCur ? 'bg-gradient-to-t from-red-400/65 to-red-400/25' : 'bg-gradient-to-t from-red-400/30 to-red-400/08')}
                            style={{ height: `${(m.expense / maxVal12) * 100}%`, minHeight: m.expense > 0 ? 2 : 0 }} />
                        </div>
                        <span className={cn('text-[9px] leading-none', isCur ? 'text-accent font-semibold' : 'text-faint')}>{m.label}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )
      }

      case 'announcements':
        return (
          <div className="rounded-xl border border-line bg-surface overflow-hidden h-full flex flex-col">
            <div className="flex items-center gap-2 px-4 h-11 border-b border-line flex-shrink-0">
              <Megaphone className="h-3.5 w-3.5 text-faint" />
              <h2 className="text-sm font-semibold text-ink">Announcements</h2>
              {announcements.length > 0 && (
                <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded bg-elevated text-faint tabular-nums">{announcements.length}</span>
              )}
            </div>
            <div className="flex-1 overflow-y-auto">
              {announcements.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-3">
                  <Megaphone className="h-8 w-8 text-faint" />
                  <p className="text-sm text-faint">No announcements yet</p>
                </div>
              ) : announcements.map(a => (
                <div key={a.id} className={cn('border-b border-line last:border-0 p-4', a.pinned && 'bg-accent/5')}>
                  <div className="flex items-start gap-2">
                    {a.pinned && <Bookmark className="h-3.5 w-3.5 text-accent/70 mt-0.5 flex-shrink-0" />}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-ink">{a.title}</p>
                      <p className="text-xs text-muted mt-1 leading-relaxed whitespace-pre-wrap">{a.content}</p>
                      <p className="text-[11px] text-faint mt-2">{formatTimeAgo(new Date(a.created_at))}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )

      case 'hours-overview': {
        return (
          <div className="rounded-xl border border-line bg-surface overflow-hidden h-full flex flex-col">
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Hours Overview</h2>
              </div>
              <a href="/salary" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                All Hours <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 overflow-y-auto">
              {teamMembers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <Clock className="h-7 w-7 text-faint mb-2" />
                  <p className="text-sm font-medium text-faint">No team members yet</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-[1fr_80px_100px] items-center gap-3 px-4 py-2 bg-elevated border-b border-line">
                    <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Member</span>
                    <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Role</span>
                    <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">This Week</span>
                  </div>
                  {teamMembers.map(member => (
                    <div key={member.id}
                      className="grid grid-cols-[1fr_80px_100px] items-center gap-3 px-4 py-2.5 border-b border-line last:border-b-0 hover:bg-elevated/40 transition-colors">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-elevated text-[9px] font-bold text-muted flex-shrink-0 ring-1 ring-white/[0.07]">
                          {getInitials(member.full_name)}
                        </div>
                        <span className="text-sm font-medium text-ink truncate">{member.full_name}</span>
                      </div>
                      <span className="text-[11px] text-faint truncate">{member.position ?? member.role}</span>
                      <span className={cn('text-[11px] flex-shrink-0 tabular-nums', teamHours.find(h => h.id === member.id)?.hours ? 'text-ink font-medium' : 'text-faint')}>
                        {(() => { const h = teamHours.find(x => x.id === member.id)?.hours ?? 0; return h > 0 ? `${h.toFixed(1)}h` : '—' })()}
                      </span>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        )
      }

      case 'salary-overview': {
        const rateByUser = Object.fromEntries(workerRates.map(r => [r.user_id, r]))
        return (
          <div className="rounded-xl border border-line bg-surface overflow-hidden h-full flex flex-col">
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <DollarSign className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Salary Overview</h2>
              </div>
              <a href="/salary" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                Salary <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            <div className="flex-1 overflow-y-auto">
              {teamMembers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <DollarSign className="h-7 w-7 text-faint mb-2" />
                  <p className="text-sm font-medium text-faint">No team members yet</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-[1fr_100px_110px] items-center gap-3 px-4 py-2 bg-elevated border-b border-line">
                    <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Member</span>
                    <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Type</span>
                    <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Monthly</span>
                  </div>
                  {teamMembers.map(member => {
                    const rate = rateByUser[member.id]
                    const monthly = rate ? (rate.pay_type === 'salary' ? rate.monthly_salary : rate.hourly_rate * 160) : null
                    return (
                      <div key={member.id}
                        className="grid grid-cols-[1fr_100px_110px] items-center gap-3 px-4 py-2.5 border-b border-line last:border-b-0 hover:bg-elevated/40 transition-colors">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-elevated text-[9px] font-bold text-muted flex-shrink-0 ring-1 ring-white/[0.07]">
                            {getInitials(member.full_name)}
                          </div>
                          <span className="text-sm font-medium text-ink truncate">{member.full_name}</span>
                        </div>
                        <span className="text-[11px] text-faint truncate capitalize">{rate?.pay_type ?? '—'}</span>
                        <span className="text-[11px] tabular-nums">{monthly != null ? fmtCurrency(monthly) : <span className="text-faint">—</span>}</span>
                      </div>
                    )
                  })}
                </>
              )}
            </div>
          </div>
        )
      }

      case 'reports-hub': {
        const reportLinks: { label: string; href: string; icon: React.ElementType; desc: string }[] = [
          { label: 'Task Reports',   href: '/tasks',           icon: ListTodo,    desc: 'Completion & status'   },
          { label: 'Hours Report',   href: '/salary',          icon: Clock,       desc: 'Time logged by team'   },
          { label: 'Team Report',    href: '/reports',         icon: Users2,      desc: 'Headcount & roles'     },
          { label: 'Finance Report', href: '/finance/reports', icon: BarChart3,   desc: 'P&L and cash flow'     },
          { label: 'Salary Report',  href: '/salary',          icon: DollarSign,  desc: 'Payroll breakdown'     },
          { label: 'Preview',        href: '/preview',         icon: FileText,    desc: 'Generate PDF report'   },
        ]
        return (
          <div className="rounded-xl border border-line bg-surface overflow-hidden h-full flex flex-col">
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Reports Hub</h2>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <div className="grid grid-cols-2 gap-3">
                {reportLinks.map(link => {
                  const Icon = link.icon
                  return (
                    <a key={link.href + link.label} href={link.href}
                      className="flex items-center gap-3 p-3 rounded-xl border border-line/70 bg-elevated/20 hover:border-accent/40 hover:bg-elevated/80 transition-all duration-200 group shadow-[0_1px_4px_rgba(0,0,0,0.25)]">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-elevated/80 ring-1 ring-white/[0.06] flex-shrink-0 group-hover:bg-accent/10 transition-colors">
                        <Icon className="h-4 w-4 text-faint group-hover:text-accent transition-colors" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-ink leading-none">{link.label}</p>
                        <p className="text-[11px] text-faint mt-0.5">{link.desc}</p>
                      </div>
                    </a>
                  )
                })}
              </div>
            </div>
          </div>
        )
      }

      case 'cash-flow-detail': {
        const months6 = Array.from({ length: 6 }, (_, i) => {
          const d = new Date(new Date().getFullYear(), new Date().getMonth() - 5 + i, 1)
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
          const inc = transactions.filter(t => t.type === 'income'  && t.date.startsWith(key)).reduce((s, t) => s + t.amount, 0)
          const exp = transactions.filter(t => t.type === 'expense' && t.date.startsWith(key)).reduce((s, t) => s + t.amount, 0)
          return { label: d.toLocaleDateString('en-US', { month: 'short' }), inc, exp, net: inc - exp }
        })
        const maxVal6 = Math.max(...months6.flatMap(m => [m.inc, m.exp]), 1)
        return (
          <div className="rounded-xl border border-line bg-surface overflow-hidden h-full flex flex-col">
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <Activity className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Cash Flow</h2>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-emerald-400/70" /><span className="text-[11px] text-faint">Income</span>
                  <div className="h-1.5 w-1.5 rounded-full bg-red-400/50 ml-1" /><span className="text-[11px] text-faint">Expenses</span>
                </div>
                <a href="/finance/cashflow" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                  Full View <ArrowUpRight className="h-3 w-3" />
                </a>
              </div>
            </div>
            {transactions.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3">
                <Activity className="h-8 w-8 text-faint" />
                <p className="text-sm text-faint">No transaction data yet</p>
              </div>
            ) : (
              <div className="flex-1 p-4 flex flex-col justify-end">
                <div className="flex items-end gap-3 flex-1">
                  {months6.map(m => (
                    <div key={m.label} className="flex-1 flex flex-col items-center gap-1">
                      <div className="w-full flex gap-1 items-end" style={{ height: 160 }}>
                        <div className="flex-1 rounded-t bg-gradient-to-t from-emerald-400/60 to-emerald-400/20" style={{ height: `${(m.inc / maxVal6) * 100}%`, minHeight: m.inc > 0 ? 2 : 0 }} />
                        <div className="flex-1 rounded-t bg-gradient-to-t from-red-400/55 to-red-400/18"       style={{ height: `${(m.exp / maxVal6) * 100}%`, minHeight: m.exp > 0 ? 2 : 0 }} />
                      </div>
                      <div className="text-center">
                        <div className={cn('text-[10px] font-semibold tabular-nums', m.net >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                          {m.net >= 0 ? '+' : ''}{fmtCurrency(m.net)}
                        </div>
                        <div className="text-[10px] text-faint">{m.label}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )
      }

      case 'invoices-list':
        return (
          <div className="rounded-xl border border-line bg-surface overflow-hidden h-full flex flex-col">
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <Receipt className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Invoices</h2>
              </div>
              <a href="/finance/invoices" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                View All <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            {invoices.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3">
                <Receipt className="h-8 w-8 text-faint" />
                <p className="text-sm text-faint">No invoices yet</p>
                <a href="/finance/invoices" className="text-xs text-accent hover:text-accent-hover">Create an invoice →</a>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-[1fr_100px_100px_80px] items-center gap-3 px-4 py-2 bg-elevated border-b border-line flex-shrink-0">
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Client</span>
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Amount</span>
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Due Date</span>
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Status</span>
                </div>
                <div className="flex-1 overflow-y-auto">
                  {invoices.map(inv => {
                    const st = INVOICE_STATUS[inv.status] ?? INVOICE_STATUS.draft
                    return (
                      <div key={inv.id} className="grid grid-cols-[1fr_100px_100px_80px] items-center gap-3 px-4 py-2.5 border-b border-line last:border-0 hover:bg-elevated/40 transition-colors">
                        <span className="text-sm font-medium text-ink truncate">{inv.client_name}</span>
                        <span className="text-[11px] text-ink tabular-nums">{fmtCurrency(inv.amount)}</span>
                        <span className="text-[11px] text-faint">{inv.due_date ? fmtDate(inv.due_date) : '—'}</span>
                        <span className={cn('text-[10px] font-semibold px-1.5 py-0.5 rounded w-fit', st.cls)}>{st.label}</span>
                      </div>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        )

      case 'budget-overview':
        return (
          <div className="rounded-xl border border-line bg-surface overflow-hidden h-full flex flex-col">
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <Target className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Budget Overview</h2>
              </div>
              <div className="flex items-center gap-3">
                {totalBudgeted > 0 && (
                  <span className="text-[11px] text-faint tabular-nums">
                    {fmtCurrency(totalSpent)} / {fmtCurrency(totalBudgeted)}
                  </span>
                )}
                <a href="/finance/budget" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                  Budget <ArrowUpRight className="h-3 w-3" />
                </a>
              </div>
            </div>
            {budgets.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3">
                <Target className="h-8 w-8 text-faint" />
                <p className="text-sm text-faint">No budgets set up yet</p>
                <a href="/finance/budget" className="text-xs text-accent hover:text-accent-hover">Set up a budget →</a>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {budgets.map(b => {
                  const pct = b.budgeted_amount > 0 ? Math.min(100, Math.round((b.spent_amount / b.budgeted_amount) * 100)) : 0
                  const barCls = pct >= 90 ? 'bg-red-400/60' : pct >= 70 ? 'bg-amber-400/50' : 'bg-accent/40'
                  return (
                    <div key={b.id} className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-ink">{b.category}</span>
                        <span className="text-[11px] text-faint tabular-nums">{fmtCurrency(b.spent_amount)} / {fmtCurrency(b.budgeted_amount)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-elevated overflow-hidden">
                        <div className={cn('h-full rounded-full transition-all', barCls)} style={{ width: `${pct}%` }} />
                      </div>
                      <div className="flex justify-between text-[11px]">
                        <span className={cn('font-medium', pct >= 90 ? 'text-red-400' : 'text-faint')}>{pct}% used</span>
                        <span className="text-faint">{fmtCurrency(Math.max(0, b.budgeted_amount - b.spent_amount))} left</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )

      case 'transactions-list':
        return (
          <div className="rounded-xl border border-line bg-surface overflow-hidden h-full flex flex-col">
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <ArrowLeftRight className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Transactions</h2>
              </div>
              <a href="/finance/transactions" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                View All <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            {transactions.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3">
                <ArrowLeftRight className="h-8 w-8 text-faint" />
                <p className="text-sm text-faint">No transactions yet</p>
                <a href="/finance/transactions" className="text-xs text-accent hover:text-accent-hover">Add a transaction →</a>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-[auto_1fr_120px_90px] items-center gap-3 px-4 py-2 bg-elevated border-b border-line flex-shrink-0">
                  <span className="w-6" />
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Description</span>
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider">Date</span>
                  <span className="text-[11px] font-semibold text-faint uppercase tracking-wider text-right">Amount</span>
                </div>
                <div className="flex-1 overflow-y-auto">
                  {transactions.map(t => (
                    <div key={t.id} className="grid grid-cols-[auto_1fr_120px_90px] items-center gap-3 px-4 py-2.5 border-b border-line last:border-0 hover:bg-elevated/40 transition-colors">
                      <div className={cn('flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold',
                        t.type === 'income' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400')}>
                        {t.type === 'income' ? '+' : '−'}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink truncate">{t.description ?? t.category}</p>
                        <p className="text-[11px] text-faint">{t.category}</p>
                      </div>
                      <span className="text-[11px] text-faint">{fmtDate(t.date)}</span>
                      <span className={cn('text-sm font-semibold tabular-nums text-right', t.type === 'income' ? 'text-emerald-400' : 'text-red-400')}>
                        {t.type === 'income' ? '+' : '−'}{fmtCurrency(t.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )

      case 'calendar-view':
        return <CalendarWidget events={calendarEvents} tasks={tasks} repeatableTasks={repeatableTasks} onTaskClick={t => setSelectedTask(t)} mounted={mounted} />

      case 'notes-list':
        return (
          <div className="rounded-xl border border-line bg-surface overflow-hidden h-full flex flex-col">
            <div className="flex items-center justify-between px-4 h-11 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-faint" />
                <h2 className="text-sm font-semibold text-ink">Notes</h2>
              </div>
              <a href="/notes" className="flex items-center gap-1 text-xs text-accent font-medium hover:text-accent-hover transition-colors">
                All Notes <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
            {notes.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3">
                <FileText className="h-8 w-8 text-faint" />
                <p className="text-sm text-faint">No notes yet</p>
                <a href="/notes" className="text-xs text-accent hover:text-accent-hover">Create your first note →</a>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto">
                {notes.map(n => (
                  <a key={n.id} href="/notes"
                    className="flex items-start gap-3 px-4 py-3 border-b border-line last:border-0 hover:bg-elevated/40 transition-colors">
                    {n.pinned && <Bookmark className="h-3.5 w-3.5 text-accent/70 mt-0.5 flex-shrink-0" />}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{n.title}</p>
                      <p className="text-[11px] text-muted line-clamp-2 mt-0.5 leading-relaxed">{n.content}</p>
                      <p className="text-[10px] text-faint mt-1">{formatTimeAgo(new Date(n.updated_at))}</p>
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>
        )

      default:
        return (
          <div className="rounded-lg border border-line bg-surface flex items-center justify-center min-h-[200px]">
            <p className="text-xs text-faint">Widget not available</p>
          </div>
        )
    }
  }

  // ── Stat tile config ─────────────────────────────────────────────────────────
  type StatConfig = {
    label: string; value: number | null
    icon: React.ElementType; iconCls: string; bgCls: string
    onClick: () => void
  }

  const getStatConfig = (widgetId: string): StatConfig => {
    switch (widgetId) {
      case 'stat-open-tasks':
        return { label: 'Open tasks', value: inProgressList.length, icon: ListTodo, iconCls: 'text-accent', bgCls: 'bg-accent/10',
          onClick: () => { setListFilter(null); setListModal({ title: 'Open tasks', tasks: inProgressList }) } }
      case 'stat-done-week':
        return { label: 'Done this week', value: doneThisWeekList.length, icon: CheckCircle2, iconCls: 'text-emerald-400', bgCls: 'bg-emerald-500/10',
          onClick: () => setListModal({ title: 'Done this week', tasks: doneThisWeekList }) }
      case 'stat-assigned':
        return { label: 'Assigned by you', value: allAssigned.length, icon: ListTodo, iconCls: 'text-faint', bgCls: 'bg-elevated',
          onClick: () => { setListFilter(null); setListModal({ title: 'Tasks you assigned', tasks: allAssigned }) } }
      case 'stat-overdue':
        return { label: 'Overdue', value: overdueList.length, icon: AlertTriangle, iconCls: 'text-danger', bgCls: 'bg-danger/10',
          onClick: () => setListModal({ title: 'Overdue tasks', tasks: overdueList }) }
      case 'stat-projects':
        return { label: 'Projects', value: projects.length, icon: Folder, iconCls: 'text-faint', bgCls: 'bg-elevated',
          onClick: () => router.push('/projects') }
      case 'stat-team':
        return { label: 'Team members', value: teamMembers.length, icon: Users2, iconCls: 'text-faint', bgCls: 'bg-elevated',
          onClick: () => router.push('/team') }
      case 'stat-hours':
        return { label: 'Hours this week', value: Math.round(myHoursWeek * 10) / 10, icon: Clock, iconCls: 'text-faint', bgCls: 'bg-elevated',
          onClick: () => router.push('/salary/me') }
      case 'stat-invoices':
        return { label: 'Pending invoices', value: pendingInvoicesList.length, icon: Receipt, iconCls: 'text-amber-400', bgCls: 'bg-amber-500/10',
          onClick: () => router.push('/finance/invoices') }
      case 'stat-notes':
        return { label: 'Notes', value: notes.length, icon: BookOpen, iconCls: 'text-faint', bgCls: 'bg-elevated',
          onClick: () => router.push('/notes') }
      case 'stat-mentions':
        return { label: 'New mentions', value: null, icon: AtSign, iconCls: 'text-faint', bgCls: 'bg-elevated',
          onClick: () => {} }
      case 'stat-hours-today':
        return { label: 'Hours today', value: Math.round(myHoursToday * 10) / 10, icon: Timer, iconCls: 'text-faint', bgCls: 'bg-elevated',
          onClick: () => router.push('/salary/me') }
      case 'stat-revenue':
        return { label: 'Revenue (month)', value: Math.round(monthlyIncome), icon: DollarSign, iconCls: 'text-emerald-400', bgCls: 'bg-emerald-500/10',
          onClick: () => router.push('/finance') }
      case 'stat-budget': {
        const budgetLeft = totalBudgeted - totalSpent
        return { label: 'Budget left', value: Math.max(0, Math.round(budgetLeft)), icon: Wallet, iconCls: budgetLeft < 0 ? 'text-red-400' : 'text-faint', bgCls: budgetLeft < 0 ? 'bg-red-500/10' : 'bg-elevated',
          onClick: () => router.push('/finance/budget') }
      }
      case 'stat-events':
        return { label: 'Events this week', value: thisWeekEventCount, icon: CalendarCheck, iconCls: 'text-faint', bgCls: 'bg-elevated',
          onClick: () => router.push('/calendar') }
      case 'stat-files':
        return { label: 'Files uploaded', value: null, icon: Files, iconCls: 'text-faint', bgCls: 'bg-elevated',
          onClick: () => {} }
      case 'stat-pending-approvals':
        return { label: 'Need approval', value: approvals.length, icon: BellRing, iconCls: 'text-amber-400', bgCls: 'bg-amber-500/10',
          onClick: () => {} }
      case 'stat-salary-total':
        return { label: 'Labor cost (week)', value: Math.round(totalMonthlyPayroll), icon: DollarSign, iconCls: 'text-emerald-400', bgCls: 'bg-emerald-500/10',
          onClick: () => router.push('/salary') }
      case 'stat-departments': {
        const deptCount = new Set(teamMembers.map(m => m.department).filter(Boolean)).size
        return { label: 'Departments', value: deptCount || null, icon: Building2, iconCls: 'text-faint', bgCls: 'bg-elevated',
          onClick: () => router.push('/team') }
      }
      case 'stat-invoices-paid':
        return { label: 'Paid this month', value: paidThisMonthCount, icon: CheckCircle2, iconCls: 'text-emerald-400', bgCls: 'bg-emerald-500/10',
          onClick: () => router.push('/finance/invoices') }
      case 'stat-expenses':
        return { label: 'Expenses (month)', value: Math.round(monthlyExpenses), icon: TrendingUp, iconCls: 'text-red-400', bgCls: 'bg-red-500/10',
          onClick: () => router.push('/finance') }
      case 'stat-budget-used': {
        const budgetPct = totalBudgeted > 0 ? Math.min(100, Math.round((totalSpent / totalBudgeted) * 100)) : null
        return { label: 'Budget used %', value: budgetPct, icon: PieChart, iconCls: 'text-faint', bgCls: 'bg-elevated',
          onClick: () => router.push('/finance/budget') }
      }
      case 'stat-transactions':
        return { label: 'Transactions', value: monthlyTxnCount, icon: ArrowLeftRight, iconCls: 'text-faint', bgCls: 'bg-elevated',
          onClick: () => router.push('/finance/transactions') }
      case 'stat-pinned-notes':
        return { label: 'Pinned notes', value: pinnedNotesList.length, icon: Bookmark, iconCls: 'text-faint', bgCls: 'bg-elevated',
          onClick: () => router.push('/notes') }
      case 'stat-today-events':
        return { label: 'Events today', value: todayEventsList.length, icon: CalendarDays, iconCls: 'text-faint', bgCls: 'bg-elevated',
          onClick: () => router.push('/calendar') }
      default:
        return { label: widgetId, value: null, icon: ListTodo, iconCls: 'text-faint', bgCls: 'bg-elevated', onClick: () => {} }
    }
  }

  return (
    <div className="px-4 py-5 lg:px-6 space-y-4 max-w-5xl mx-auto">

      {/* ── Row 1: slot-a (large left) + slot-b (small right, fixed height) ── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {renderLarge(slots['slot-a'])}
        </div>
        {/* The container here provides border/bg/height; renderSmall returns raw content */}
        <div className="rounded-lg border border-line bg-surface overflow-hidden flex flex-col" style={{ height: 260 }}>
          {renderSmall(slots['slot-b'], false)}
        </div>
      </div>

      {/* ── Row 2: 3 configurable stat tiles ── */}
      <div className="grid grid-cols-3 gap-3">
        {(['stat-1', 'stat-2', 'stat-3'] as const).map(slotId => {
          const cfg = getStatConfig(slots[slotId])
          return (
            <button key={slotId} onClick={cfg.onClick}
              className="text-left rounded-lg border border-line bg-surface hover:bg-elevated/60 hover:border-accent/30 transition-all duration-200 ease-out cursor-pointer group overflow-hidden">
              <div className="p-4 group-hover:scale-[1.02] transition-transform duration-200 ease-out">
                <div className={cn('flex h-7 w-7 items-center justify-center rounded-md mb-3', cfg.bgCls)}>
                  <cfg.icon className={cn('h-3.5 w-3.5', cfg.iconCls)} />
                </div>
                <p className="text-2xl font-bold text-ink tabular-nums leading-none">
                  {cfg.value === null ? <span className="text-faint">—</span> : cfg.value}
                </p>
                <p className="text-[11px] text-faint mt-1">{cfg.label}</p>
              </div>
            </button>
          )
        })}
      </div>

      {/* ── Row 3: slot-d (large left) + slot-e/slot-f (stacked right) ── */}
      <div className="flex flex-col gap-4 lg:flex-row lg:h-[448px]">
        <div className="min-w-0 lg:flex-[2]">
          {renderLarge(slots['slot-d'])}
        </div>
        {/* slot-e and slot-f: right column stretches to My Tasks height in flex-row */}
        <div className="min-w-0 lg:flex-[1] flex flex-col gap-4">
          {renderSmall(slots['slot-e'])}
          {renderSmall(slots['slot-f'], true, 'flex-1 min-h-0')}
        </div>
      </div>

      {/* ── List modal ── */}
      {mounted && listModal && createPortal(
        <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setListModal(null)} />
          <div className="relative w-full sm:max-w-lg bg-surface border border-line sm:rounded-xl rounded-t-xl shadow-2xl flex flex-col h-[80vh] sm:h-[600px] overflow-hidden">
            <div className="flex items-center justify-between px-4 h-12 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-ink">{listModal.title}</h2>
                <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-elevated text-faint tabular-nums">{listModal.tasks.length}</span>
              </div>
              <button onClick={() => setListModal(null)} className="flex h-7 w-7 items-center justify-center rounded-md text-faint hover:text-ink hover:bg-elevated transition-colors">
                <X className="h-4 w-4" />
              </button>
            </div>

            {listModal.title === 'Tasks you assigned' && (() => {
              const sc = { 3: allAssigned.filter(t => t.status === 3).length, 2: allAssigned.filter(t => t.status === 2).length, 1: allAssigned.filter(t => t.status === 1).length }
              return (
                <div className="flex border-b border-line flex-shrink-0">
                  {[{ label: 'In Progress', value: 3 }, { label: 'Awaiting', value: 2 }, { label: 'Completed', value: 1 }].map(tab => {
                    const active = listFilter === tab.value
                    return (
                      <button key={tab.value} onClick={() => setListFilter(active ? null : tab.value)}
                        className={cn('flex items-center gap-1.5 flex-1 justify-center px-3 py-2.5 text-xs font-medium border-b-2 -mb-px transition-all',
                          active ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink hover:border-line')}>
                        {tab.label}
                        <span className={cn('text-[10px] font-semibold px-1.5 py-0.5 rounded tabular-nums', active ? 'bg-accent/15 text-accent' : 'bg-elevated text-faint')}>
                          {sc[tab.value as keyof typeof sc]}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )
            })()}

            <div className="flex-1 overflow-y-auto">
              {(() => {
                const visible = listFilter !== null ? listModal.tasks.filter(t => t.status === listFilter) : listModal.tasks
                if (visible.length === 0) return (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <CheckCircle2 className="h-8 w-8 text-faint mb-2" />
                    <p className="text-sm text-muted">Nothing here</p>
                  </div>
                )
                return visible.map(task => {
                  const name = getName(task.assignee_id)
                  const due = fmtDue(task.due_date, task.status)
                  return (
                    <button key={task.id} onClick={() => { setSelectedTask(task); setListModal(null) }}
                      className="relative w-full border-b border-line last:border-b-0 hover:bg-elevated/40 transition-all duration-150 ease-out text-left group overflow-hidden">
                      {task.priority === 'urgent' && <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-danger z-10" />}
                      <div className="flex items-center gap-3 px-4 py-3 group-hover:scale-[1.02] transition-transform duration-150 ease-out">
                        <div className={cn('flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold flex-shrink-0',
                          task.priority === 'urgent' ? 'bg-danger/10 text-danger' : 'bg-elevated text-muted')}>
                          {getInitials(name)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-ink truncate">{task.title}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[11px] text-faint">{name}</span>
                            {due && <span className={cn('text-[11px] tabular-nums', due.cls)}>{due.label}</span>}
                          </div>
                        </div>
                        <StatusBadge status={task.status as TaskStatus} />
                      </div>
                    </button>
                  )
                })
              })()}
            </div>
          </div>
        </div>,
        document.body
      )}

      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          assigneeName={getName(selectedTask.assignee_id)}
          managerName={getName(selectedTask.manager_id)}
          currentUserId={currentUserId}
          onClose={() => setSelectedTask(null)}
          onUpdate={() => { setSelectedTask(null); router.refresh() }}
          onTaskItemsSaved={(taskId, taskItems) => {
            setTasks(prev => prev.map(t => t.id === taskId ? { ...t, task_items: taskItems } : t))
            setSelectedTask(prev => prev ? { ...prev, task_items: taskItems } : null)
          }}
        />
      )}
    </div>
  )
}
