'use client'

import { useState, useEffect, useRef, useId, useCallback, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  TrendingUp, TrendingDown, DollarSign, Users, CreditCard,
  BarChart2, ArrowUpRight, ArrowDownRight, Plus, X, ChevronDown,
  ShoppingBag, Repeat, Briefcase, Zap, Truck, MoreHorizontal,
  Receipt, PieChart, Activity, Building2, AlertCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { OriginButton } from '@/components/ui/origin-button'
import { getFinanceDashboard, addRevenueEntry, addExpenseEntry } from '@/app/actions/finance'
import type { FinanceDashboard, PeriodKey, Transaction, ExpenseCategory, SubscriptionPlan, MonthPoint } from '@/app/actions/finance'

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
  return new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

// ─────────────────────────────────────────────────────────────────────────────
// Animated number counter
// ─────────────────────────────────────────────────────────────────────────────

function useCounter(target: number, delay = 0): number {
  const [val, setVal] = useState(0)
  const raf = useRef<number>(0)
  useEffect(() => {
    let start: number | null = null
    const duration = 1000
    const t = setTimeout(() => {
      const step = (ts: number) => {
        if (!start) start = ts
        const progress = Math.min((ts - start) / duration, 1)
        const eased = 1 - Math.pow(1 - progress, 3)
        setVal(Math.round(eased * target))
        if (progress < 1) raf.current = requestAnimationFrame(step)
      }
      raf.current = requestAnimationFrame(step)
    }, delay)
    return () => { clearTimeout(t); cancelAnimationFrame(raf.current) }
  }, [target, delay])
  return val
}

// ─────────────────────────────────────────────────────────────────────────────
// Trend badge
// ─────────────────────────────────────────────────────────────────────────────

function TrendBadge({ pct, inverse = false }: { pct: number; inverse?: boolean }) {
  const positive = inverse ? pct < 0 : pct > 0
  const Icon = pct >= 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cn(
      'inline-flex items-center gap-0.5 text-[11px] font-semibold',
      positive ? 'text-emerald-400' : 'text-rose-400',
    )}>
      <Icon className="h-3 w-3" />
      {Math.abs(pct)}%
    </span>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// KPI Card
// ─────────────────────────────────────────────────────────────────────────────

interface KPICardProps {
  label: string
  value: number
  prefix?: string
  suffix?: string
  trend?: number
  trendInverse?: boolean
  icon: React.ElementType
  iconColor: string
  iconBg: string
  format?: 'currency' | 'number' | 'pct'
  delay: number
}

function KPICard({ label, value, trend, trendInverse, icon: Icon, iconColor, iconBg, format = 'currency', delay }: KPICardProps) {
  const counter = useCounter(value, delay * 80)
  const displayed = format === 'currency' ? fmt(counter, true) : format === 'pct' ? `${counter}%` : counter.toLocaleString()

  return (
    <motion.div
      initial={{ y: 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      whileHover={{ scale: 1.02 }}
      transition={{ delay: delay * 0.08, type: 'spring', stiffness: 260, damping: 22, scale: { duration: 0.15, ease: 'easeOut', delay: 0 } }}
      className="bg-elevated rounded-2xl overflow-hidden border border-line-soft cursor-default"
    >
      <div className="p-5 flex flex-col gap-4">
        <div className="flex items-start justify-between">
          <div className={cn('h-9 w-9 rounded-xl flex items-center justify-center', iconBg)}>
            <Icon className={cn('h-4 w-4', iconColor)} />
          </div>
          {trend !== undefined && <TrendBadge pct={trend} inverse={trendInverse} />}
        </div>
        <div>
          <p className="text-2xl font-bold text-ink tracking-tight">{displayed}</p>
          <p className="text-[13px] text-faint mt-0.5">{label}</p>
        </div>
      </div>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Area chart (Revenue vs Expenses) — interactive hover with tooltip
// ─────────────────────────────────────────────────────────────────────────────

function AreaChart({ data }: { data: MonthPoint[] }) {
  const uid = useId()
  const wrapRef = useRef<HTMLDivElement>(null)
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)

  if (data.length < 2) return null

  const W = 600, H = 180, PAD = { t: 10, b: 30, l: 48, r: 12 }
  const plotW = W - PAD.l - PAD.r
  const plotH = H - PAD.t - PAD.b

  const maxVal = Math.max(...data.flatMap(d => [d.revenue, d.expenses])) * 1.15 || 1

  const xPos = (i: number) => PAD.l + (i / (data.length - 1)) * plotW
  const yPos = (v: number) => PAD.t + plotH - (v / maxVal) * plotH

  const linePath = (key: 'revenue' | 'expenses') =>
    data.map((d, i) => `${i === 0 ? 'M' : 'L'}${xPos(i).toFixed(1)},${yPos(d[key]).toFixed(1)}`).join(' ')

  const areaPath = (key: 'revenue' | 'expenses') => {
    const line = linePath(key)
    const bL = PAD.l, bR = xPos(data.length - 1), bY = (PAD.t + plotH).toFixed(1)
    return `${line} L${bR.toFixed(1)},${bY} L${bL.toFixed(1)},${bY} Z`
  }

  const yLabels = [0, 0.25, 0.5, 0.75, 1].map(pct => ({
    y: PAD.t + plotH * (1 - pct),
    label: fmt(maxVal * pct, true).replace('$', ''),
  }))

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = wrapRef.current?.getBoundingClientRect()
    if (!rect) return
    const mouseX = e.clientX - rect.left
    // Map screen x → SVG plot x (accounting for left padding)
    const plotStartPct = PAD.l / W
    const plotEndPct   = (W - PAD.r) / W
    const clampedPct   = Math.max(0, Math.min(1, (mouseX / rect.width - plotStartPct) / (plotEndPct - plotStartPct)))
    setHoveredIdx(Math.round(clampedPct * (data.length - 1)))
  }

  const hd = hoveredIdx !== null ? data[hoveredIdx] : null
  const tipPct = hoveredIdx !== null ? (xPos(hoveredIdx) / W) * 100 : 0

  return (
    <div
      ref={wrapRef}
      className="relative"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHoveredIdx(null)}
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Revenue vs expenses chart">
        <defs>
          <linearGradient id={`${uid}-rev-grad`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor="#ec4899" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#ec4899" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${uid}-exp-grad`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor="#f97316" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
          </linearGradient>
          <clipPath id={`${uid}-clip`}>
            <motion.rect
              x={PAD.l} y={0} height={H}
              initial={{ width: 0 }}
              animate={{ width: plotW + PAD.r }}
              transition={{ duration: 1.4, ease: [0.25, 0.46, 0.45, 0.94] }}
            />
          </clipPath>
        </defs>

        {/* Grid lines */}
        {yLabels.map(({ y, label }) => (
          <g key={label}>
            <line x1={PAD.l} y1={y} x2={W - PAD.r} y2={y} stroke="currentColor" strokeOpacity={0.06} strokeWidth={1} />
            <text x={PAD.l - 6} y={y + 4} textAnchor="end" fontSize={9} fill="currentColor" opacity={0.4}>{label}</text>
          </g>
        ))}

        {/* X-axis labels */}
        {data.map((d, i) => {
          if (data.length > 6 && i % 2 !== 0) return null
          return (
            <text key={i} x={xPos(i)} y={H - 6} textAnchor="middle" fontSize={9} fill="currentColor"
              opacity={hoveredIdx === i ? 0.9 : 0.4}
              style={{ transition: 'opacity 100ms' }}
            >
              {d.month}
            </text>
          )
        })}

        {/* Chart paths (clipped for reveal animation) */}
        <g clipPath={`url(#${uid}-clip)`}>
          <path d={areaPath('revenue')}  fill={`url(#${uid}-rev-grad)`} />
          <path d={linePath('revenue')}  fill="none" stroke="#ec4899" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          <path d={areaPath('expenses')} fill={`url(#${uid}-exp-grad)`} />
          <path d={linePath('expenses')} fill="none" stroke="#f97316" strokeWidth={1.5} strokeDasharray="4 3" strokeLinejoin="round" strokeLinecap="round" />
        </g>

        {/* Crosshair */}
        {hoveredIdx !== null && (
          <line
            x1={xPos(hoveredIdx)} y1={PAD.t} x2={xPos(hoveredIdx)} y2={PAD.t + plotH}
            stroke="currentColor" strokeOpacity={0.2} strokeWidth={1} strokeDasharray="3 2"
          />
        )}

        {/* Revenue dots */}
        {data.map((d, i) => (
          <motion.circle
            key={`rev-${i}`}
            cx={xPos(i)} cy={yPos(d.revenue)}
            fill="#ec4899" stroke="var(--color-canvas, #0f0f14)" strokeWidth={1.5}
            initial={{ opacity: 0, scale: 0, r: 3 }}
            animate={{
              opacity: hoveredIdx === null || hoveredIdx === i ? 1 : 0.35,
              scale: 1,
              r: hoveredIdx === i ? 5 : 3,
            }}
            transition={{
              delay: 0.8 + i * 0.05,
              type: 'spring', stiffness: 400, damping: 20,
              r: { type: 'spring', stiffness: 600, damping: 30, delay: 0 },
            }}
          />
        ))}

        {/* Expense dots */}
        {data.map((d, i) => (
          <motion.circle
            key={`exp-${i}`}
            cx={xPos(i)} cy={yPos(d.expenses)}
            fill="#f97316" stroke="var(--color-canvas, #0f0f14)" strokeWidth={1.5}
            initial={{ opacity: 0, scale: 0, r: 2.5 }}
            animate={{
              opacity: hoveredIdx === null || hoveredIdx === i ? 0.85 : 0.25,
              scale: 1,
              r: hoveredIdx === i ? 4 : 2.5,
            }}
            transition={{
              delay: 0.9 + i * 0.05,
              type: 'spring', stiffness: 400, damping: 20,
              r: { type: 'spring', stiffness: 600, damping: 30, delay: 0 },
            }}
          />
        ))}
      </svg>

      {/* Hover tooltip */}
      {hd && hoveredIdx !== null && (
        <div
          className="absolute bottom-8 pointer-events-none z-10"
          style={{
            left: `${tipPct}%`,
            transform: tipPct > 72 ? 'translateX(-100%)' : tipPct < 22 ? 'translateX(0)' : 'translateX(-50%)',
          }}
        >
          <div className="bg-elevated border border-line rounded-xl px-3 py-2.5 shadow-xl min-w-[128px]">
            <p className="text-[11px] font-semibold text-ink mb-1.5">{hd.fullMonth}</p>
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1 text-[11px] text-muted">
                  <span className="h-1.5 w-1.5 rounded-full bg-pink-400 flex-shrink-0" />
                  Revenue
                </span>
                <span className="text-[11px] font-semibold text-pink-400 tabular-nums">{fmt(hd.revenue, true)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1 text-[11px] text-muted">
                  <span className="h-1.5 w-1.5 rounded-full bg-orange-400 flex-shrink-0" />
                  Expenses
                </span>
                <span className="text-[11px] font-semibold text-orange-400 tabular-nums">{fmt(hd.expenses, true)}</span>
              </div>
              <div className="flex items-center justify-between gap-3 pt-1 mt-1 border-t border-line-soft">
                <span className="text-[11px] text-muted">Profit</span>
                <span className={cn('text-[11px] font-bold tabular-nums', hd.profit >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
                  {hd.profit >= 0 ? '+' : ''}{fmt(hd.profit, true)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Donut chart (Expense breakdown)
// ─────────────────────────────────────────────────────────────────────────────

function DonutChart({ data }: { data: ExpenseCategory[] }) {
  const uid = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const [mousePos, setMousePos]     = useState<{ x: number; y: number } | null>(null)

  const cx = 80, cy = 80
  const innerR = 38   // inner radius of the ring hole
  const outerR = 72   // outer radius of the ring

  const total = data.reduce((s, d) => s + d.amount, 0)

  let cumFrac = 0
  const segments = data.map(d => {
    const fraction  = total > 0 ? d.amount / total : 0
    const startFrac = cumFrac
    const endFrac   = cumFrac + fraction
    cumFrac = endFrac
    return { ...d, fraction, startFrac, endFrac }
  })

  // Filled annular sector: outer arc CW → line to inner → inner arc CCW → close.
  // Small angular gap between segments so they look visually separated.
  function sectorPath(startFrac: number, endFrac: number, oR = outerR) {
    const GAP = 0.013   // ≈ 0.75° gap on each side in radians
    const a0  = startFrac * 2 * Math.PI - Math.PI / 2 + GAP
    const a1  = endFrac   * 2 * Math.PI - Math.PI / 2 - GAP
    const arc = (endFrac - startFrac) * 2 * Math.PI - 2 * GAP
    const lg  = arc > Math.PI ? 1 : 0
    const ox1 = cx + oR    * Math.cos(a0), oy1 = cy + oR    * Math.sin(a0)
    const ox2 = cx + oR    * Math.cos(a1), oy2 = cy + oR    * Math.sin(a1)
    const ix1 = cx + innerR * Math.cos(a0), iy1 = cy + innerR * Math.sin(a0)
    const ix2 = cx + innerR * Math.cos(a1), iy2 = cy + innerR * Math.sin(a1)
    return `M${ox1} ${oy1} A${oR} ${oR} 0 ${lg} 1 ${ox2} ${oy2} L${ix2} ${iy2} A${innerR} ${innerR} 0 ${lg} 0 ${ix1} ${iy1}Z`
  }

  // Hit area: same shape but NO gap (full angular span, slightly padded)
  function hitPath(startFrac: number, endFrac: number) {
    const a0 = startFrac * 2 * Math.PI - Math.PI / 2
    const a1 = endFrac   * 2 * Math.PI - Math.PI / 2
    const lg = (endFrac - startFrac) > 0.5 ? 1 : 0
    const oR = outerR + 2, iR = innerR - 2
    const ox1 = cx + oR * Math.cos(a0), oy1 = cy + oR * Math.sin(a0)
    const ox2 = cx + oR * Math.cos(a1), oy2 = cy + oR * Math.sin(a1)
    const ix1 = cx + iR * Math.cos(a0), iy1 = cy + iR * Math.sin(a0)
    const ix2 = cx + iR * Math.cos(a1), iy2 = cy + iR * Math.sin(a1)
    return `M${ox1} ${oy1} A${oR} ${oR} 0 ${lg} 1 ${ox2} ${oy2} L${ix2} ${iy2} A${iR} ${iR} 0 ${lg} 0 ${ix1} ${iy1}Z`
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top })
  }

  const hovered   = hoveredIdx !== null ? segments[hoveredIdx] : null
  const tipOnLeft = (mousePos?.x ?? 0) > 72

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        ref={containerRef}
        className="relative"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => { setHoveredIdx(null); setMousePos(null) }}
      >
        {/* Whole SVG scales in once on mount — no per-segment stroke animation */}
        <motion.svg
          viewBox="0 0 160 160"
          className="w-36 h-36"
          initial={{ opacity: 0, scale: 0.82 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, type: 'spring', stiffness: 280, damping: 26, delay: 0.15 }}
          style={{ transformOrigin: 'center' }}
        >
          <defs>
            <filter id={`${uid}-glow`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="1.5" result="blur" />
              <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
            </filter>
          </defs>

          {/* Filled annular segments — zero stroke issues, perfect rings */}
          {segments.map((seg, i) => (
            <path
              key={seg.category}
              d={sectorPath(seg.startFrac, seg.endFrac, hoveredIdx === i ? outerR + 4 : outerR)}
              fill={seg.color}
              stroke="none"
              opacity={hoveredIdx !== null && hoveredIdx !== i ? 0.4 : 1}
              style={{
                filter: `url(#${uid}-glow)`,
                pointerEvents: 'none',
                transition: 'opacity 0.15s ease-out',
              }}
            />
          ))}

          {/* Invisible hit areas — no gap, full angular span */}
          {segments.map((seg, i) => (
            <path
              key={`hit-${i}`}
              d={hitPath(seg.startFrac, seg.endFrac)}
              fill="transparent"
              stroke="none"
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoveredIdx(i)}
            />
          ))}
        </motion.svg>

        {/* Center label */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <p className="text-[11px] text-faint">Total</p>
          <p className="text-sm font-bold text-ink">{fmt(total, true)}</p>
        </div>

        {/* Floating tooltip */}
        <AnimatePresence>
          {hovered && mousePos && (
            <motion.div
              key={hovered.category}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.12 }}
              className="absolute pointer-events-none z-20"
              style={{
                left: mousePos.x,
                top: mousePos.y,
                transform: tipOnLeft
                  ? 'translate(calc(-100% - 10px), -50%)'
                  : 'translate(10px, -50%)',
              }}
            >
              <div className="bg-elevated border border-line rounded-xl px-3 py-2.5 shadow-xl min-w-[118px]">
                <div className="flex items-center gap-1.5 mb-1.5">
                  <span className="h-2 w-2 rounded-full flex-shrink-0" style={{ backgroundColor: hovered.color }} />
                  <p className="text-[11px] font-semibold text-ink">{hovered.category}</p>
                </div>
                <p className="text-sm font-bold text-ink tabular-nums">{fmt(hovered.amount, true)}</p>
                <p className="text-[10px] text-faint mt-0.5">{hovered.pct}% of expenses</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Legend */}
      <div className="w-full space-y-0.5">
        {data.slice(0, 5).map((d, i) => (
          <motion.div
            key={d.category}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: hoveredIdx !== null && hoveredIdx !== i ? 0.35 : 1, x: 0 }}
            transition={{ delay: i * 0.08 + 0.4, opacity: { delay: 0, duration: 0.15 } }}
            className={cn(
              'flex items-center gap-2 rounded-lg px-1.5 py-1 transition-colors',
              hoveredIdx === i ? 'bg-surface' : '',
            )}
          >
            <div
              className="h-2 w-2 rounded-full flex-shrink-0 transition-transform duration-150"
              style={{ backgroundColor: d.color, transform: hoveredIdx === i ? 'scale(1.5)' : 'scale(1)' }}
            />
            <span className="text-[12px] text-muted flex-1 truncate">{d.category}</span>
            <span className={cn('text-[12px] font-medium tabular-nums', hoveredIdx === i ? 'text-ink' : 'text-muted')}>
              {d.pct}%
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Subscription plan bar
// ─────────────────────────────────────────────────────────────────────────────

function PlanBar({ plan, maxMrr, index }: { plan: SubscriptionPlan; maxMrr: number; index: number }) {
  const pct = maxMrr > 0 ? (plan.mrr / maxMrr) * 100 : 0
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ scale: 1.015 }}
      transition={{ delay: index * 0.08 + 0.2, type: 'spring', stiffness: 260, damping: 22, scale: { duration: 0.15, ease: 'easeOut', delay: 0 } }}
      className="space-y-1.5 overflow-hidden cursor-default"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 rounded-full" style={{ backgroundColor: plan.color }} />
          <span className="text-sm font-medium text-ink">{plan.name}</span>
          <span className="text-xs text-faint">{plan.subscriber_count} subs</span>
        </div>
        <span className="text-sm font-semibold text-ink">{fmt(plan.mrr, true)}<span className="text-faint font-normal">/mo</span></span>
      </div>
      <div className="h-2 rounded-full bg-surface overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: plan.color }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ delay: index * 0.08 + 0.4, duration: 0.7, ease: 'easeOut' }}
        />
      </div>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Metric tile (small metrics in a grid)
// ─────────────────────────────────────────────────────────────────────────────

function MetricTile({ label, value, description, index }: { label: string; value: string; description: string; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ scale: 1.03 }}
      transition={{ delay: index * 0.06 + 0.3, type: 'spring', stiffness: 300, damping: 24, scale: { duration: 0.15, ease: 'easeOut', delay: 0 } }}
      className="bg-surface rounded-xl p-4 border border-line-soft overflow-hidden cursor-default"
    >
      <p className="text-lg font-bold text-ink">{value}</p>
      <p className="text-xs font-semibold text-muted mt-0.5">{label}</p>
      <p className="text-[11px] text-faint mt-1 leading-relaxed">{description}</p>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Transaction row
// ─────────────────────────────────────────────────────────────────────────────

const CAT_ICONS: Record<string, React.ElementType> = {
  subscription: Repeat, product: ShoppingBag, service: Briefcase,
  payroll: Users, marketing: Zap, software: Activity, fulfillment: Truck,
  cogs: Building2, rent: Building2, other: MoreHorizontal,
}

const CAT_COLORS: Record<string, string> = {
  subscription: 'text-violet-400 bg-violet-400/10',
  product:      'text-sky-400 bg-sky-400/10',
  service:      'text-blue-400 bg-blue-400/10',
  payroll:      'text-indigo-400 bg-indigo-400/10',
  marketing:    'text-pink-400 bg-pink-400/10',
  software:     'text-emerald-400 bg-emerald-400/10',
  fulfillment:  'text-amber-400 bg-amber-400/10',
  cogs:         'text-orange-400 bg-orange-400/10',
  rent:         'text-slate-400 bg-slate-400/10',
  other:        'text-faint bg-surface',
}

function TransactionRow({ tx, index }: { tx: Transaction; index: number }) {
  const Icon = CAT_ICONS[tx.category] ?? Receipt
  const colorCls = CAT_COLORS[tx.category] ?? 'text-faint bg-surface'
  const isRevenue = tx.type === 'revenue'

  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 + 0.2, type: 'spring', stiffness: 300, damping: 24 }}
      className="group overflow-hidden border-b border-line-soft last:border-0 hover:bg-elevated/20 transition-colors"
    >
      <div className="flex items-center gap-3 py-3 group-hover:scale-[1.015] transition-transform duration-150 ease-out">
        <div className={cn('h-8 w-8 rounded-xl flex items-center justify-center flex-shrink-0', colorCls)}>
          <Icon className="h-3.5 w-3.5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-ink truncate">{tx.description}</p>
          <p className="text-xs text-faint">
            {fmtDate(tx.date)}
            {tx.vendor ? ` · ${tx.vendor}` : ''}
          </p>
        </div>
        <div className={cn('text-sm font-semibold tabular-nums', isRevenue ? 'text-emerald-400' : 'text-rose-400')}>
          {isRevenue ? '+' : '−'}{fmt(tx.amount, true)}
        </div>
      </div>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Add Revenue/Expense modal
// ─────────────────────────────────────────────────────────────────────────────

const REV_CATEGORIES  = ['subscription', 'product', 'service', 'consulting', 'other']
const EXP_CATEGORIES  = ['payroll', 'marketing', 'software', 'cogs', 'fulfillment', 'rent', 'other']

function AddEntryModal({
  type, onClose, onSaved,
}: { type: 'revenue' | 'expense'; onClose: () => void; onSaved: () => void }) {
  const today = new Date().toISOString().split('T')[0]
  const [date, setDate]    = useState(today)
  const [amount, setAmount] = useState('')
  const [cat, setCat]      = useState(type === 'revenue' ? 'subscription' : 'payroll')
  const [desc, setDesc]    = useState('')
  const [extra, setExtra]  = useState('')
  const [loading, setLoading] = useState(false)
  const [err, setErr]      = useState('')

  const cats = type === 'revenue' ? REV_CATEGORIES : EXP_CATEGORIES
  const extraLabel = type === 'revenue' ? 'Customer name (optional)' : 'Vendor (optional)'

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const n = parseFloat(amount)
    if (!n || n <= 0) { setErr('Enter a valid amount'); return }
    setLoading(true)
    const res = type === 'revenue'
      ? await addRevenueEntry({ date, amount: n, category: cat, description: desc, customer_name: extra || undefined })
      : await addExpenseEntry({ date, amount: n, category: cat, description: desc, vendor: extra || undefined })
    setLoading(false)
    if (res.error) { setErr(res.error); return }
    onSaved()
  }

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
          <h2 className="text-base font-semibold text-ink">
            Add {type === 'revenue' ? 'Revenue' : 'Expense'}
          </h2>
          <button onClick={onClose} className="text-faint hover:text-ink transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-faint mb-1.5 block">Date</label>
              <input type="date" value={date} onChange={e => setDate(e.target.value)} required
                className="w-full h-9 rounded-xl bg-surface border border-line text-sm text-ink px-3 outline-none focus:border-accent transition-colors" />
            </div>
            <div>
              <label className="text-xs text-faint mb-1.5 block">Amount ($)</label>
              <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" step="0.01" min="0" required
                className="w-full h-9 rounded-xl bg-surface border border-line text-sm text-ink px-3 outline-none focus:border-accent transition-colors" />
            </div>
          </div>

          <div>
            <label className="text-xs text-faint mb-1.5 block">Category</label>
            <div className="flex flex-wrap gap-1.5">
              {cats.map(c => (
                <button key={c} type="button" onClick={() => setCat(c)}
                  className={cn('px-2.5 py-1 rounded-lg text-xs font-medium transition-colors capitalize',
                    cat === c ? 'bg-accent/20 text-accent border border-accent/30' : 'bg-surface border border-line text-muted hover:text-ink')}>
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs text-faint mb-1.5 block">Description</label>
            <input value={desc} onChange={e => setDesc(e.target.value)} placeholder="What is this?" required
              className="w-full h-9 rounded-xl bg-surface border border-line text-sm text-ink px-3 outline-none focus:border-accent transition-colors" />
          </div>

          <div>
            <label className="text-xs text-faint mb-1.5 block">{extraLabel}</label>
            <input value={extra} onChange={e => setExtra(e.target.value)} placeholder={type === 'revenue' ? 'Acme Corp.' : 'Stripe, AWS…'}
              className="w-full h-9 rounded-xl bg-surface border border-line text-sm text-ink px-3 outline-none focus:border-accent transition-colors" />
          </div>

          {err && (
            <div className="flex items-center gap-2 text-rose-400 text-xs">
              <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
              {err}
            </div>
          )}

          <button type="submit" disabled={loading}
            className="w-full h-10 rounded-xl bg-accent text-white text-sm font-semibold disabled:opacity-50 transition-opacity">
            {loading ? 'Saving…' : `Add ${type === 'revenue' ? 'Revenue' : 'Expense'}`}
          </button>
        </form>
      </motion.div>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Period selector
// ─────────────────────────────────────────────────────────────────────────────

const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: '30d', label: '30 Days' },
  { key: '90d', label: '90 Days' },
  { key: '6m',  label: '6 Months' },
  { key: '12m', label: '12 Months' },
  { key: 'ytd', label: 'YTD' },
]

// ─────────────────────────────────────────────────────────────────────────────
// Main client component
// ─────────────────────────────────────────────────────────────────────────────

export function FinanceClient({ initialData }: { initialData: FinanceDashboard }) {
  const [data, setData]           = useState(initialData)
  const [period, setPeriod]       = useState<PeriodKey>(initialData.period)
  const [loadingPeriod, setLoadingPeriod] = useState(false)
  const [modal, setModal]         = useState<'revenue' | 'expense' | null>(null)
  const [showAllTx, setShowAllTx] = useState(false)

  const TX_PREVIEW = 4

  const maxPlanMrr = useMemo(() => Math.max(...data.plans.map(p => p.mrr), 1), [data.plans])

  const switchPeriod = useCallback(async (p: PeriodKey) => {
    if (p === period) return
    setPeriod(p)
    setLoadingPeriod(true)
    try {
      const next = await getFinanceDashboard(p)
      setData(next)
    } finally {
      setLoadingPeriod(false)
    }
  }, [period])

  const onSaved = useCallback(async () => {
    setModal(null)
    const next = await getFinanceDashboard(period)
    setData(next)
  }, [period])

  const kpis = useMemo(() => [
    {
      label: 'Total Revenue',
      value: data.totalRevenue,
      trend: data.revenueTrend,
      icon: DollarSign,
      iconBg: 'bg-emerald-400/10',
      iconColor: 'text-emerald-400',
    },
    {
      label: 'Net Profit',
      value: data.netProfit,
      trend: data.profitTrend,
      icon: TrendingUp,
      iconBg: data.netProfit >= 0 ? 'bg-sky-400/10' : 'bg-rose-400/10',
      iconColor: data.netProfit >= 0 ? 'text-sky-400' : 'text-rose-400',
    },
    {
      label: 'Monthly Recurring Revenue',
      value: data.mrr,
      trend: data.mrrTrend,
      icon: CreditCard,
      iconBg: 'bg-violet-400/10',
      iconColor: 'text-violet-400',
    },
    {
      label: 'Active Subscribers',
      value: data.totalSubscribers,
      trend: data.subscriberTrend,
      icon: Users,
      iconBg: 'bg-pink-400/10',
      iconColor: 'text-pink-400',
      format: 'number' as const,
    },
  ], [data])

  const metrics = useMemo(() => [
    { label: 'ARR',          value: fmt(data.arr, true),            description: 'Annual Recurring Revenue' },
    { label: 'ARPU',         value: fmt(data.arpu),                 description: 'Avg revenue per subscriber/mo' },
    { label: 'LTV',          value: fmt(data.ltv, true),            description: 'Lifetime value at current churn' },
    { label: 'CAC',          value: fmt(data.cac),                  description: 'Customer acquisition cost' },
    { label: 'Gross Margin', value: `${data.grossMargin}%`,         description: 'Revenue minus cost of goods' },
    { label: 'Churn Rate',   value: `${data.churnRate}%`,           description: 'Monthly subscriber churn' },
  ], [data])

  return (
    <div className="px-4 lg:px-8 py-6 max-w-[1400px] mx-auto space-y-6">

      {/* Demo banner */}
      {data.isDemo && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-3 px-4 py-3 rounded-xl bg-amber-400/8 border border-amber-400/20"
        >
          <AlertCircle className="h-4 w-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-amber-300">Demo data</p>
            <p className="text-xs text-amber-400/70 mt-0.5">
              Connect your finance tables to see real data. Use <code className="text-amber-300 bg-amber-400/10 px-1 rounded">finance_revenue</code>, <code className="text-amber-300 bg-amber-400/10 px-1 rounded">finance_expenses</code>, and <code className="text-amber-300 bg-amber-400/10 px-1 rounded">finance_plans</code> in Supabase. Start adding entries below.
            </p>
          </div>
        </motion.div>
      )}

      {/* Period selector + actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-elevated rounded-xl p-1 border border-line-soft">
          {PERIODS.map(p => (
            <button
              key={p.key}
              onClick={() => switchPeriod(p.key)}
              className="relative px-3 py-1.5 text-xs font-medium rounded-lg transition-colors"
            >
              {period === p.key && (
                <motion.div
                  layoutId="period-pill"
                  className="absolute inset-0 rounded-lg bg-accent/20"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span className={cn('relative z-10', period === p.key ? 'text-accent' : 'text-muted hover:text-ink')}>
                {p.label}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <OriginButton
            onClick={() => setModal('expense')}
            fillClassName="bg-black/30"
            className="flex items-center gap-1.5 px-3 h-9 rounded-xl bg-elevated border border-line text-sm font-medium text-muted"
          >
            <Plus className="h-3.5 w-3.5" />
            Expense
          </OriginButton>
          <OriginButton
            onClick={() => setModal('revenue')}
            fillClassName="bg-white/20"
            className="flex items-center gap-1.5 px-3 h-9 rounded-xl bg-accent text-white text-sm font-semibold"
          >
            <Plus className="h-3.5 w-3.5" />
            Revenue
          </OriginButton>
        </div>
      </div>

      {/* KPI cards */}
      <div className={cn('grid grid-cols-2 lg:grid-cols-4 gap-3 transition-opacity duration-300', loadingPeriod && 'opacity-50 pointer-events-none')}>
        {kpis.map((kpi, i) => (
          <KPICard
            key={kpi.label}
            label={kpi.label}
            value={kpi.value}
            trend={kpi.trend}
            icon={kpi.icon}
            iconBg={kpi.iconBg}
            iconColor={kpi.iconColor}
            format={kpi.format ?? 'currency'}
            delay={i}
          />
        ))}
      </div>

      {/* Revenue chart + Expense donut */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_260px] gap-4">
        {/* Revenue vs Expenses area chart */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, type: 'spring', stiffness: 240, damping: 24 }}
          className="bg-elevated rounded-2xl p-5 border border-line-soft"
        >
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-ink">Revenue vs Expenses</h3>
              <p className="text-xs text-faint mt-0.5">Monthly comparison</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs text-muted">
                <div className="h-1 w-4 rounded-full bg-pink-400" />
                Revenue
              </div>
              <div className="flex items-center gap-1.5 text-xs text-muted">
                <div className="h-0.5 w-4 rounded-full bg-orange-400 border-dashed" />
                Expenses
              </div>
            </div>
          </div>
          <AreaChart data={data.monthlyData} />
        </motion.div>

        {/* Expense donut */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, type: 'spring', stiffness: 240, damping: 24 }}
          className="bg-elevated rounded-2xl p-5 border border-line-soft"
        >
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-ink">Expense Breakdown</h3>
            <p className="text-xs text-faint mt-0.5">By category</p>
          </div>
          <DonutChart data={data.expenseBreakdown} />
        </motion.div>
      </div>

      {/* Subscription plans + Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-4">
        {/* Plans */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, type: 'spring', stiffness: 240, damping: 24 }}
          className="bg-elevated rounded-2xl p-5 border border-line-soft"
        >
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-sm font-semibold text-ink">Subscription Plans</h3>
              <p className="text-xs text-faint mt-0.5">{data.totalSubscribers} active subscribers · {fmt(data.mrr, true)}/mo MRR</p>
            </div>
            <div className="h-8 w-8 rounded-xl bg-violet-400/10 flex items-center justify-center">
              <PieChart className="h-4 w-4 text-violet-400" />
            </div>
          </div>
          {data.plans.length > 0 ? (
            <div className="space-y-4">
              {data.plans.map((plan, i) => (
                <PlanBar key={plan.id} plan={plan} maxMrr={maxPlanMrr} index={i} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-faint text-center py-6">No subscription plans configured yet</p>
          )}
        </motion.div>

        {/* Key metrics grid */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45, type: 'spring', stiffness: 240, damping: 24 }}
          className="bg-elevated rounded-2xl p-5 border border-line-soft"
        >
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-ink">Key Metrics</h3>
            <p className="text-xs text-faint mt-0.5">Business health indicators</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {metrics.map((m, i) => (
              <MetricTile key={m.label} label={m.label} value={m.value} description={m.description} index={i} />
            ))}
          </div>
        </motion.div>
      </div>

      {/* Summary stats bar */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5, type: 'spring', stiffness: 240, damping: 24 }}
        className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-line-soft rounded-2xl overflow-hidden border border-line-soft"
      >
        {[
          { label: 'Total Revenue',  value: fmt(data.totalRevenue),  color: 'text-emerald-400' },
          { label: 'Total Expenses', value: fmt(data.totalExpenses), color: 'text-rose-400' },
          { label: 'Net Profit',     value: fmt(data.netProfit),     color: data.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400' },
          { label: 'Profit Margin',  value: `${data.profitMargin}%`, color: data.profitMargin >= 0 ? 'text-sky-400' : 'text-rose-400' },
        ].map(s => (
          <div key={s.label} className="bg-elevated px-5 py-4">
            <p className="text-xs text-faint">{s.label}</p>
            <p className={cn('text-lg font-bold mt-0.5 tabular-nums', s.color)}>{s.value}</p>
          </div>
        ))}
      </motion.div>

      {/* Recent transactions */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.55, type: 'spring', stiffness: 240, damping: 24 }}
        className="bg-elevated rounded-2xl p-5 border border-line-soft"
      >
        <div className="flex items-center justify-between mb-1">
          <div>
            <h3 className="text-sm font-semibold text-ink">Recent Transactions</h3>
            <p className="text-xs text-faint mt-0.5">Latest income &amp; expenses</p>
          </div>
          <div className="flex items-center gap-2">
            <OriginButton
              onClick={() => setModal('expense')}
              fillClassName="bg-rose-400/20"
              className="px-2.5 h-7 rounded-lg bg-rose-400/10 text-rose-400 text-xs font-medium"
            >
              − Expense
            </OriginButton>
            <OriginButton
              onClick={() => setModal('revenue')}
              fillClassName="bg-emerald-400/20"
              className="px-2.5 h-7 rounded-lg bg-emerald-400/10 text-emerald-400 text-xs font-medium"
            >
              + Revenue
            </OriginButton>
          </div>
        </div>

        <div className="mt-3">
          {data.transactions.length > 0 ? (
            <>
              {/* Visible rows — always show TX_PREVIEW, rest animated */}
              {data.transactions.slice(0, TX_PREVIEW).map((tx, i) => (
                <TransactionRow key={tx.id} tx={tx} index={i} />
              ))}

              <AnimatePresence initial={false}>
                {showAllTx && (
                  <motion.div
                    key="extra-rows"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94] }}
                    className="overflow-hidden"
                  >
                    {data.transactions.slice(TX_PREVIEW).map((tx, i) => (
                      <TransactionRow key={tx.id} tx={tx} index={i} />
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Expand / collapse button */}
              {data.transactions.length > TX_PREVIEW && (
                <button
                  onClick={() => setShowAllTx(v => !v)}
                  className="w-full flex items-center justify-center gap-1.5 mt-2 py-2 rounded-xl text-xs font-medium text-muted hover:text-ink hover:bg-elevated/60 transition-colors"
                >
                  <motion.span
                    animate={{ rotate: showAllTx ? 180 : 0 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </motion.span>
                  {showAllTx
                    ? 'Show less'
                    : `Show ${data.transactions.length - TX_PREVIEW} more`}
                </button>
              )}
            </>
          ) : (
            <div className="py-10 text-center">
              <Receipt className="h-8 w-8 text-faint mx-auto mb-3" />
              <p className="text-sm text-muted">No transactions yet</p>
              <p className="text-xs text-faint mt-1">Add your first revenue or expense entry above</p>
            </div>
          )}
        </div>
      </motion.div>

      {/* Modals */}
      <AnimatePresence>
        {modal && (
          <AddEntryModal type={modal} onClose={() => setModal(null)} onSaved={onSaved} />
        )}
      </AnimatePresence>
    </div>
  )
}
