'use client'

import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Target, TrendingDown, TrendingUp, DollarSign,
  Plus, X, AlertCircle, CheckCircle2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { OriginButton } from '@/components/ui/origin-button'
import type { BudgetDashboard, BudgetCategory } from '@/app/actions/finance'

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

// ─────────────────────────────────────────────────────────────────────────────
// KPI Card
// ─────────────────────────────────────────────────────────────────────────────

function KPICard({ label, value, sub, icon: Icon, iconBg, iconColor, delay, isPercent = false }: {
  label: string; value: number; sub?: string
  icon: React.ElementType; iconBg: string; iconColor: string; delay: number; isPercent?: boolean
}) {
  const display = isPercent ? `${value}%` : fmt(value, true)
  return (
    <motion.div
      initial={{ y: 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      whileHover={{ scale: 1.02 }}
      transition={{ delay: delay * 0.08, type: 'spring', stiffness: 260, damping: 22, scale: { duration: 0.15, ease: 'easeOut', delay: 0 } }}
      className="bg-elevated rounded-2xl border border-line-soft p-5 flex flex-col gap-4 cursor-default"
    >
      <div className={cn('h-9 w-9 rounded-xl flex items-center justify-center', iconBg)}>
        <Icon className={cn('h-4 w-4', iconColor)} />
      </div>
      <div>
        <p className="text-2xl font-bold text-ink tracking-tight">{display}</p>
        <p className="text-[13px] text-faint mt-0.5">{label}</p>
        {sub && <p className="text-[11px] text-faint/60 mt-0.5">{sub}</p>}
      </div>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Bar chart — monthly budget vs spend
// ─────────────────────────────────────────────────────────────────────────────

type BudgetBarDatum = { month: string; fullMonth: string; budgeted: number; spent: number }

function BudgetBarChart({ data }: { data: BudgetBarDatum[] }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)

  if (data.length < 2) return null

  const W = 600, H = 180, PAD = { t: 10, b: 30, l: 48, r: 12 }
  const plotW = W - PAD.l - PAD.r
  const plotH = H - PAD.t - PAD.b
  const bars  = [
    { key: 'budgeted' as const, color: '#3d3d5c', label: 'Budget' },
    { key: 'spent'    as const, color: '#6366f1', label: 'Spent' },
  ]
  const maxVal = Math.max(...data.map(d => d.budgeted)) * 1.2 || 1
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
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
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
            const overBudget = bar.key === 'spent' && d.spent > d.budgeted
            return (
              <motion.rect
                key={`${gi}-${bar.key}`}
                x={xBar(gi, bi) - barW / 2} rx={3}
                fill={overBudget ? '#f43f5e' : bar.color}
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
            <div className="flex justify-between gap-3 mb-0.5">
              <span className="flex items-center gap-1 text-[11px] text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-[#3d3d5c] flex-shrink-0" />Budget
              </span>
              <span className="text-[11px] font-semibold text-muted tabular-nums">{fmt(hd.budgeted, true)}</span>
            </div>
            <div className="flex justify-between gap-3 mb-1">
              <span className="flex items-center gap-1 text-[11px] text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-violet-400 flex-shrink-0" />Spent
              </span>
              <span className={cn('text-[11px] font-semibold tabular-nums', hd.spent > hd.budgeted ? 'text-rose-400' : 'text-violet-400')}>{fmt(hd.spent, true)}</span>
            </div>
            <div className="pt-1 border-t border-line-soft flex justify-between text-[11px]">
              <span className="text-faint">Variance</span>
              <span className={cn('font-semibold tabular-nums', hd.spent > hd.budgeted ? 'text-rose-400' : 'text-emerald-400')}>
                {hd.spent > hd.budgeted ? '−' : '+'}{fmt(Math.abs(hd.budgeted - hd.spent), true)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Category row
// ─────────────────────────────────────────────────────────────────────────────

function CategoryRow({ cat, index }: { cat: BudgetCategory; index: number }) {
  const isOver = cat.variance < 0
  const pctCapped = Math.min(cat.pctUsed, 100)

  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      whileHover={{ scale: 1.012 }}
      transition={{ delay: index * 0.05 + 0.3, type: 'spring', stiffness: 280, damping: 22, scale: { duration: 0.15, ease: 'easeOut', delay: 0 } }}
      className="p-4 rounded-xl bg-surface border border-line-soft cursor-default"
    >
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <div className="h-2.5 w-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: cat.color }} />
          <span className="text-sm font-medium text-ink">{cat.category}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={cn('flex items-center gap-0.5 text-[11px] font-semibold', isOver ? 'text-rose-400' : 'text-emerald-400')}>
            {isOver ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {isOver ? '−' : '+'}{fmt(Math.abs(cat.variance), true)}
          </span>
          <span className={cn('text-[11px] font-medium px-1.5 py-0.5 rounded-full', isOver ? 'bg-rose-400/10 text-rose-400' : 'bg-emerald-400/10 text-emerald-400')}>
            {cat.pctUsed}%
          </span>
        </div>
      </div>

      <div className="h-2 rounded-full bg-elevated overflow-hidden mb-2">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: isOver ? '#f43f5e' : cat.color }}
          initial={{ width: 0 }}
          animate={{ width: `${pctCapped}%` }}
          transition={{ delay: index * 0.05 + 0.5, duration: 0.7, ease: 'easeOut' }}
        />
      </div>

      <div className="flex justify-between text-[11px] text-faint">
        <span>Spent <span className="text-ink font-medium">{fmt(cat.spent, true)}</span></span>
        <span>of <span className="text-ink font-medium">{fmt(cat.budgeted, true)}</span> budget</span>
      </div>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Set budget modal
// ─────────────────────────────────────────────────────────────────────────────

function SetBudgetModal({ categories, onClose }: { categories: BudgetCategory[]; onClose: () => void }) {
  return (
    <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ scale: 0.95, opacity: 0, y: 16 }} animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 16 }} transition={{ type: 'spring', stiffness: 320, damping: 26 }}
        className="relative z-10 bg-elevated border border-line rounded-2xl p-6 w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-semibold text-ink">Set Monthly Budget</h2>
          <button onClick={onClose} className="text-faint hover:text-ink transition-colors"><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-3">
          {categories.map(cat => (
            <div key={cat.category} className="flex items-center gap-3">
              <div className="h-2 w-2 rounded-full flex-shrink-0" style={{ backgroundColor: cat.color }} />
              <label className="text-sm text-muted flex-1">{cat.category}</label>
              <input type="number" defaultValue={cat.budgeted}
                className="w-24 h-8 rounded-lg bg-surface border border-line text-sm text-ink px-2.5 outline-none focus:border-accent transition-colors text-right" />
            </div>
          ))}
          <div className="flex items-center gap-2 text-xs text-faint bg-surface rounded-xl px-3 py-2 border border-line-soft mt-2">
            <AlertCircle className="h-3.5 w-3.5 flex-shrink-0 text-amber-400" />
            Budgets reset monthly. Changes take effect next period.
          </div>
          <OriginButton fillClassName="bg-white/20"
            className="w-full h-10 rounded-xl bg-accent text-white text-sm font-semibold mt-1">
            Save Budget
          </OriginButton>
        </div>
      </motion.div>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main client
// ─────────────────────────────────────────────────────────────────────────────

export function BudgetClient({ initialData }: { initialData: BudgetDashboard }) {
  const [showModal, setShowModal] = useState(false)

  const overCount  = initialData.categories.filter(c => c.variance < 0).length
  const underCount = initialData.categories.filter(c => c.variance >= 0).length

  const kpis = [
    { label: 'Monthly Budget',    value: initialData.totalBudget,    icon: Target,       iconBg: 'bg-violet-400/10', iconColor: 'text-violet-400' },
    { label: 'Total Spent',       value: initialData.totalSpent,     icon: DollarSign,   iconBg: 'bg-sky-400/10',    iconColor: 'text-sky-400' },
    { label: 'Remaining',         value: Math.abs(initialData.totalRemaining), icon: initialData.totalRemaining >= 0 ? CheckCircle2 : AlertCircle,
      iconBg: initialData.totalRemaining >= 0 ? 'bg-emerald-400/10' : 'bg-rose-400/10',
      iconColor: initialData.totalRemaining >= 0 ? 'text-emerald-400' : 'text-rose-400',
      sub: initialData.totalRemaining < 0 ? 'Over budget' : 'Under budget' },
    { label: 'Budget Used',       value: initialData.pctUsed,        icon: Target,       iconBg: initialData.pctUsed > 100 ? 'bg-rose-400/10' : 'bg-amber-400/10',
      iconColor: initialData.pctUsed > 100 ? 'text-rose-400' : 'text-amber-400',
      isPercent: true },
  ]

  return (
    <div className="px-4 lg:px-8 py-6 max-w-[1400px] mx-auto space-y-6">

      {initialData.isDemo && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-3 px-4 py-3 rounded-xl bg-amber-400/8 border border-amber-400/20">
          <AlertCircle className="h-4 w-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-400/70">
            <span className="font-medium text-amber-300">Demo data · </span>
            Set real budgets and connect your expense data to track variance automatically.
          </p>
        </motion.div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-faint">
            <span className="text-emerald-400 font-medium">{underCount} categories under budget</span>
            {overCount > 0 && <> · <span className="text-rose-400 font-medium">{overCount} over budget</span></>}
          </p>
        </div>
        <OriginButton onClick={() => setShowModal(true)} fillClassName="bg-white/20"
          className="flex items-center gap-1.5 px-4 h-9 rounded-xl bg-accent text-white text-sm font-semibold">
          <Plus className="h-3.5 w-3.5" /> Set Budget
        </OriginButton>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((k, i) => <KPICard key={k.label} {...k} delay={i} />)}
      </div>

      {/* Chart */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, type: 'spring', stiffness: 240, damping: 24 }}
        className="bg-elevated rounded-2xl p-5 border border-line-soft">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-ink">Monthly Budget vs Spend</h3>
            <p className="text-xs text-faint mt-0.5">Red bars = over budget</p>
          </div>
          <div className="flex items-center gap-3">
            {[{ color: '#3d3d5c', label: 'Budget' }, { color: '#6366f1', label: 'Spent' }].map(b => (
              <div key={b.label} className="flex items-center gap-1.5 text-xs text-muted">
                <div className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: b.color }} />{b.label}
              </div>
            ))}
          </div>
        </div>
        <BudgetBarChart data={initialData.monthly} />
      </motion.div>

      {/* Category breakdown */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.38, type: 'spring', stiffness: 240, damping: 24 }}
        className="bg-elevated rounded-2xl p-5 border border-line-soft">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-ink">Budget by Category</h3>
            <p className="text-xs text-faint mt-0.5">Current month · resets monthly</p>
          </div>
          <div className="text-xs text-faint">
            Total: <span className="font-semibold text-ink">{fmt(initialData.totalBudget, true)}/mo</span>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {initialData.categories.map((cat, i) => (
            <CategoryRow key={cat.category} cat={cat} index={i} />
          ))}
        </div>
      </motion.div>

      <AnimatePresence>
        {showModal && <SetBudgetModal categories={initialData.categories} onClose={() => setShowModal(false)} />}
      </AnimatePresence>
    </div>
  )
}
