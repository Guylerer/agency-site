'use client'

import { useState, useRef, useEffect, useTransition, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { TopBar } from '@/components/layout/top-bar'
import { OriginButton } from '@/components/ui/origin-button'
import { cn, getInitials } from '@/lib/utils'
import {
  Clock, DollarSign, Users, AlertCircle, CheckCircle2, XCircle,
  ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Plus, Trash2, X,
  TrendingUp, Timer, Edit2, Check, Wallet, CalendarDays, Coffee,
  SlidersHorizontal, ArrowUpDown,
} from 'lucide-react'
import {
  type SalaryPageData, type WorkerSummary, type TimeEntry, type WorkerRate,
  logTimeEntry, approveTimeEntry, rejectTimeEntry, approveAllPendingForWorker,
  deleteTimeEntry, upsertWorkerRate,
} from '@/app/actions/salary'

// ─── Formatters ────────────────────────────────────────
const fmt$ = (n: number) =>
  n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const fmtHours = (h: number) =>
  h === 0 ? '0h' : Number.isInteger(h) ? `${h}h` : `${h}h`
const fmtDate = (d: string) => {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(y, m - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// ─── Tiny inline SVG sparkline ─────────────────────────
function Sparkline({ data, color = 'var(--color-accent)' }: { data: number[]; color?: string }) {
  if (data.length < 2) return null
  const max = Math.max(...data, 0.1)
  const W = 80, H = 28
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * W},${H - (v / max) * H}`)
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="opacity-60">
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// ─── Full-width area chart ─────────────────────────────
function LaborChart({ data }: { data: SalaryPageData['weeklyTotals'] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)

  const values = data.map(d => d.totalCost)
  const max = Math.max(...values, 1)
  const W = 560, H = 100, PAD_B = 24
  const plotH = H - PAD_B
  const step  = W / Math.max(data.length - 1, 1)

  const pts = data.map((d, i) => ({
    x: i * step,
    y: plotH - (d.totalCost / max) * plotH * 0.9,
  }))

  const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const areaD = `${pathD} L${pts[pts.length-1].x},${plotH} L${pts[0].x},${plotH} Z`

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = wrapperRef.current?.getBoundingClientRect()
    if (!rect) return
    const x = e.clientX - rect.left
    const idx = Math.round((x / rect.width) * (data.length - 1))
    setHoveredIdx(Math.max(0, Math.min(data.length - 1, idx)))
  }

  const hp = hoveredIdx !== null ? pts[hoveredIdx] : null
  const hd = hoveredIdx !== null ? data[hoveredIdx] : null
  const tipPct = hoveredIdx !== null ? (hoveredIdx / Math.max(data.length - 1, 1)) * 100 : 0

  return (
    <div
      ref={wrapperRef}
      className="w-full relative"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHoveredIdx(null)}
    >
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-24 overflow-visible">
        <defs>
          <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.25" />
            <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <path d={areaD} fill="url(#chartGrad)" />
        <path d={pathD} fill="none" stroke="var(--color-accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        {/* Crosshair */}
        {hp && (
          <line x1={hp.x} y1="0" x2={hp.x} y2={plotH}
            stroke="var(--color-line)" strokeWidth="1" strokeDasharray="3 2" />
        )}
        {pts.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y}
            r={hoveredIdx === i ? 4 : 2.5}
            fill="var(--color-accent)"
            opacity={hoveredIdx === i ? 1 : i === pts.length - 1 ? 1 : 0.4}
            style={{ transition: 'r 100ms ease-out' }}
          />
        ))}
        <line x1="0" y1="8" x2={W} y2="8" stroke="var(--color-line)" strokeWidth="0.5" />
      </svg>

      {/* Tooltip */}
      {hd && hoveredIdx !== null && (
        <div
          className="absolute bottom-8 pointer-events-none z-10"
          style={{
            left: `${tipPct}%`,
            transform: tipPct > 70 ? 'translateX(-100%)' : tipPct < 25 ? 'translateX(0)' : 'translateX(-50%)',
          }}
        >
          <div className="bg-elevated border border-line rounded-xl px-3 py-2 shadow-lg min-w-[90px]">
            <p className="text-[11px] font-semibold text-ink mb-0.5">{hd.label}</p>
            <p className="text-sm font-bold text-accent tabular-nums">{fmt$(hd.totalCost)}</p>
            <p className="text-[10px] text-faint mt-0.5">{fmtHours(hd.totalHours)} logged</p>
          </div>
        </div>
      )}

      {/* X-axis labels */}
      <div className="flex justify-between mt-1">
        {data.map((d, i) => (
          <span key={i} className={cn(
            'text-[10px] transition-colors duration-100',
            hoveredIdx === i ? 'text-ink font-medium' : i === data.length - 1 ? 'text-accent font-medium' : 'text-faint'
          )}>
            {d.label}
          </span>
        ))}
      </div>
    </div>
  )
}

// ─── Chart range filter ────────────────────────────────
type ChartRange = '1W' | '1M' | '3M' | '1Y' | 'All'
const CHART_RANGES: { key: ChartRange; label: string }[] = [
  { key: '1W', label: '1W' },
  { key: '1M', label: '1M' },
  { key: '3M', label: '3M' },
  { key: '1Y', label: '1Y' },
  { key: 'All', label: 'All' },
]
const CHART_TITLES: Record<ChartRange, string> = {
  '1W': 'Last 7 Days',
  '1M': 'Last Month',
  '3M': 'Last 3 Months',
  '1Y': 'Last 12 Months',
  'All': 'All Time',
}
const CHART_PERIOD_LABELS: Record<ChartRange, string> = {
  '1W': 'this week',
  '1M': 'this month',
  '3M': 'last 3 months',
  '1Y': 'this year',
  'All': 'all time',
}

// ─── KPI Card ──────────────────────────────────────────
function KpiCard({ icon: Icon, label, value, sub, trend, sparkData, accent }: {
  icon: React.ElementType
  label: string
  value: string
  sub?: string
  trend?: string
  sparkData?: number[]
  accent?: string
}) {
  return (
    <div className="bg-surface border border-line rounded-2xl p-4 flex flex-col gap-2 min-w-0 hover:scale-[1.02] transition-transform duration-200 ease-out">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-elevated">
            <Icon className="h-3.5 w-3.5 text-muted" />
          </div>
          <span className="text-xs font-medium text-muted">{label}</span>
        </div>
        {sparkData && <Sparkline data={sparkData} color={accent ?? 'var(--color-accent)'} />}
      </div>
      <div>
        <p className="text-2xl font-bold text-ink tabular-nums">{value}</p>
        {sub && <p className="text-xs text-faint mt-0.5">{sub}</p>}
        {trend && <p className="text-xs text-muted mt-1">{trend}</p>}
      </div>
    </div>
  )
}

// ─── Status badge ──────────────────────────────────────
function StatusBadge({ status }: { status: TimeEntry['status'] }) {
  if (status === 'approved') return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-success/10 text-success">
      <CheckCircle2 className="h-3 w-3" /> Approved
    </span>
  )
  if (status === 'rejected') return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-danger/10 text-danger">
      <XCircle className="h-3 w-3" /> Rejected
    </span>
  )
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-warning/10 text-warning">
      <Timer className="h-3 w-3" /> Pending
    </span>
  )
}

// ─── Custom date picker ────────────────────────────────
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December']
const DAY_NAMES   = ['Su','Mo','Tu','We','Th','Fr','Sa']

function DatePickerInput({ value, onChange }: { value: string; onChange: (d: string) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const today = new Date()
  const parsed = value ? value.split('-').map(Number) : null
  const [viewYear,  setViewYear]  = useState(parsed?.[0] ?? today.getFullYear())
  const [viewMonth, setViewMonth] = useState(parsed ? parsed[1] - 1 : today.getMonth())

  useEffect(() => {
    if (!open) return
    const handle = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [open])

  const daysInMonth  = new Date(viewYear, viewMonth + 1, 0).getDate()
  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay()

  const prevMonth = () => viewMonth === 0 ? (setViewMonth(11), setViewYear(y => y - 1)) : setViewMonth(m => m - 1)
  const nextMonth = () => viewMonth === 11 ? (setViewMonth(0),  setViewYear(y => y + 1)) : setViewMonth(m => m + 1)

  const selectDay = (day: number) => {
    onChange(`${viewYear}-${String(viewMonth + 1).padStart(2,'0')}-${String(day).padStart(2,'0')}`)
    setOpen(false)
  }
  const goToday = () => {
    const t = new Date()
    onChange(`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`)
    setViewYear(t.getFullYear()); setViewMonth(t.getMonth()); setOpen(false)
  }

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(v => !v)}
        className="w-full flex items-center gap-2.5 bg-input border border-line rounded-xl px-3.5 py-2.5 text-sm text-ink hover:border-accent/40 focus:outline-none focus:border-accent/60 transition-colors text-left">
        <CalendarDays className="h-4 w-4 text-muted flex-shrink-0" />
        <span className={value ? 'text-ink' : 'text-faint'}>{value ? fmtDate(value) : 'Pick a date'}</span>
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-2 z-50 bg-elevated border border-line rounded-2xl shadow-2xl p-4 w-64">
          {/* Header */}
          <div className="flex items-center justify-between mb-3">
            <button onClick={prevMonth} className="p-1.5 rounded-lg hover:bg-surface text-muted hover:text-ink transition-colors">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-semibold text-ink">{MONTH_NAMES[viewMonth]} {viewYear}</span>
            <button onClick={nextMonth} className="p-1.5 rounded-lg hover:bg-surface text-muted hover:text-ink transition-colors">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Day name headers */}
          <div className="grid grid-cols-7 mb-1">
            {DAY_NAMES.map(d => (
              <div key={d} className="text-center text-[10px] font-semibold text-faint py-1">{d}</div>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-y-0.5">
            {Array.from({ length: firstWeekday }).map((_, i) => <div key={`e${i}`} />)}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1
              const selParts = value?.split('-').map(Number)
              const isSelected = selParts?.[0] === viewYear && selParts?.[1] === viewMonth + 1 && selParts?.[2] === day
              const isToday = today.getFullYear() === viewYear && today.getMonth() === viewMonth && today.getDate() === day
              return (
                <button key={day} onClick={() => selectDay(day)}
                  className={cn(
                    'h-8 w-8 mx-auto flex items-center justify-center rounded-full text-xs font-medium transition-all',
                    isSelected ? 'bg-accent text-white shadow-sm' :
                    isToday    ? 'bg-accent/15 text-accent font-bold' :
                                 'text-ink hover:bg-surface'
                  )}>
                  {day}
                </button>
              )
            })}
          </div>

          {/* Footer */}
          <div className="mt-3 pt-3 border-t border-line-soft flex justify-between">
            <button onClick={() => { onChange(''); setOpen(false) }} className="text-xs text-faint hover:text-muted transition-colors">Clear</button>
            <button onClick={goToday} className="text-xs text-accent hover:text-accent-hover font-medium transition-colors">Today</button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Log Hours Form ─────────────────────────────────────
function LogHoursForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const today = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const todayStr = `${today.getFullYear()}-${pad(today.getMonth()+1)}-${pad(today.getDate())}`

  const [date,       setDate]       = useState(todayStr)
  const [startTime,  setStartTime]  = useState('09:00')
  const [endTime,    setEndTime]    = useState('17:00')
  const [breakMins,  setBreakMins]  = useState('30')
  const [desc,       setDesc]       = useState('')
  const [error,      setError]      = useState<string | null>(null)
  const [pending, startTransition]  = useTransition()

  const calcNet = (): number | null => {
    if (!startTime || !endTime) return null
    const [sh, sm] = startTime.split(':').map(Number)
    const [eh, em] = endTime.split(':').map(Number)
    const worked = (eh * 60 + em) - (sh * 60 + sm) - (parseInt(breakMins) || 0)
    return worked > 0 ? +(worked / 60).toFixed(2) : null
  }
  const netHours = calcNet()

  const save = () => {
    if (!date)       { setError('Please select a date'); return }
    if (!netHours)   { setError('Check your times — net hours must be greater than 0'); return }
    setError(null)
    startTransition(async () => {
      const res = await logTimeEntry({ date, hours: netHours, description: desc })
      if (res.error) { setError(res.error); return }
      onSaved(); onClose()
    })
  }

  return (
    <div className="bg-elevated border border-line rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">Log Hours</h3>
        <button onClick={onClose} className="text-faint hover:text-ink transition-colors">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Date picker */}
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-muted">Date</label>
        <DatePickerInput value={date} onChange={setDate} />
      </div>

      {/* Start / End time */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted">Start Time</label>
          <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)}
            className="w-full bg-input border border-line rounded-xl px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-accent/60 transition-colors" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted">End Time</label>
          <input type="time" value={endTime} onChange={e => setEndTime(e.target.value)}
            className="w-full bg-input border border-line rounded-xl px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-accent/60 transition-colors" />
        </div>
      </div>

      {/* Break */}
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-muted flex items-center gap-1.5">
          <Coffee className="h-3.5 w-3.5" /> Break
        </label>
        <div className="flex items-center gap-2">
          {[0, 15, 30, 45, 60].map(m => (
            <button key={m} type="button"
              onClick={() => setBreakMins(String(m))}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-all hover:scale-[1.06]',
                breakMins === String(m) ? 'bg-accent text-white' : 'bg-input border border-line text-muted hover:text-ink hover:border-accent/40'
              )}>
              {m === 0 ? 'None' : `${m}m`}
            </button>
          ))}
          <input type="number" min="0" max="480" placeholder="custom"
            value={[0,15,30,45,60].includes(parseInt(breakMins)) ? '' : breakMins}
            onChange={e => setBreakMins(e.target.value)}
            className="w-20 bg-input border border-line rounded-lg px-2.5 py-1.5 text-xs text-ink placeholder:text-faint focus:outline-none focus:border-accent/60 transition-colors" />
          <span className="text-xs text-faint">min</span>
        </div>
      </div>

      {/* Net hours display */}
      <div className={cn(
        'flex items-center justify-between px-4 py-3 rounded-xl border transition-colors',
        netHours ? 'bg-success/8 border-success/20' : 'bg-input border-line'
      )}>
        <span className="text-xs font-medium text-muted">Net Working Hours</span>
        <span className={cn('text-lg font-bold tabular-nums', netHours ? 'text-success' : 'text-faint')}>
          {netHours ? `${netHours}h` : '—'}
        </span>
      </div>

      {/* Description */}
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-muted">Description <span className="text-faint">(optional)</span></label>
        <input type="text" placeholder="e.g. Site installation, delivery run…"
          value={desc} onChange={e => setDesc(e.target.value)}
          className="w-full bg-input border border-line rounded-xl px-3.5 py-2.5 text-sm text-ink placeholder:text-faint focus:outline-none focus:border-accent/60 transition-colors" />
      </div>

      {error && <p className="text-xs text-danger">{error}</p>}

      <div className="flex gap-2 pt-1">
        <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-medium text-muted hover:text-ink border border-line hover:bg-surface hover:scale-[1.02] transition-all duration-150">
          Cancel
        </button>
        <OriginButton onClick={save} disabled={pending || !netHours}
          className="flex-1 py-2.5 h-auto rounded-xl text-sm font-medium">
          {pending ? 'Saving…' : netHours ? `Log ${netHours}h` : 'Log Hours'}
        </OriginButton>
      </div>
    </div>
  )
}

// ─── Reject reason inline form ──────────────────────────
function RejectInline({ entryId, onDone }: { entryId: string; onDone: () => void }) {
  const [reason, setReason] = useState('')
  const [pending, startTransition] = useTransition()

  const submit = () => {
    startTransition(async () => {
      await rejectTimeEntry(entryId, reason)
      onDone()
    })
  }

  return (
    <div className="flex items-center gap-2 mt-2">
      <input
        autoFocus
        type="text"
        placeholder="Reason (optional)"
        value={reason}
        onChange={e => setReason(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') submit(); if (e.key === 'Escape') onDone() }}
        className="flex-1 bg-input border border-line rounded-lg px-3 py-1.5 text-xs text-ink placeholder:text-faint focus:outline-none focus:border-danger/50 transition-colors"
      />
      <button onClick={submit} disabled={pending}
        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-danger/10 hover:bg-danger/20 text-danger transition-colors">
        {pending ? '…' : 'Reject'}
      </button>
      <button onClick={onDone} className="p-1.5 text-faint hover:text-muted">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

const WORKER_COL   = 'grid grid-cols-[1fr_72px_112px_152px_160px] items-center'
const TIMESHEET_COL = 'grid grid-cols-[1fr_80px_64px_1fr_128px_88px] items-center'
const RATES_COL    = 'grid grid-cols-[1fr_100px_168px_112px_128px] items-center'

// ─── Worker row (manager view) ─────────────────────────
function WorkerRow({ worker, isManager, currentUserId }: {
  worker: WorkerSummary
  isManager: boolean
  currentUserId: string
}) {
  const [expanded, setExpanded] = useState(false)
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [approvingId, setApprovingId] = useState<string | null>(null)
  const [approvingAll, setApprovingAll] = useState(false)
  const router = useRouter()

  const approveEntry = async (id: string) => {
    setApprovingId(id)
    await approveTimeEntry(id)
    setApprovingId(null)
    router.refresh()
  }

  const approveAll = async () => {
    setApprovingAll(true)
    await approveAllPendingForWorker(worker.id)
    setApprovingAll(false)
    router.refresh()
  }

  const avatarColors = ['bg-accent/15 text-accent', 'bg-purple-500/15 text-purple-300',
    'bg-sky-500/15 text-sky-300', 'bg-emerald-500/15 text-emerald-300',
    'bg-rose-500/15 text-rose-300', 'bg-amber-500/15 text-amber-300']
  const colorIdx = worker.full_name.charCodeAt(0) % avatarColors.length

  return (
    <>
      {/* Worker summary row */}
      <div
        className={cn('border-t border-line-soft group overflow-hidden cursor-pointer hover:bg-elevated/40 transition-colors', expanded && 'bg-elevated/20')}
        onClick={() => setExpanded(v => !v)}
      >
        <div className={cn(WORKER_COL, 'py-3 pl-4 pr-4 group-hover:scale-[1.02] transition-transform duration-150 ease-out')}>
          <div className="flex items-center gap-2.5 pr-2 min-w-0">
            <div className={cn('h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0', avatarColors[colorIdx])}>
              {getInitials(worker.full_name)}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink truncate">{worker.full_name}</p>
              <p className="text-[11px] text-faint capitalize">{worker.role.replace('_', ' ')}</p>
            </div>
          </div>
          <div className="px-2 text-sm tabular-nums">
            <span className="text-ink font-medium">{fmtHours(worker.hoursThisWeek)}</span>
          </div>
          <div className="px-2 text-sm tabular-nums">
            {worker.rate
              ? <span className="text-ink">{fmt$(worker.costThisWeek)}</span>
              : <span className="text-faint text-xs">No rate set</span>
            }
          </div>
          <div className="px-2">
            {worker.pendingCount > 0
              ? <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-warning/10 text-warning">
                  <Timer className="h-3 w-3" /> {worker.pendingCount}
                </span>
              : worker.entries.length > 0
                ? <span className="text-[11px] text-success flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> All clear</span>
                : <span className="text-[11px] text-faint">No entries</span>
            }
          </div>
          <div className="flex items-center justify-end gap-1.5 pl-2" onClick={e => e.stopPropagation()}>
            {worker.pendingCount > 0 && (
              <button
                onClick={approveAll}
                disabled={approvingAll}
                className="px-2.5 py-1 rounded-lg text-xs font-medium bg-success/10 hover:bg-success/20 text-success transition-colors disabled:opacity-50"
              >
                {approvingAll ? '…' : 'Approve All'}
              </button>
            )}
            <button onClick={e => { e.stopPropagation(); setExpanded(v => !v) }}
              className="p-1.5 text-faint hover:text-muted transition-colors rounded-lg hover:bg-elevated">
              {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Expanded entry rows */}
      {expanded && worker.entries.length > 0 && worker.entries.map(entry => (
        <div key={entry.id} className="bg-elevated/10 border-t border-line-soft/50 group overflow-hidden">
          <div className={cn(WORKER_COL, 'py-2 pl-4 pr-4 group-hover:scale-[1.02] transition-transform duration-150 ease-out')}>
            <div className="pl-10 pr-2 min-w-0">
              <p className="text-xs text-muted">{fmtDate(entry.date)}</p>
              {entry.description && <p className="text-[11px] text-faint mt-0.5">{entry.description}</p>}
              {entry.rejection_reason && <p className="text-[11px] text-danger mt-0.5">↩ {entry.rejection_reason}</p>}
              {rejectingId === entry.id && (
                <RejectInline entryId={entry.id} onDone={() => { setRejectingId(null); router.refresh() }} />
              )}
            </div>
            <div className="px-2 text-xs tabular-nums text-muted">{fmtHours(entry.hours)}</div>
            <div className="px-2 text-xs tabular-nums text-muted">
              {worker.rate ? fmt$(worker.rate.pay_type === 'salary'
                ? +((worker.rate.monthly_salary / 30) * (entry.hours / 8)).toFixed(2)
                : +(entry.hours * worker.rate.hourly_rate).toFixed(2)) : '—'}
            </div>
            <div className="px-2"><StatusBadge status={entry.status} /></div>
            <div className="pl-2">
              {entry.status === 'submitted' && isManager && (
                <div className="flex items-center justify-end gap-1">
                  <button onClick={() => approveEntry(entry.id)} disabled={approvingId === entry.id}
                    className="p-1.5 rounded-lg bg-success/10 hover:bg-success/20 text-success transition-colors disabled:opacity-50" title="Approve">
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => setRejectingId(rejectingId === entry.id ? null : entry.id)}
                    className="p-1.5 rounded-lg bg-danger/10 hover:bg-danger/20 text-danger transition-colors" title="Reject">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      ))}
      {expanded && worker.entries.length === 0 && (
        <div className="bg-elevated/10 border-t border-line-soft/50 py-3 pl-14 text-xs text-faint">
          No hours logged this week
        </div>
      )}
    </>
  )
}

// ─── Pay Rates Tab ─────────────────────────────────────
function PayRatesTab({ members }: { members: WorkerSummary[] }) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<{ payType: 'hourly' | 'salary'; rate: string; salary: string; ot: string }>({
    payType: 'hourly', rate: '', salary: '', ot: '1.5',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  const startEdit = (worker: WorkerSummary) => {
    setEditingId(worker.id)
    setForm({
      payType: worker.rate?.pay_type ?? 'hourly',
      rate: worker.rate?.hourly_rate?.toString() ?? '',
      salary: worker.rate?.monthly_salary?.toString() ?? '',
      ot: worker.rate?.overtime_multiplier?.toString() ?? '1.5',
    })
    setError(null)
  }

  const saveRate = async (workerId: string) => {
    setSaving(true)
    setError(null)
    const res = await upsertWorkerRate(workerId, {
      pay_type: form.payType,
      hourly_rate: parseFloat(form.rate) || 0,
      monthly_salary: parseFloat(form.salary) || 0,
      overtime_multiplier: parseFloat(form.ot) || 1.5,
    })
    setSaving(false)
    if (res.error) { setError(res.error); return }
    setEditingId(null)
    router.refresh()
  }

  return (
    <div className="bg-surface border border-line rounded-2xl overflow-hidden">
      <div className={cn(RATES_COL, 'border-b border-line py-3 pl-4 pr-4')}>
        <span className="text-xs text-faint font-medium pr-2">Employee</span>
        <span className="text-xs text-faint font-medium px-2">Pay Type</span>
        <span className="text-xs text-faint font-medium px-2">Rate / Salary</span>
        <span className="text-xs text-faint font-medium px-2">OT Multiplier</span>
        <span />
      </div>
      {members.map((worker, idx) => (
        <div key={worker.id} className={cn('group overflow-hidden hover:bg-elevated/30 transition-colors', idx > 0 && 'border-t border-line-soft')}>
          <div className={cn(RATES_COL, 'py-3 pl-4 pr-4 group-hover:scale-[1.02] transition-transform duration-150 ease-out')}>
            <div className="pr-2 min-w-0">
              <p className="font-medium text-ink truncate">{worker.full_name}</p>
              <p className="text-[11px] text-faint capitalize">{worker.role.replace('_', ' ')}</p>
            </div>
            {editingId === worker.id ? (
              <>
                <div className="px-2">
                  <select
                    value={form.payType}
                    onChange={e => setForm(f => ({ ...f, payType: e.target.value as 'hourly' | 'salary' }))}
                    className="bg-input border border-line rounded-lg px-2 py-1.5 text-xs text-ink focus:outline-none focus:border-accent/60 w-24"
                  >
                    <option value="hourly">Hourly</option>
                    <option value="salary">Salary</option>
                  </select>
                </div>
                <div className="px-2">
                  {form.payType === 'hourly'
                    ? <div className="flex items-center gap-1">
                        <span className="text-muted text-xs">$</span>
                        <input type="number" min="0" step="0.5" placeholder="25.00"
                          value={form.rate} onChange={e => setForm(f => ({ ...f, rate: e.target.value }))}
                          className="w-20 bg-input border border-line rounded-lg px-2 py-1.5 text-xs text-ink focus:outline-none focus:border-accent/60"
                        />
                        <span className="text-faint text-xs">/hr</span>
                      </div>
                    : <div className="flex items-center gap-1">
                        <span className="text-muted text-xs">$</span>
                        <input type="number" min="0" step="100" placeholder="4500"
                          value={form.salary} onChange={e => setForm(f => ({ ...f, salary: e.target.value }))}
                          className="w-20 bg-input border border-line rounded-lg px-2 py-1.5 text-xs text-ink focus:outline-none focus:border-accent/60"
                        />
                        <span className="text-faint text-xs">/mo</span>
                      </div>
                  }
                </div>
                <div className="px-2">
                  {form.payType === 'hourly'
                    ? <div className="flex items-center gap-1">
                        <input type="number" min="1" max="3" step="0.25" value={form.ot}
                          onChange={e => setForm(f => ({ ...f, ot: e.target.value }))}
                          className="w-16 bg-input border border-line rounded-lg px-2 py-1.5 text-xs text-ink focus:outline-none focus:border-accent/60"
                        />
                        <span className="text-faint text-xs">×</span>
                      </div>
                    : <span className="text-faint text-xs">—</span>
                  }
                </div>
                <div className="pl-2 flex items-center justify-end gap-1.5">
                  {error && <p className="text-[11px] text-danger">{error}</p>}
                  <button onClick={() => saveRate(worker.id)} disabled={saving}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium bg-accent hover:bg-accent-hover text-white transition-colors disabled:opacity-50">
                    {saving ? '…' : 'Save'}
                  </button>
                  <button onClick={() => setEditingId(null)} className="p-1 text-faint hover:text-muted">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="px-2 text-sm text-muted capitalize">
                  {worker.rate ? worker.rate.pay_type : <span className="text-faint">—</span>}
                </div>
                <div className="px-2 text-sm tabular-nums">
                  {worker.rate
                    ? worker.rate.pay_type === 'hourly'
                      ? <span className="text-ink">${worker.rate.hourly_rate.toFixed(2)}<span className="text-faint text-xs">/hr</span></span>
                      : <span className="text-ink">{fmt$(worker.rate.monthly_salary)}<span className="text-faint text-xs">/mo</span></span>
                    : <span className="text-faint text-xs">Not set</span>
                  }
                </div>
                <div className="px-2 text-sm text-muted">
                  {worker.rate?.pay_type === 'hourly' ? `${worker.rate.overtime_multiplier}×` : '—'}
                </div>
                <div className="pl-2 flex justify-end">
                  <button onClick={() => startEdit(worker)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-muted hover:text-ink hover:bg-elevated border border-line transition-all">
                    <Edit2 className="h-3 w-3" />
                    {worker.rate ? 'Edit' : 'Set Rate'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── My Entries (worker view) ──────────────────────────
function MyEntriesTable({ entries, onDelete }: { entries: TimeEntry[]; onDelete: (id: string) => void }) {
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const handleDelete = (id: string) => {
    setDeletingId(id)
    startTransition(async () => {
      await deleteTimeEntry(id)
      setDeletingId(null)
      onDelete(id)
    })
  }

  if (entries.length === 0) return (
    <div className="bg-surface border border-line rounded-2xl p-8 text-center">
      <Clock className="h-8 w-8 text-faint mx-auto mb-2" />
      <p className="text-sm text-muted">No hours logged this week</p>
      <p className="text-xs text-faint mt-1">Use the button above to log your first entry</p>
    </div>
  )

  const COL = 'grid grid-cols-[100px_72px_1fr_130px_40px] items-center'

  return (
    <div className="bg-surface border border-line rounded-2xl overflow-hidden">
      {/* Header */}
      <div className={cn(COL, 'border-b border-line px-4 py-3')}>
        <span className="text-xs text-faint font-medium">Date</span>
        <span className="text-xs text-faint font-medium">Hours</span>
        <span className="text-xs text-faint font-medium">Description</span>
        <span className="text-xs text-faint font-medium">Status</span>
        <span />
      </div>
      {/* Rows */}
      {entries.map((entry, idx) => (
        <div
          key={entry.id}
          className={cn('hover:bg-elevated/30 transition-all duration-150 ease-out group overflow-hidden', idx > 0 && 'border-t border-line-soft')}
        >
          <div className={cn(COL, 'px-4 py-3 group-hover:scale-[1.03] transition-transform duration-150 ease-out')}>
            <span className="text-sm text-ink">{fmtDate(entry.date)}</span>
            <span className="text-sm tabular-nums font-medium text-ink">{fmtHours(entry.hours)}</span>
            <span className="text-xs text-muted">
              {entry.description || <span className="text-faint">—</span>}
              {entry.rejection_reason && <p className="text-danger mt-0.5">↩ {entry.rejection_reason}</p>}
            </span>
            <span><StatusBadge status={entry.status} /></span>
            <span className="flex justify-end">
              {entry.status === 'submitted' && (
                <button
                  onClick={() => handleDelete(entry.id)}
                  disabled={deletingId === entry.id && pending}
                  className="p-1.5 rounded-lg text-faint hover:text-danger hover:bg-danger/10 transition-colors"
                  title="Delete entry"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Main component ────────────────────────────────────
export function SalaryClient({ data, forcePersonal = false }: { data: SalaryPageData; forcePersonal?: boolean }) {
  const [tab, setTab] = useState<'overview' | 'timesheets' | 'rates'>('overview')
  const [logOpen, setLogOpen] = useState(false)
  const [chartRange, setChartRange] = useState<ChartRange>('3M')
  const router = useRouter()

  const { isManager, weekStart, weekEnd, members, weeklyTotals, dailyTotals, monthlyTotals,
          myEntries, myRate, myHoursToday, myHoursThisWeek, myEarningsThisWeek,
          totalHoursThisWeek, totalCostThisWeek, pendingApprovalCount, activeWorkerCount } = data

  const weekLabel = `${fmtDate(weekStart)} – ${fmtDate(weekEnd)}`
  const recentWeeks = weeklyTotals.slice(-8)
  const costSpark  = recentWeeks.map(w => w.totalCost)
  const hoursSpark = recentWeeks.map(w => w.totalHours)

  const chartData = chartRange === '1W' ? dailyTotals
    : chartRange === '1M' ? weeklyTotals.slice(-5)
    : chartRange === '3M' ? weeklyTotals
    : chartRange === '1Y' ? monthlyTotals.slice(-12)
    : monthlyTotals
  const chartTotal = chartData.reduce((s, d) => s + d.totalCost, 0)

  // ── Worker-only view (also shown to managers via "My Hours") ──
  if (!isManager || forcePersonal) {
    return (
      <div className="min-h-screen">
        <TopBar title="My Hours" subtitle={weekLabel} />
        <div className="max-w-3xl mx-auto px-4 lg:px-8 py-8 space-y-6">
          {/* Worker KPI cards */}
          <div className="grid grid-cols-3 gap-4">
            <KpiCard icon={Clock} label="Today" value={fmtHours(myHoursToday)} sub="hours logged" />
            <KpiCard icon={TrendingUp} label="This Week" value={fmtHours(myHoursThisWeek)}
              sub={weekLabel} sparkData={weeklyTotals.filter(w => w.weekStart <= new Date().toISOString().split('T')[0]).map(w => {
                const myE = myEntries.filter(e => e.date >= w.weekStart)
                return myE.reduce((s, e) => s + e.hours, 0)
              })} />
            <KpiCard icon={Wallet} label="Estimated Pay" value={myRate ? fmt$(myEarningsThisWeek) : '—'}
              sub={myRate
                ? myRate.pay_type === 'hourly' ? `$${myRate.hourly_rate}/hr` : fmt$(myRate.monthly_salary) + '/mo'
                : 'No rate set — contact manager'} accent="var(--color-success)" />
          </div>

          {/* Log hours button / form */}
          {!logOpen && (
            <OriginButton
              onClick={() => setLogOpen(true)}
              className="px-4 h-10 rounded-xl text-sm font-semibold"
            >
              <Plus className="h-4 w-4" />
              Log Hours
            </OriginButton>
          )}
          {logOpen && <LogHoursForm onClose={() => setLogOpen(false)} onSaved={() => router.refresh()} />}

          {/* My entries */}
          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-faint">This Week's Entries</h2>
            <MyEntriesTable entries={myEntries} onDelete={() => router.refresh()} />
          </div>
        </div>
      </div>
    )
  }

  // ── Manager view ────────────────────────────────────
  return (
    <div className="min-h-screen">
      <TopBar title="Salary & Hours" subtitle={weekLabel} />
      <div className="max-w-6xl mx-auto px-4 lg:px-8 py-8 space-y-6">

        {/* Alert banner */}
        {pendingApprovalCount > 0 && (
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-warning/8 border border-warning/20">
            <AlertCircle className="h-4 w-4 text-warning flex-shrink-0" />
            <p className="text-sm text-warning">
              <span className="font-semibold">{pendingApprovalCount} time {pendingApprovalCount === 1 ? 'entry needs' : 'entries need'} your approval</span>
              {' '}— expand a worker row or go to Timesheets to review.
            </p>
          </div>
        )}

        {/* KPI cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard icon={Clock} label="Total Hours" value={fmtHours(totalHoursThisWeek)}
            sub="this week" sparkData={hoursSpark} />
          <KpiCard icon={DollarSign} label="Labor Cost" value={fmt$(totalCostThisWeek)}
            sub="this week" sparkData={costSpark} accent="var(--color-success)" />
          <KpiCard icon={AlertCircle} label="Pending" value={String(pendingApprovalCount)}
            sub={pendingApprovalCount === 1 ? 'entry awaiting approval' : 'entries awaiting approval'}
            accent="var(--color-warning)" />
          <KpiCard icon={Users} label="Active Workers" value={`${activeWorkerCount} / ${members.length}`}
            sub="logged hours this week" />
        </div>

        {/* Tab bar */}
        <div className="flex items-center gap-1 border-b border-line">
          {(['overview', 'timesheets', 'rates'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                'px-4 py-2.5 text-sm font-medium transition-all capitalize border-b-2 -mb-px',
                tab === t ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink'
              )}
            >
              {t === 'rates' ? 'Pay Rates' : t === 'timesheets' ? 'Timesheets' : 'Overview'}
            </button>
          ))}
        </div>

        {/* Overview Tab */}
        {tab === 'overview' && (
          <div className="space-y-6">
            {/* Worker summary table */}
            <div className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-faint">Team — {weekLabel}</h2>
              <div className="bg-surface border border-line rounded-2xl overflow-hidden">
                <div className={cn(WORKER_COL, 'border-b border-line py-3 pl-4 pr-4')}>
                  <span className="text-xs text-faint font-medium pr-2">Employee</span>
                  <span className="text-xs text-faint font-medium px-2">Hours</span>
                  <span className="text-xs text-faint font-medium px-2">Cost</span>
                  <span className="text-xs text-faint font-medium px-2">Pending</span>
                  <span />
                </div>
                <div>
                  {members.map(worker => (
                    <WorkerRow key={worker.id} worker={worker} isManager={isManager} currentUserId={data.currentUserId} />
                  ))}
                </div>
              </div>
            </div>

            {/* Labor cost chart */}
            <div className="bg-surface border border-line rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h2 className="text-xs font-semibold uppercase tracking-widest text-faint flex-shrink-0">
                  Labor Cost — {CHART_TITLES[chartRange]}
                </h2>
                <div className="flex items-center gap-3 ml-auto">
                  <div className="flex items-center gap-0.5 bg-elevated rounded-lg p-0.5">
                    {CHART_RANGES.map(r => (
                      <button
                        key={r.key}
                        onClick={() => setChartRange(r.key)}
                        className={cn(
                          'px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all duration-150',
                          chartRange === r.key
                            ? 'bg-surface text-ink shadow-sm'
                            : 'text-faint hover:text-muted'
                        )}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                  <span className="text-xs text-muted whitespace-nowrap">
                    {fmt$(chartTotal)} {CHART_PERIOD_LABELS[chartRange]}
                  </span>
                </div>
              </div>
              <LaborChart data={chartData} />
            </div>
          </div>
        )}

        {/* Timesheets Tab */}
        {tab === 'timesheets' && (
          <TimesheetsTab members={members} weekLabel={weekLabel} />
        )}

        {/* Pay Rates Tab */}
        {tab === 'rates' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-faint">Pay Rates</h2>
              <p className="text-xs text-faint">Rates are used to calculate labor cost automatically</p>
            </div>
            <PayRatesTab members={members} />
          </div>
        )}

      </div>
    </div>
  )
}

// ─── Timesheet row (used in flat timesheets tab) ───────
// ─── Timesheets Tab with filter/sort panel ─────────────
type SortKey = 'date-desc' | 'date-asc' | 'hours-desc' | 'hours-asc' | 'name-asc'
type StatusFilter = 'all' | 'submitted' | 'approved' | 'rejected'

function TimesheetsTab({ members, weekLabel }: { members: WorkerSummary[]; weekLabel: string }) {
  const [filterOpen, setFilterOpen]     = useState(false)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [workerFilter, setWorkerFilter] = useState<string>('all')
  const [sortKey, setSortKey]           = useState<SortKey>('date-desc')
  const filterRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!filterOpen) return
    const handle = (e: MouseEvent) => { if (!filterRef.current?.contains(e.target as Node)) setFilterOpen(false) }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [filterOpen])

  const allEntries = members.flatMap(w => w.entries.map(e => ({
    ...e, workerName: w.full_name, workerRole: w.role, rate: w.rate,
  })))

  const filtered = allEntries
    .filter(e => statusFilter === 'all' || e.status === statusFilter)
    .filter(e => workerFilter === 'all' || e.user_id === workerFilter)
    .sort((a, b) => {
      if (sortKey === 'date-desc')  return b.date.localeCompare(a.date)
      if (sortKey === 'date-asc')   return a.date.localeCompare(b.date)
      if (sortKey === 'hours-desc') return b.hours - a.hours
      if (sortKey === 'hours-asc')  return a.hours - b.hours
      if (sortKey === 'name-asc')   return a.workerName.localeCompare(b.workerName)
      return 0
    })

  const activeFilterCount =
    (statusFilter !== 'all' ? 1 : 0) +
    (workerFilter !== 'all' ? 1 : 0) +
    (sortKey !== 'date-desc' ? 1 : 0)

  const resetFilters = () => { setStatusFilter('all'); setWorkerFilter('all'); setSortKey('date-desc') }

  const SORT_OPTS: { value: SortKey; label: string }[] = [
    { value: 'date-desc',  label: 'Date — newest first' },
    { value: 'date-asc',   label: 'Date — oldest first' },
    { value: 'hours-desc', label: 'Hours — most first' },
    { value: 'hours-asc',  label: 'Hours — least first' },
    { value: 'name-asc',   label: 'Employee — A to Z' },
  ]

  return (
    <div className="space-y-3">
      {/* Header row with filter button */}
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-faint">All Entries — {weekLabel}</h2>
        <div ref={filterRef} className="relative">
          <button
            onClick={() => setFilterOpen(v => !v)}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all',
              filterOpen || activeFilterCount > 0
                ? 'bg-accent/10 border-accent/30 text-accent'
                : 'bg-surface border-line text-muted hover:text-ink hover:border-accent/30'
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
            {activeFilterCount > 0 && (
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[10px] text-white font-bold">
                {activeFilterCount}
              </span>
            )}
          </button>

          {filterOpen && (
            <div className="absolute right-0 top-full mt-2 z-40 bg-elevated border border-line rounded-2xl shadow-2xl p-4 w-72 space-y-4">

              {/* Status filter */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-faint">Status</p>
                <div className="flex flex-wrap gap-1.5">
                  {(['all', 'submitted', 'approved', 'rejected'] as StatusFilter[]).map(s => (
                    <button key={s} onClick={() => setStatusFilter(s)}
                      className={cn(
                        'px-3 py-1 rounded-lg text-xs font-medium transition-all capitalize',
                        statusFilter === s
                          ? s === 'all'      ? 'bg-elevated border border-accent/40 text-accent'
                          : s === 'submitted'? 'bg-warning/15 border border-warning/30 text-warning'
                          : s === 'approved' ? 'bg-success/15 border border-success/30 text-success'
                          :                   'bg-danger/15 border border-danger/30 text-danger'
                          : 'bg-surface border border-line text-muted hover:text-ink'
                      )}>
                      {s === 'submitted' ? 'Pending' : s === 'all' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Employee filter */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-faint">Employee</p>
                <div className="flex flex-col gap-1">
                  <button onClick={() => setWorkerFilter('all')}
                    className={cn('w-full text-left px-3 py-1.5 rounded-lg text-xs transition-all',
                      workerFilter === 'all' ? 'bg-accent/10 text-accent font-medium' : 'text-muted hover:text-ink hover:bg-surface')}>
                    All employees
                  </button>
                  {members.filter(w => w.entries.length > 0).map(w => (
                    <button key={w.id} onClick={() => setWorkerFilter(w.id)}
                      className={cn('w-full text-left px-3 py-1.5 rounded-lg text-xs transition-all',
                        workerFilter === w.id ? 'bg-accent/10 text-accent font-medium' : 'text-muted hover:text-ink hover:bg-surface')}>
                      {w.full_name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sort */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-faint flex items-center gap-1">
                  <ArrowUpDown className="h-3 w-3" /> Sort
                </p>
                <div className="flex flex-col gap-1">
                  {SORT_OPTS.map(opt => (
                    <button key={opt.value} onClick={() => setSortKey(opt.value)}
                      className={cn('w-full text-left px-3 py-1.5 rounded-lg text-xs transition-all flex items-center justify-between',
                        sortKey === opt.value ? 'bg-accent/10 text-accent font-medium' : 'text-muted hover:text-ink hover:bg-surface')}>
                      {opt.label}
                      {sortKey === opt.value && <Check className="h-3 w-3" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Reset */}
              {activeFilterCount > 0 && (
                <button onClick={resetFilters}
                  className="w-full py-1.5 rounded-lg text-xs font-medium text-faint hover:text-danger hover:bg-danger/8 border border-line-soft transition-all">
                  Reset all filters
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Results count when filtered */}
      {activeFilterCount > 0 && (
        <p className="text-xs text-muted">
          Showing <span className="font-medium text-ink">{filtered.length}</span> of {allEntries.length} entries
        </p>
      )}

      <div className="bg-surface border border-line rounded-2xl overflow-hidden">
        <div className={cn(TIMESHEET_COL, 'border-b border-line py-3 pl-4 pr-4')}>
          <span className="text-xs text-faint font-medium pr-2">Employee</span>
          <span className="text-xs text-faint font-medium px-2">Date</span>
          <span className="text-xs text-faint font-medium px-2">Hours</span>
          <span className="text-xs text-faint font-medium px-2">Description</span>
          <span className="text-xs text-faint font-medium px-2">Status</span>
          <span />
        </div>
        <div>
          {filtered.map((entry, idx) => (
            <TimesheetRow key={entry.id} entry={entry} isFirst={idx === 0} />
          ))}
          {filtered.length === 0 && (
            <div className="py-10 text-center text-sm text-faint">
              {allEntries.length === 0 ? 'No time entries this week' : 'No entries match your filters'}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Timesheet row (used in TimesheetsTab) ─────────────
function TimesheetRow({ entry, isFirst }: {
  entry: TimeEntry & { workerName: string; workerRole: string; rate: WorkerRate | null }
  isFirst: boolean
}) {
  const [rejectOpen, setRejectOpen] = useState(false)
  const [approving, setApproving] = useState(false)
  const router = useRouter()

  const approve = async () => {
    setApproving(true)
    await approveTimeEntry(entry.id)
    setApproving(false)
    router.refresh()
  }

  return (
    <>
      <div className={cn('group overflow-hidden hover:bg-elevated/30 transition-colors', !isFirst && 'border-t border-line-soft')}>
        <div className={cn(TIMESHEET_COL, 'py-3 pl-4 pr-4 group-hover:scale-[1.02] transition-transform duration-150 ease-out')}>
          <div className="pr-2 min-w-0">
            <p className="text-sm font-medium text-ink truncate">{entry.workerName}</p>
            <p className="text-[11px] text-faint capitalize">{entry.workerRole.replace('_', ' ')}</p>
          </div>
          <div className="px-2 text-sm text-muted">{fmtDate(entry.date)}</div>
          <div className="px-2 text-sm tabular-nums font-medium text-ink">{fmtHours(entry.hours)}</div>
          <div className="px-2 text-xs text-muted min-w-0">
            {entry.description || <span className="text-faint">—</span>}
            {entry.rejection_reason && <p className="text-danger mt-0.5">↩ {entry.rejection_reason}</p>}
          </div>
          <div className="px-2"><StatusBadge status={entry.status} /></div>
          <div className="pl-2">
            {entry.status === 'submitted' && (
              <div className="flex items-center justify-end gap-1">
                <button onClick={approve} disabled={approving}
                  className="p-1.5 rounded-lg bg-success/10 hover:bg-success/20 text-success transition-colors disabled:opacity-50" title="Approve">
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => setRejectOpen(v => !v)}
                  className="p-1.5 rounded-lg bg-danger/10 hover:bg-danger/20 text-danger transition-colors" title="Reject">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      {rejectOpen && (
        <div className="border-t border-line-soft/50 bg-elevated/10 py-2 px-4">
          <RejectInline entryId={entry.id} onDone={() => { setRejectOpen(false); router.refresh() }} />
        </div>
      )}
    </>
  )
}
