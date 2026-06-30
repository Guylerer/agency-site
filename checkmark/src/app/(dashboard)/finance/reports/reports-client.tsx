'use client'

import { useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import {
  Download, FileText, AlertCircle, TrendingUp, TrendingDown,
  ArrowUpRight, ArrowDownRight, CheckCircle2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { OriginButton } from '@/components/ui/origin-button'
import { getReportsDashboard } from '@/app/actions/finance'
import type { ReportsDashboard, PeriodKey, PLLine } from '@/app/actions/finance'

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
// P&L line row
// ─────────────────────────────────────────────────────────────────────────────

function PLRow({ line, index }: { line: PLLine; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -6 }}
      animate={{ opacity: 1, x: 0 }}
      whileHover={{ scale: 1.012 }}
      transition={{ delay: index * 0.03 + 0.2, scale: { duration: 0.15, ease: 'easeOut', delay: 0 } }}
      className={cn(
        'flex items-center justify-between py-2.5 px-3 cursor-default',
        line.isTotal    ? 'rounded-xl bg-accent/10 border border-accent/20 mt-1' : 'rounded-lg',
        line.isSubtotal ? 'bg-surface/80 border border-line-soft' : '',
        line.indent     ? 'pl-7' : '',
      )}
    >
      <span className={cn(
        'text-sm',
        line.isTotal    ? 'font-bold text-accent' :
        line.isSubtotal ? 'font-semibold text-ink' :
        'text-muted',
      )}>
        {line.label}
      </span>
      <span className={cn(
        'text-sm tabular-nums font-semibold',
        line.isTotal    ? 'font-bold text-accent' :
        line.isSubtotal ? 'font-semibold text-ink' :
        'text-muted',
        line.isPercent  ? 'text-sky-400' : '',
      )}>
        {line.isPercent ? `${line.value}%` : fmt(line.value)}
      </span>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Balance sheet column
// ─────────────────────────────────────────────────────────────────────────────

function BSColumn({ title, lines, color, delay }: { title: string; lines: PLLine[]; color: string; delay: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: 'spring', stiffness: 260, damping: 24 }}
      className="bg-surface rounded-xl p-4 border border-line-soft"
    >
      <div className="flex items-center gap-2 mb-3">
        <div className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
        <h4 className="text-xs font-bold uppercase tracking-widest text-faint">{title}</h4>
      </div>
      <div className="space-y-0.5">
        {lines.map((line, i) => (
          <motion.div key={line.label}
            initial={{ opacity: 0, x: -4 }}
            animate={{ opacity: 1, x: 0 }}
            whileHover={{ scale: 1.015 }}
            transition={{ delay: delay + i * 0.04, scale: { duration: 0.15, ease: 'easeOut', delay: 0 } }}
            className={cn(
              'flex justify-between py-1.5 px-1 rounded-lg cursor-default',
              line.isSubtotal ? 'border-t border-line-soft mt-1 pt-2' : '',
              line.indent     ? 'pl-3' : '',
            )}>
            <span className={cn('text-xs', line.isSubtotal ? 'font-semibold text-ink' : 'text-muted')}>{line.label}</span>
            <span className={cn('text-xs tabular-nums', line.isSubtotal ? 'font-bold text-ink' : 'text-muted')}>{fmt(line.value)}</span>
          </motion.div>
        ))}
      </div>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Summary stat
// ─────────────────────────────────────────────────────────────────────────────

function SummaryStat({ label, value, color, delay }: { label: string; value: string; color: string; delay: number }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay, duration: 0.4, ease: 'easeOut' }}
      className="bg-surface rounded-xl p-4 border border-line-soft cursor-default
                 transition-transform duration-150 ease-out hover:scale-[1.06]"
    >
      <p className={cn('text-xl font-bold tabular-nums', color)}>{value}</p>
      <p className="text-xs text-faint mt-0.5">{label}</p>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main client
// ─────────────────────────────────────────────────────────────────────────────

export function ReportsClient({ initialData }: { initialData: ReportsDashboard }) {
  const [data, setData]         = useState(initialData)
  const [period, setPeriod]     = useState<PeriodKey>(initialData.period)
  const [loading, setLoading]   = useState(false)
  const [exported, setExported] = useState(false)

  const switchPeriod = useCallback(async (p: PeriodKey) => {
    if (p === period) return
    setPeriod(p)
    setLoading(true)
    try {
      const next = await getReportsDashboard(p)
      setData(next)
    } finally {
      setLoading(false)
    }
  }, [period])

  const handleExport = () => {
    setExported(true)
    setTimeout(() => {
      window.print()
      setExported(false)
    }, 300)
  }

  return (
    <div className="px-4 lg:px-8 py-6 max-w-[1400px] mx-auto space-y-6">

      {data.isDemo && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="print:hidden flex items-start gap-3 px-4 py-3 rounded-xl bg-amber-400/8 border border-amber-400/20">
          <AlertCircle className="h-4 w-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-400/70">
            <span className="font-medium text-amber-300">Demo data · </span>
            Connect your accounting tool to generate real financial statements.
          </p>
        </motion.div>
      )}

      {/* Controls */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-elevated rounded-xl p-1 border border-line-soft">
          {PERIODS.map(p => (
            <button key={p.key} onClick={() => switchPeriod(p.key)}
              className="relative px-3 py-1.5 text-xs font-medium rounded-lg transition-colors">
              {period === p.key && (
                <motion.div layoutId="rep-period" className="absolute inset-0 rounded-lg bg-accent/20"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }} />
              )}
              <span className={cn('relative z-10', period === p.key ? 'text-accent' : 'text-muted hover:text-ink')}>
                {p.label}
              </span>
            </button>
          ))}
        </div>

        <OriginButton
          onClick={handleExport}
          fillClassName="bg-white/20"
          className="flex items-center gap-1.5 px-4 h-9 rounded-xl bg-accent text-white text-sm font-semibold"
        >
          {exported
            ? <><CheckCircle2 className="h-3.5 w-3.5" /> Exported!</>
            : <><Download className="h-3.5 w-3.5" /> Export PDF</>
          }
        </OriginButton>
      </div>

      {/* Summary stats */}
      <div className={cn('print:hidden grid grid-cols-2 lg:grid-cols-4 gap-3 transition-opacity duration-300', loading && 'opacity-40 pointer-events-none')}>
        <SummaryStat label="Total Revenue"  value={fmt(data.totalRevenue, true)}  color="text-emerald-400" delay={0} />
        <SummaryStat label="Total Expenses" value={fmt(data.totalExpenses, true)} color="text-rose-400"    delay={0.06} />
        <SummaryStat label="Net Income"     value={fmt(data.netProfit, true)}     color={data.netProfit >= 0 ? 'text-sky-400' : 'text-rose-400'} delay={0.12} />
        <SummaryStat label="Profit Margin"  value={`${data.profitMargin}%`}       color={data.profitMargin >= 0 ? 'text-violet-400' : 'text-rose-400'} delay={0.18} />
      </div>

      {/* P&L Statement */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.28, type: 'spring', stiffness: 240, damping: 24 }}
        className={cn('bg-elevated rounded-2xl p-5 border border-line-soft transition-opacity duration-300 print:break-inside-avoid', loading && 'opacity-40 pointer-events-none')}>
        <div className="flex items-center gap-2 mb-5">
          <FileText className="h-4 w-4 text-faint" />
          <h3 className="text-sm font-semibold text-ink">Profit & Loss Statement</h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Revenue */}
          <div>
            <div className="flex items-center gap-1.5 mb-2 px-3">
              <div className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-faint">Revenue</span>
            </div>
            <div className="space-y-0.5">
              {data.pnlRevenue.map((line, i) => <PLRow key={line.label} line={line} index={i} />)}
            </div>
          </div>

          {/* Expenses */}
          <div>
            <div className="flex items-center gap-1.5 mb-2 px-3">
              <div className="h-1.5 w-1.5 rounded-full bg-rose-400" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-faint">Expenses</span>
            </div>
            <div className="space-y-0.5">
              {data.pnlExpenses.map((line, i) => <PLRow key={line.label} line={line} index={i} />)}
            </div>
          </div>
        </div>

        {/* Summary section */}
        <div className="mt-5 pt-5 border-t border-line-soft">
          <div className="flex items-center gap-1.5 mb-2 px-3">
            <div className="h-1.5 w-1.5 rounded-full bg-accent" />
            <span className="text-[11px] font-bold uppercase tracking-widest text-faint">Summary</span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {data.pnlSummary.map((line, i) => (
              <motion.div key={line.label}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                transition={{ delay: i * 0.06 + 0.5, duration: 0.4 }}
                className={cn(
                  'rounded-xl p-3 border cursor-default',
                  'hover:scale-[1.03] transition-transform duration-150 ease-out',
                  line.isTotal ? 'bg-accent/10 border-accent/20' : 'bg-surface border-line-soft',
                )}>
                <p className={cn('text-lg font-bold tabular-nums',
                  line.isPercent ? 'text-sky-400' :
                  line.isTotal   ? 'text-accent' :
                  line.value >= 0 ? 'text-ink' : 'text-rose-400')}>
                  {line.isPercent ? `${line.value}%` : fmt(line.value, true)}
                </p>
                <p className="text-[11px] text-faint mt-0.5">{line.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Balance Sheet */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.38, type: 'spring', stiffness: 240, damping: 24 }}
        className="bg-elevated rounded-2xl p-5 border border-line-soft print:break-before-page print:break-inside-avoid">
        <div className="flex items-center gap-2 mb-5">
          <FileText className="h-4 w-4 text-faint" />
          <h3 className="text-sm font-semibold text-ink">Balance Sheet</h3>
          <span className="text-xs text-faint ml-auto">Snapshot · {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <BSColumn title="Assets"      lines={data.balanceSheet.assets}      color="#10b981" delay={0.42} />
          <BSColumn title="Liabilities" lines={data.balanceSheet.liabilities} color="#f43f5e" delay={0.46} />
          <BSColumn title="Equity"      lines={data.balanceSheet.equity}      color="#6366f1" delay={0.50} />
        </div>
      </motion.div>
    </div>
  )
}
