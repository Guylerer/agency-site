'use client'

import { useState, useRef, useId, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  DollarSign, CheckCircle2, Clock, AlertTriangle,
  Plus, X, AlertCircle, Receipt, Building2,
  ArrowUpRight, ArrowDownRight,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { OriginButton } from '@/components/ui/origin-button'
import type { InvoiceDashboard, Invoice } from '@/app/actions/finance'

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function fmt(n: number, compact = false): string {
  if (compact) {
    if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`
    if (n >= 1_000)     return `$${(n / 1_000).toFixed(1)}k`
  }
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)
}

function fmtDate(iso: string): string {
  return new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function fmtDateShort(iso: string): string {
  return new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

// ─────────────────────────────────────────────────────────────────────────────
// KPI Card
// ─────────────────────────────────────────────────────────────────────────────

function KPICard({ label, value, count, icon: Icon, iconBg, iconColor, delay }: {
  label: string; value: number; count: number
  icon: React.ElementType; iconBg: string; iconColor: string; delay: number
}) {
  return (
    <motion.div
      initial={{ y: 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      whileHover={{ scale: 1.02 }}
      transition={{ delay: delay * 0.08, type: 'spring', stiffness: 260, damping: 22, scale: { duration: 0.15, ease: 'easeOut', delay: 0 } }}
      className="bg-elevated rounded-2xl border border-line-soft p-5 flex flex-col gap-4 cursor-default"
    >
      <div className="flex items-start justify-between">
        <div className={cn('h-9 w-9 rounded-xl flex items-center justify-center', iconBg)}>
          <Icon className={cn('h-4 w-4', iconColor)} />
        </div>
        <span className="text-xs text-faint">{count} inv.</span>
      </div>
      <div>
        <p className="text-2xl font-bold text-ink tracking-tight">{fmt(value, true)}</p>
        <p className="text-[13px] text-faint mt-0.5">{label}</p>
      </div>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Bar chart — monthly Invoiced vs Paid
// ─────────────────────────────────────────────────────────────────────────────

type BarDatum = { month: string; fullMonth: string; invoiced: number; paid: number }

function BarChart({ data }: { data: BarDatum[] }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)

  if (data.length < 2) return null

  const W = 600, H = 180, PAD = { t: 10, b: 30, l: 48, r: 12 }
  const plotW = W - PAD.l - PAD.r
  const plotH = H - PAD.t - PAD.b
  const bars  = [
    { key: 'invoiced' as const, color: '#0ea5e9', label: 'Invoiced' },
    { key: 'paid'     as const, color: '#10b981', label: 'Paid' },
  ]
  const maxVal = Math.max(...data.flatMap(d => [d.invoiced, d.paid])) * 1.2 || 1
  const groupW = plotW / data.length
  const barW   = Math.min((groupW - 8) / 2, 44)

  const xGroup = (i: number) => PAD.l + (i + 0.5) * groupW
  const xBar   = (gi: number, bi: number) => xGroup(gi) + (bi - 0.5) * (barW + 3)
  const yVal   = (v: number) => PAD.t + plotH - (v / maxVal) * plotH
  const barH   = (v: number) => (v / maxVal) * plotH

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = wrapRef.current?.getBoundingClientRect()
    if (!rect) return
    setHoveredIdx(Math.max(0, Math.min(data.length - 1, Math.floor((e.clientX - rect.left) / rect.width * data.length))))
  }

  const hd     = hoveredIdx !== null ? data[hoveredIdx] : null
  const tipPct = hoveredIdx !== null ? (xGroup(hoveredIdx) / W) * 100 : 0

  return (
    <div ref={wrapRef} className="relative" onMouseMove={handleMouseMove} onMouseLeave={() => setHoveredIdx(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" aria-label="Monthly invoiced vs paid">
        {[0, 0.25, 0.5, 0.75, 1].map(pct => {
          const y = PAD.t + plotH * (1 - pct)
          return (
            <g key={pct}>
              <line x1={PAD.l} y1={y} x2={W - PAD.r} y2={y} stroke="currentColor" strokeOpacity={0.06} strokeWidth={1} />
              <text x={PAD.l - 6} y={y + 4} textAnchor="end" fontSize={9} fill="currentColor" opacity={0.4}>
                {fmt(maxVal * pct, true).replace('$', '')}
              </text>
            </g>
          )
        })}

        {data.map((d, i) => (
          <text key={i} x={xGroup(i)} y={H - 6} textAnchor="middle" fontSize={9} fill="currentColor"
            opacity={hoveredIdx === i ? 0.9 : 0.4} style={{ transition: 'opacity 100ms' }}>
            {d.month}
          </text>
        ))}

        {data.map((d, gi) =>
          bars.map((bar, bi) => {
            const v  = d[bar.key]
            const bh = barH(v)
            const by = yVal(v)
            return (
              <motion.rect
                key={`${gi}-${bar.key}`}
                x={xBar(gi, bi) - barW / 2} rx={3}
                fill={bar.color}
                width={barW}
                opacity={hoveredIdx !== null && hoveredIdx !== gi ? 0.3 : 1}
                initial={{ y: PAD.t + plotH, height: 0 }}
                animate={{ y: by, height: bh }}
                transition={{ delay: gi * 0.04 + bi * 0.02 + 0.2, duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
                style={{ transition: 'opacity 150ms' }}
              />
            )
          })
        )}
      </svg>

      {hd && hoveredIdx !== null && (
        <div className="absolute bottom-8 pointer-events-none z-10"
          style={{ left: `${tipPct}%`, transform: tipPct > 72 ? 'translateX(-100%)' : tipPct < 22 ? 'translateX(0)' : 'translateX(-50%)' }}>
          <div className="bg-elevated border border-line rounded-xl px-3 py-2.5 shadow-xl min-w-[130px]">
            <p className="text-[11px] font-semibold text-ink mb-1.5">{hd.fullMonth}</p>
            {bars.map(bar => (
              <div key={bar.key} className="flex items-center justify-between gap-3 mb-0.5">
                <span className="flex items-center gap-1 text-[11px] text-muted">
                  <span className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: bar.color }} />
                  {bar.label}
                </span>
                <span className="text-[11px] font-semibold tabular-nums" style={{ color: bar.color }}>
                  {fmt(hd[bar.key], true)}
                </span>
              </div>
            ))}
            <div className="mt-1.5 pt-1.5 border-t border-line-soft flex justify-between text-[11px]">
              <span className="text-faint">Unpaid</span>
              <span className="font-semibold text-rose-400 tabular-nums">{fmt(hd.invoiced - hd.paid, true)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Status badge
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_CONFIG = {
  paid:    { label: 'Paid',    cls: 'bg-emerald-400/10 text-emerald-400', Icon: CheckCircle2 },
  pending: { label: 'Pending', cls: 'bg-amber-400/10 text-amber-400',     Icon: Clock },
  overdue: { label: 'Overdue', cls: 'bg-rose-400/10 text-rose-400',       Icon: AlertTriangle },
}

function StatusBadge({ status }: { status: Invoice['status'] }) {
  const { label, cls } = STATUS_CONFIG[status]
  return (
    <span className={cn('text-[11px] font-medium px-2.5 py-0.5 rounded-full whitespace-nowrap', cls)}>
      {label}
    </span>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Invoice row
// ─────────────────────────────────────────────────────────────────────────────

function InvoiceRow({ invoice, index }: { invoice: Invoice; index: number }) {
  const isOverdue = invoice.status === 'overdue'
  const isPaid    = invoice.status === 'paid'
  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      whileHover={{ scale: 1.008 }}
      transition={{ delay: index * 0.04 + 0.3, type: 'spring', stiffness: 300, damping: 24, scale: { duration: 0.15, ease: 'easeOut', delay: 0 } }}
      className="grid grid-cols-[1fr_auto] sm:grid-cols-[80px_1fr_120px_100px_100px] items-center gap-3 py-3.5 px-4 rounded-xl border border-transparent hover:bg-elevated/40 hover:border-line-soft transition-colors cursor-default"
    >
      <span className="hidden sm:block text-[11px] font-mono text-faint">{invoice.number}</span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink truncate">{invoice.client}</p>
        <p className="text-xs text-faint truncate">{invoice.description}</p>
      </div>
      <div className="hidden sm:flex flex-col items-end">
        <span className="text-sm font-semibold text-ink tabular-nums">{fmt(invoice.amount)}</span>
        <span className="text-[11px] text-faint">
          {isPaid ? `Paid ${fmtDateShort(invoice.paid!)}` : `Due ${fmtDateShort(invoice.due)}`}
        </span>
      </div>
      <div className="hidden sm:block">
        <StatusBadge status={invoice.status} />
      </div>
      <div className="flex items-center justify-end gap-2">
        <span className={cn('text-sm font-bold tabular-nums sm:hidden', isPaid ? 'text-emerald-400' : isOverdue ? 'text-rose-400' : 'text-amber-400')}>
          {fmt(invoice.amount, true)}
        </span>
        <div className="sm:hidden"><StatusBadge status={invoice.status} /></div>
      </div>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// New Invoice modal (simplified)
// ─────────────────────────────────────────────────────────────────────────────

function NewInvoiceModal({ onClose }: { onClose: () => void }) {
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 16 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 16 }}
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
        className="relative z-10 bg-elevated border border-line rounded-2xl p-6 w-full max-w-md shadow-2xl"
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-semibold text-ink">New Invoice</h2>
          <button onClick={onClose} className="text-faint hover:text-ink transition-colors"><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-faint mb-1.5 block">Client</label>
              <input placeholder="Acme Corp." className="w-full h-9 rounded-xl bg-surface border border-line text-sm text-ink px-3 outline-none focus:border-accent transition-colors" />
            </div>
            <div>
              <label className="text-xs text-faint mb-1.5 block">Amount ($)</label>
              <input type="number" placeholder="0.00" className="w-full h-9 rounded-xl bg-surface border border-line text-sm text-ink px-3 outline-none focus:border-accent transition-colors" />
            </div>
          </div>
          <div>
            <label className="text-xs text-faint mb-1.5 block">Description</label>
            <input placeholder="Pro plan subscription — July 2026" className="w-full h-9 rounded-xl bg-surface border border-line text-sm text-ink px-3 outline-none focus:border-accent transition-colors" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-faint mb-1.5 block">Issue date</label>
              <input type="date" className="w-full h-9 rounded-xl bg-surface border border-line text-sm text-ink px-3 outline-none focus:border-accent transition-colors" />
            </div>
            <div>
              <label className="text-xs text-faint mb-1.5 block">Due date</label>
              <input type="date" className="w-full h-9 rounded-xl bg-surface border border-line text-sm text-ink px-3 outline-none focus:border-accent transition-colors" />
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-faint bg-surface rounded-xl px-3 py-2 border border-line-soft">
            <AlertCircle className="h-3.5 w-3.5 flex-shrink-0 text-amber-400" />
            Connect Stripe or your accounting tool to send & track invoices automatically.
          </div>
          <OriginButton
            fillClassName="bg-white/20"
            className="w-full h-10 rounded-xl bg-accent text-white text-sm font-semibold"
          >
            Create Invoice
          </OriginButton>
        </div>
      </motion.div>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main client
// ─────────────────────────────────────────────────────────────────────────────

type FilterStatus = 'all' | Invoice['status']

const FILTERS: { key: FilterStatus; label: string }[] = [
  { key: 'all',     label: 'All' },
  { key: 'paid',    label: 'Paid' },
  { key: 'pending', label: 'Pending' },
  { key: 'overdue', label: 'Overdue' },
]

const PAGE = 6

export function InvoicesClient({ initialData }: { initialData: InvoiceDashboard }) {
  const [filter, setFilter] = useState<FilterStatus>('all')
  const [showModal, setShowModal] = useState(false)
  const [showAll, setShowAll] = useState(false)

  const filtered = filter === 'all'
    ? initialData.invoices
    : initialData.invoices.filter(inv => inv.status === filter)

  const visible = showAll ? filtered : filtered.slice(0, PAGE)
  const hasMore = filtered.length > PAGE && !showAll

  const kpis = [
    { label: 'Total Invoiced', value: initialData.totalInvoiced, count: initialData.invoices.length,  icon: DollarSign,    iconBg: 'bg-sky-400/10',     iconColor: 'text-sky-400' },
    { label: 'Paid',           value: initialData.totalPaid,     count: initialData.paidCount,         icon: CheckCircle2,  iconBg: 'bg-emerald-400/10', iconColor: 'text-emerald-400' },
    { label: 'Pending',        value: initialData.totalPending,  count: initialData.pendingCount,      icon: Clock,         iconBg: 'bg-amber-400/10',   iconColor: 'text-amber-400' },
    { label: 'Overdue',        value: initialData.totalOverdue,  count: initialData.overdueCount,      icon: AlertTriangle, iconBg: 'bg-rose-400/10',    iconColor: 'text-rose-400' },
  ]

  return (
    <div className="px-4 lg:px-8 py-6 max-w-[1400px] mx-auto space-y-6">

      {/* Demo banner */}
      {initialData.isDemo && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-3 px-4 py-3 rounded-xl bg-amber-400/8 border border-amber-400/20">
          <AlertCircle className="h-4 w-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-400/70">
            <span className="font-medium text-amber-300">Demo data · </span>
            Connect Stripe or your billing system to see real invoices here.
          </p>
        </motion.div>
      )}

      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-elevated rounded-xl p-1 border border-line-soft">
          {FILTERS.map(f => (
            <button key={f.key} onClick={() => { setFilter(f.key); setShowAll(false) }}
              className="relative px-3 py-1.5 text-xs font-medium rounded-lg transition-colors">
              {filter === f.key && (
                <motion.div layoutId="inv-filter" className="absolute inset-0 rounded-lg bg-accent/20"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }} />
              )}
              <span className={cn('relative z-10', filter === f.key ? 'text-accent' : 'text-muted hover:text-ink')}>
                {f.label}
              </span>
            </button>
          ))}
        </div>
        <OriginButton
          onClick={() => setShowModal(true)}
          fillClassName="bg-white/20"
          className="flex items-center gap-1.5 px-4 h-9 rounded-xl bg-accent text-white text-sm font-semibold"
        >
          <Plus className="h-3.5 w-3.5" /> New Invoice
        </OriginButton>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((k, i) => <KPICard key={k.label} {...k} delay={i} />)}
      </div>

      {/* Chart + summary */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_220px] gap-4">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, type: 'spring', stiffness: 240, damping: 24 }}
          className="bg-elevated rounded-2xl p-5 border border-line-soft">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-ink">Monthly Overview</h3>
              <p className="text-xs text-faint mt-0.5">Invoiced vs collected</p>
            </div>
            <div className="flex items-center gap-3">
              {[{ color: '#0ea5e9', label: 'Invoiced' }, { color: '#10b981', label: 'Paid' }].map(b => (
                <div key={b.label} className="flex items-center gap-1.5 text-xs text-muted">
                  <div className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: b.color }} />
                  {b.label}
                </div>
              ))}
            </div>
          </div>
          <BarChart data={initialData.monthly} />
        </motion.div>

        {/* Collection rate */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.38, type: 'spring', stiffness: 240, damping: 24 }}
          className="bg-elevated rounded-2xl p-5 border border-line-soft space-y-4">
          <h3 className="text-sm font-semibold text-ink">Collection Rate</h3>
          {[
            { label: 'Collected', value: initialData.totalPaid, pct: Math.round(initialData.totalPaid / initialData.totalInvoiced * 100), color: '#10b981' },
            { label: 'Pending',   value: initialData.totalPending, pct: Math.round(initialData.totalPending / initialData.totalInvoiced * 100), color: '#f59e0b' },
            { label: 'Overdue',   value: initialData.totalOverdue, pct: Math.round(initialData.totalOverdue / initialData.totalInvoiced * 100), color: '#f43f5e' },
          ].map((row, i) => (
            <motion.div key={row.label} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.08 + 0.4 }} className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-muted">{row.label}</span>
                <span className="font-semibold text-ink tabular-nums">{fmt(row.value, true)} <span className="text-faint font-normal">({row.pct}%)</span></span>
              </div>
              <div className="h-1.5 rounded-full bg-surface overflow-hidden">
                <motion.div className="h-full rounded-full" style={{ backgroundColor: row.color }}
                  initial={{ width: 0 }} animate={{ width: `${row.pct}%` }}
                  transition={{ delay: i * 0.08 + 0.6, duration: 0.7, ease: 'easeOut' }} />
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>

      {/* Invoice list */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.42, type: 'spring', stiffness: 240, damping: 24 }}
        className="bg-elevated rounded-2xl p-5 border border-line-soft">
        {/* Table header */}
        <div className="hidden sm:grid grid-cols-[80px_1fr_120px_100px_100px] gap-3 px-4 mb-2">
          {['Number', 'Client', 'Amount', 'Status', ''].map(h => (
            <span key={h} className="text-[11px] font-semibold uppercase tracking-wider text-faint">{h}</span>
          ))}
        </div>
        <div className="divide-y divide-transparent">
          <AnimatePresence mode="popLayout">
            {visible.map((inv, i) => (
              <InvoiceRow key={inv.id} invoice={inv} index={i} />
            ))}
          </AnimatePresence>
          {filtered.length === 0 && (
            <div className="py-12 text-center">
              <Receipt className="h-8 w-8 text-faint mx-auto mb-3" />
              <p className="text-sm text-muted">No {filter} invoices</p>
            </div>
          )}
          {hasMore && (
            <button
              onClick={() => setShowAll(true)}
              className="w-full mt-2 py-2.5 rounded-xl text-xs font-medium text-muted hover:text-ink hover:bg-surface/60 transition-colors"
            >
              Show {filtered.length - PAGE} more invoices
            </button>
          )}
        </div>
      </motion.div>

      <AnimatePresence>
        {showModal && <NewInvoiceModal onClose={() => setShowModal(false)} />}
      </AnimatePresence>
    </div>
  )
}
