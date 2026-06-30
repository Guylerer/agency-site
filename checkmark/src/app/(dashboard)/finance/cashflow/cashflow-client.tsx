'use client'

import { useState, useRef, useId } from 'react'
import { motion } from 'framer-motion'
import {
  Wallet, Flame, Clock, TrendingUp, TrendingDown, AlertCircle,
  ArrowUpRight, ArrowDownRight,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { CashFlowDashboard, CashFlowPoint } from '@/app/actions/finance'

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

function KPICard({ label, value, sub, icon: Icon, iconBg, iconColor, delay, isRaw = false }: {
  label: string; value: number; sub?: string
  icon: React.ElementType; iconBg: string; iconColor: string; delay: number; isRaw?: boolean
}) {
  const display = isRaw ? `${value} mo` : fmt(value, true)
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
// Balance projection area chart with hover dots + tooltip
// ─────────────────────────────────────────────────────────────────────────────

function BalanceChart({ data }: { data: CashFlowPoint[] }) {
  const uid     = useId()
  const wrapRef = useRef<HTMLDivElement>(null)
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)

  if (data.length < 2) return null

  const W = 600, H = 200, PAD = { t: 10, b: 30, l: 56, r: 12 }
  const plotW = W - PAD.l - PAD.r
  const plotH = H - PAD.t - PAD.b

  const minBal = Math.min(...data.map(d => d.balance)) * 0.9
  const maxBal = Math.max(...data.map(d => d.balance)) * 1.1 || 1
  const range  = maxBal - minBal || 1

  const xPos = (i: number) => PAD.l + (i / (data.length - 1)) * plotW
  const yPos = (v: number) => PAD.t + plotH - ((v - minBal) / range) * plotH

  const linePath = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${xPos(i).toFixed(1)},${yPos(d.balance).toFixed(1)}`).join(' ')
  const areaPath = `${linePath} L${xPos(data.length - 1).toFixed(1)},${(PAD.t + plotH).toFixed(1)} L${PAD.l.toFixed(1)},${(PAD.t + plotH).toFixed(1)} Z`

  const yLabels = [0, 0.25, 0.5, 0.75, 1].map(pct => ({
    y: PAD.t + plotH * (1 - pct),
    label: fmt(minBal + range * pct, true).replace('$', ''),
  }))

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = wrapRef.current?.getBoundingClientRect()
    if (!rect) return
    const mouseX       = e.clientX - rect.left
    const plotStartPct = PAD.l / W
    const plotEndPct   = (W - PAD.r) / W
    const clamped      = Math.max(0, Math.min(1, (mouseX / rect.width - plotStartPct) / (plotEndPct - plotStartPct)))
    setHoveredIdx(Math.round(clamped * (data.length - 1)))
  }

  const hd     = hoveredIdx !== null ? data[hoveredIdx] : null
  const tipPct = hoveredIdx !== null ? (xPos(hoveredIdx) / W) * 100 : 0

  return (
    <div ref={wrapRef} className="relative" onMouseMove={handleMouseMove} onMouseLeave={() => setHoveredIdx(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" aria-label="Cash balance projection">
        <defs>
          <linearGradient id={`${uid}-grad`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor="#10b981" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
          <clipPath id={`${uid}-clip`}>
            <motion.rect x={PAD.l} y={0} height={H}
              initial={{ width: 0 }}
              animate={{ width: plotW + PAD.r }}
              transition={{ duration: 1.4, ease: [0.25, 0.46, 0.45, 0.94] }} />
          </clipPath>
        </defs>

        {yLabels.map(({ y, label }) => (
          <g key={label}>
            <line x1={PAD.l} y1={y} x2={W - PAD.r} y2={y} stroke="currentColor" strokeOpacity={0.06} strokeWidth={1} />
            <text x={PAD.l - 6} y={y + 4} textAnchor="end" fontSize={9} fill="currentColor" opacity={0.4}>{label}</text>
          </g>
        ))}

        {data.map((d, i) => {
          if (data.length > 8 && i % 2 !== 0) return null
          return (
            <text key={i} x={xPos(i)} y={H - 6} textAnchor="middle" fontSize={9} fill="currentColor"
              opacity={hoveredIdx === i ? 0.9 : 0.4} style={{ transition: 'opacity 100ms' }}>
              {d.label}
            </text>
          )
        })}

        <g clipPath={`url(#${uid}-clip)`}>
          <path d={areaPath} fill={`url(#${uid}-grad)`} />
          <path d={linePath} fill="none" stroke="#10b981" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        </g>

        {hoveredIdx !== null && (
          <line x1={xPos(hoveredIdx)} y1={PAD.t} x2={xPos(hoveredIdx)} y2={PAD.t + plotH}
            stroke="currentColor" strokeOpacity={0.2} strokeWidth={1} strokeDasharray="3 2" />
        )}

        {data.map((d, i) => (
          <motion.circle key={i}
            cx={xPos(i)} cy={yPos(d.balance)}
            fill="#10b981" stroke="var(--color-canvas,#0f0f14)" strokeWidth={1.5}
            initial={{ opacity: 0, scale: 0, r: 3 }}
            animate={{ opacity: hoveredIdx === null || hoveredIdx === i ? 1 : 0.3, scale: 1, r: hoveredIdx === i ? 5 : 3 }}
            transition={{ delay: 0.9 + i * 0.04, type: 'spring', stiffness: 400, damping: 20, r: { type: 'spring', stiffness: 600, damping: 30, delay: 0 } }}
          />
        ))}
      </svg>

      {hd && hoveredIdx !== null && (
        <div className="absolute bottom-8 pointer-events-none z-10"
          style={{ left: `${tipPct}%`, transform: tipPct > 72 ? 'translateX(-100%)' : tipPct < 22 ? 'translateX(0)' : 'translateX(-50%)' }}>
          <div className="bg-elevated border border-line rounded-xl px-3 py-2.5 shadow-xl min-w-[136px]">
            <p className="text-[11px] font-semibold text-ink mb-1.5">{hd.label}</p>
            <div className="space-y-1">
              <div className="flex justify-between gap-3">
                <span className="flex items-center gap-1 text-[11px] text-muted">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 flex-shrink-0" />Balance
                </span>
                <span className="text-[11px] font-bold text-emerald-400 tabular-nums">{fmt(hd.balance, true)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="flex items-center gap-1 text-[11px] text-muted">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-400 flex-shrink-0" />Inflow
                </span>
                <span className="text-[11px] font-semibold text-sky-400 tabular-nums">+{fmt(hd.inflow, true)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="flex items-center gap-1 text-[11px] text-muted">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-400 flex-shrink-0" />Outflow
                </span>
                <span className="text-[11px] font-semibold text-rose-400 tabular-nums">−{fmt(hd.outflow, true)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main client
// ─────────────────────────────────────────────────────────────────────────────

export function CashFlowClient({ initialData }: { initialData: CashFlowDashboard }) {
  const runwayMonths = initialData.runway
  const runwayColor  = runwayMonths > 12 ? 'text-emerald-400' : runwayMonths > 6 ? 'text-amber-400' : 'text-rose-400'

  return (
    <div className="px-4 lg:px-8 py-6 max-w-[1400px] mx-auto space-y-6">

      {initialData.isDemo && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-3 px-4 py-3 rounded-xl bg-amber-400/8 border border-amber-400/20">
          <AlertCircle className="h-4 w-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-400/70">
            <span className="font-medium text-amber-300">Demo data · </span>
            Connect your bank account via Plaid to track real cash flow automatically.
          </p>
        </motion.div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KPICard label="Current Balance"   value={initialData.currentBalance} icon={Wallet}     iconBg="bg-emerald-400/10" iconColor="text-emerald-400" delay={0} />
        <KPICard label="Monthly Burn Rate" value={initialData.burnRate}       icon={Flame}      iconBg="bg-rose-400/10"    iconColor="text-rose-400"    delay={1} />
        <KPICard label="Runway"            value={initialData.runway}         icon={Clock}      iconBg={runwayMonths > 6 ? 'bg-sky-400/10' : 'bg-rose-400/10'} iconColor={runwayMonths > 6 ? 'text-sky-400' : 'text-rose-400'} delay={2} isRaw sub={runwayMonths > 12 ? 'Healthy' : runwayMonths > 6 ? 'Moderate' : 'Warning'} />
        <KPICard label="Monthly Net Cash"  value={initialData.monthlyNet}    icon={initialData.monthlyNet >= 0 ? TrendingUp : TrendingDown} iconBg={initialData.monthlyNet >= 0 ? 'bg-violet-400/10' : 'bg-rose-400/10'} iconColor={initialData.monthlyNet >= 0 ? 'text-violet-400' : 'text-rose-400'} delay={3} />
      </div>

      {/* Balance projection chart */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.28, type: 'spring', stiffness: 240, damping: 24 }}
        className="bg-elevated rounded-2xl p-5 border border-line-soft">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-ink">90-Day Balance Projection</h3>
            <p className="text-xs text-faint mt-0.5">Weekly forecast based on current burn rate</p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <div className="h-1 w-4 rounded-full bg-emerald-400" />Projected balance
          </div>
        </div>
        <BalanceChart data={initialData.projection} />
      </motion.div>

      {/* Monthly breakdown */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.36, type: 'spring', stiffness: 240, damping: 24 }}
        className="bg-elevated rounded-2xl p-5 border border-line-soft">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-ink">Monthly Breakdown</h3>
          <p className="text-xs text-faint mt-0.5">Inflows vs outflows by month</p>
        </div>

        <div className="hidden sm:grid grid-cols-[1fr_100px_100px_100px] gap-3 px-4 mb-2">
          {['Month', 'Inflow', 'Outflow', 'Net'].map(h => (
            <span key={h} className="text-[11px] font-semibold uppercase tracking-wider text-faint">{h}</span>
          ))}
        </div>

        <div className="space-y-1">
          {initialData.monthly.map((m, i) => (
            <motion.div key={m.month}
              initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
              whileHover={{ scale: 1.01 }}
              transition={{ delay: i * 0.05 + 0.4, type: 'spring', stiffness: 300, damping: 24, scale: { duration: 0.15, ease: 'easeOut', delay: 0 } }}
              className="grid grid-cols-2 sm:grid-cols-[1fr_100px_100px_100px] gap-3 px-4 py-3 rounded-xl hover:bg-surface/60 transition-colors cursor-default">
              <span className="text-sm font-medium text-ink">{m.fullMonth}</span>
              <span className="text-sm font-semibold text-sky-400 tabular-nums hidden sm:block">+{fmt(m.inflow, true)}</span>
              <span className="text-sm font-semibold text-rose-400 tabular-nums hidden sm:block">−{fmt(m.outflow, true)}</span>
              <span className={cn('text-sm font-bold tabular-nums', m.net >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
                {m.net >= 0 ? '+' : '−'}{fmt(Math.abs(m.net), true)}
              </span>
              {/* Mobile: show all inline */}
              <div className="sm:hidden flex gap-3 text-xs text-faint col-span-1">
                <span className="text-sky-400">+{fmt(m.inflow, true)}</span>
                <span className="text-rose-400">−{fmt(m.outflow, true)}</span>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* Runway alert if low */}
      {runwayMonths <= 6 && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-3 px-4 py-4 rounded-xl bg-rose-400/8 border border-rose-400/20">
          <AlertCircle className="h-4 w-4 text-rose-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-rose-300">Runway Warning</p>
            <p className="text-xs text-rose-400/70 mt-0.5">
              At current burn rate your runway is {runwayMonths} months. Consider increasing revenue or reducing monthly expenses.
            </p>
          </div>
        </motion.div>
      )}
    </div>
  )
}
