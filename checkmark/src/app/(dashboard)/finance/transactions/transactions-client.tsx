'use client'

import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, ArrowUpRight, ArrowDownRight, X,
  Repeat, ShoppingBag, Briefcase, Users, Zap, Activity, Truck,
  Building2, MoreHorizontal, Receipt, AlertCircle, Filter,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { TransactionsDashboard, Transaction } from '@/app/actions/finance'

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
// Category config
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

const ALL_CATEGORIES = ['subscription', 'product', 'service', 'payroll', 'marketing', 'software', 'fulfillment', 'cogs', 'other']

// ─────────────────────────────────────────────────────────────────────────────
// Transaction row
// ─────────────────────────────────────────────────────────────────────────────

function TxRow({ tx, index }: { tx: Transaction; index: number }) {
  const Icon      = CAT_ICONS[tx.category] ?? Receipt
  const colorCls  = CAT_COLORS[tx.category] ?? 'text-faint bg-surface'
  const isRevenue = tx.type === 'revenue'

  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      whileHover={{ scale: 1.008 }}
      transition={{ delay: index * 0.025 + 0.1, type: 'spring', stiffness: 320, damping: 24, scale: { duration: 0.15, ease: 'easeOut', delay: 0 } }}
      className="group flex items-center gap-3 py-3 px-3 rounded-xl hover:bg-elevated/40 transition-colors cursor-default border border-transparent hover:border-line-soft"
    >
      <div className={cn('h-8 w-8 rounded-xl flex items-center justify-center flex-shrink-0', colorCls)}>
        <Icon className="h-3.5 w-3.5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-ink truncate">{tx.description}</p>
        <p className="text-xs text-faint">
          {fmtDate(tx.date)}
          {tx.vendor ? ` · ${tx.vendor}` : ''}
          <span className="ml-1 capitalize text-[11px]">· {tx.category}</span>
        </p>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <span className={cn('text-sm font-semibold tabular-nums', isRevenue ? 'text-emerald-400' : 'text-rose-400')}>
          {isRevenue ? '+' : '−'}{fmt(tx.amount, true)}
        </span>
        {isRevenue
          ? <ArrowUpRight className="h-3.5 w-3.5 text-emerald-400/60 hidden group-hover:block" />
          : <ArrowDownRight className="h-3.5 w-3.5 text-rose-400/60 hidden group-hover:block" />
        }
      </div>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main client
// ─────────────────────────────────────────────────────────────────────────────

type TypeFilter = 'all' | 'revenue' | 'expense'

export function TransactionsClient({ initialData }: { initialData: TransactionsDashboard }) {
  const [search, setSearch]     = useState('')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [catFilter, setCatFilter]   = useState<string | null>(null)
  const [showAll, setShowAll]   = useState(false)
  const PAGE = 15

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    return initialData.transactions.filter(tx => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false
      if (catFilter && tx.category !== catFilter) return false
      if (q && !tx.description.toLowerCase().includes(q) && !(tx.vendor?.toLowerCase().includes(q))) return false
      return true
    })
  }, [initialData.transactions, typeFilter, catFilter, search])

  const visible = showAll ? filtered : filtered.slice(0, PAGE)
  const hasMore = filtered.length > PAGE && !showAll

  const filteredIn  = filtered.filter(t => t.type === 'revenue').reduce((s, t) => s + t.amount, 0)
  const filteredOut = filtered.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  const filteredNet = filteredIn - filteredOut

  return (
    <div className="px-4 lg:px-8 py-6 max-w-[1400px] mx-auto space-y-5">

      {initialData.isDemo && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-3 px-4 py-3 rounded-xl bg-amber-400/8 border border-amber-400/20">
          <AlertCircle className="h-4 w-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-400/70">
            <span className="font-medium text-amber-300">Demo data · </span>
            Connect your bank or accounting software to see all real transactions here.
          </p>
        </motion.div>
      )}

      {/* Summary stats bar */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05, type: 'spring', stiffness: 260, damping: 24 }}
        className="grid grid-cols-3 gap-px bg-line-soft rounded-2xl overflow-hidden border border-line-soft">
        {[
          { label: 'Total In',  value: fmt(filteredIn,  true), color: 'text-emerald-400' },
          { label: 'Total Out', value: fmt(filteredOut, true), color: 'text-rose-400' },
          { label: 'Net',       value: (filteredNet >= 0 ? '+' : '−') + fmt(Math.abs(filteredNet), true), color: filteredNet >= 0 ? 'text-sky-400' : 'text-rose-400' },
        ].map(s => (
          <div key={s.label} className="bg-elevated px-5 py-4">
            <p className="text-xs text-faint">{s.label}</p>
            <p className={cn('text-lg font-bold mt-0.5 tabular-nums', s.color)}>{s.value}</p>
          </div>
        ))}
      </motion.div>

      {/* Filters */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex flex-wrap items-center gap-2">

        {/* Search */}
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-faint" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search transactions…"
            className="w-full h-9 rounded-xl bg-elevated border border-line-soft text-sm text-ink pl-9 pr-3 outline-none focus:border-accent transition-colors"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-faint hover:text-ink">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Type filter */}
        <div className="flex items-center gap-1 bg-elevated rounded-xl p-1 border border-line-soft">
          {(['all', 'revenue', 'expense'] as TypeFilter[]).map(t => (
            <button key={t} onClick={() => setTypeFilter(t)}
              className="relative px-3 py-1.5 text-xs font-medium rounded-lg capitalize transition-colors">
              {typeFilter === t && (
                <motion.div layoutId="tx-type" className="absolute inset-0 rounded-lg bg-accent/20"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }} />
              )}
              <span className={cn('relative z-10', typeFilter === t ? 'text-accent' : 'text-muted hover:text-ink')}>{t}</span>
            </button>
          ))}
        </div>

        {/* Category filter */}
        <div className="flex items-center gap-1 flex-wrap">
          {catFilter && (
            <button onClick={() => setCatFilter(null)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-accent/20 text-accent border border-accent/30">
              <X className="h-3 w-3" />{catFilter}
            </button>
          )}
          {!catFilter && (
            <div className="relative">
              <select
                onChange={e => setCatFilter(e.target.value || null)}
                value={catFilter ?? ''}
                className="h-9 rounded-xl bg-elevated border border-line-soft text-xs text-muted px-3 pr-8 outline-none focus:border-accent appearance-none cursor-pointer"
              >
                <option value="">All categories</option>
                {ALL_CATEGORIES.map(c => <option key={c} value={c} className="capitalize">{c}</option>)}
              </select>
              <Filter className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-faint pointer-events-none" />
            </div>
          )}
        </div>

        <span className="ml-auto text-xs text-faint">{filtered.length} transactions</span>
      </motion.div>

      {/* Transaction list */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, type: 'spring', stiffness: 240, damping: 24 }}
        className="bg-elevated rounded-2xl p-4 border border-line-soft">

        {visible.length > 0 ? (
          <>
            <AnimatePresence mode="popLayout">
              {visible.map((tx, i) => <TxRow key={tx.id} tx={tx} index={i} />)}
            </AnimatePresence>

            {hasMore && (
              <button
                onClick={() => setShowAll(true)}
                className="w-full mt-2 py-2.5 rounded-xl text-xs font-medium text-muted hover:text-ink hover:bg-surface/60 transition-colors"
              >
                Show {filtered.length - PAGE} more transactions
              </button>
            )}
          </>
        ) : (
          <div className="py-12 text-center">
            <Receipt className="h-8 w-8 text-faint mx-auto mb-3" />
            <p className="text-sm text-muted">No transactions found</p>
            <p className="text-xs text-faint mt-1">Try adjusting your filters</p>
          </div>
        )}
      </motion.div>
    </div>
  )
}
