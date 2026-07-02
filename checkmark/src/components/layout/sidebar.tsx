'use client'

import { useState, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  Home, Briefcase, Users2,
  LayoutDashboard, CalendarDays, FileText,
  CheckSquare, ClipboardCheck, Folder,
  Users, BarChart3, Eye, Sparkles, MessageSquare, History, Clock, DollarSign, TrendingUp,
  Activity, Receipt, Target, ArrowLeftRight,
  SlidersHorizontal, X,
} from 'lucide-react'
import { CheckiSidebarPanel } from '@/components/layout/checki-sidebar-panel'
import { motion, AnimatePresence } from 'framer-motion'
import { useUIPreferences } from '@/context/ui-preferences-context'
import type { UIPreferences } from '@/lib/ui-preferences'
import { InterfaceCustomizer } from '@/components/settings/interface-customizer'

interface NavItem {
  label: string
  href: string
  icon: React.ElementType
  minLevel?: number
}

interface NavGroup {
  id: string
  label: string
  icon: React.ElementType
  minLevel: number
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'home',
    label: 'Home',
    icon: Home,
    minLevel: 1,
    items: [
      { label: 'Home',     href: '/overview', icon: LayoutDashboard },
      { label: 'Calendar', href: '/calendar', icon: CalendarDays },
      { label: 'Notes',    href: '/notes',    icon: FileText },
    ],
  },
  {
    id: 'work',
    label: 'Work',
    icon: Briefcase,
    minLevel: 1,
    items: [
      { label: 'Tasks',    href: '/tasks',    icon: CheckSquare,    minLevel: 2 },
      { label: 'My Tasks', href: '/my-tasks', icon: ClipboardCheck },
      { label: 'Projects', href: '/projects', icon: Folder },
      { label: 'My Hours', href: '/salary/me', icon: Clock },
    ],
  },
  {
    id: 'finance',
    label: 'Finance',
    icon: TrendingUp,
    minLevel: 3,
    items: [
      { label: 'Overview',     href: '/finance',               icon: TrendingUp,     minLevel: 3 },
      { label: 'Cash Flow',    href: '/finance/cashflow',      icon: Activity,       minLevel: 3 },
      { label: 'Invoices',     href: '/finance/invoices',      icon: Receipt,        minLevel: 3 },
      { label: 'Budget',       href: '/finance/budget',        icon: Target,         minLevel: 3 },
      { label: 'Transactions', href: '/finance/transactions',  icon: ArrowLeftRight, minLevel: 3 },
      { label: 'Reports',      href: '/finance/reports',       icon: FileText,       minLevel: 3 },
    ],
  },
  {
    id: 'people',
    label: 'People',
    icon: Users2,
    minLevel: 3,
    items: [
      { label: 'Team',    href: '/team',    icon: Users,       minLevel: 4 },
      { label: 'Salary',  href: '/salary',  icon: DollarSign,  minLevel: 3 },
      { label: 'Reports', href: '/reports', icon: BarChart3,   minLevel: 3 },
      { label: 'Preview', href: '/preview', icon: Eye,         minLevel: 4 },
    ],
  },
  {
    id: 'checki',
    label: 'Checki',
    icon: Sparkles,
    minLevel: 1,
    items: [
      { label: 'Chat',    href: '/checki',           icon: MessageSquare },
      { label: 'History', href: '/checki?history=1', icon: History },
    ],
  },
]

const panelVariants = {
  open:   { opacity: 1, x: 0,   transition: { duration: 0.18, ease: 'easeOut', delay: 0.05 } },
  closed: { opacity: 0, x: -8,  transition: { duration: 0.12, ease: 'easeIn'  } },
}

const labelVariants = {
  open:   { opacity: 1, x: 0,  transition: { duration: 0.15, ease: 'easeOut', delay: 0.08 } },
  closed: { opacity: 0, x: -6, transition: { duration: 0.1,  ease: 'easeIn'  } },
}

function getVisibleGroups(level: number, prefs: UIPreferences): NavGroup[] {
  const allIds = NAV_GROUPS.map(g => g.id)
  const ordered = [
    ...prefs.navGroupOrder.filter(id => allIds.includes(id)),
    ...allIds.filter(id => !prefs.navGroupOrder.includes(id)),
  ]
  return ordered
    .map(id => NAV_GROUPS.find(g => g.id === id))
    .filter((g): g is NavGroup => !!g)
    .filter(g => level >= g.minLevel && !prefs.hiddenNavGroups.includes(g.id))
    .map(g => {
      const savedOrder = prefs.navItemOrder?.[g.id]
      const orderedItems = savedOrder
        ? [
            ...savedOrder.map(href => g.items.find(i => i.href === href)).filter(Boolean) as typeof g.items,
            ...g.items.filter(i => !savedOrder.includes(i.href)),
          ]
        : g.items
      return {
        ...g,
        items: orderedItems
          .filter(item => level >= (item.minLevel ?? 1))
          .filter(item => !(prefs.hiddenNavItems ?? []).includes(item.href)),
      }
    })
    .filter(g => g.items.length > 0)
}

function detectActiveGroup(pathname: string, groups: NavGroup[]): string {
  let bestId  = ''
  let bestLen = -1
  for (const g of groups) {
    for (const item of g.items) {
      if ((pathname === item.href || pathname.startsWith(item.href + '/')) && item.href.length > bestLen) {
        bestLen = item.href.length
        bestId  = g.id
      }
    }
  }
  return bestId || groups[0]?.id || 'home'
}

interface SidebarProps {
  userName?: string
  userRoleLabel?: string
  roleLevel?: number
  userRole?: string
  role?: string
}

export function Sidebar({ userName = 'My Account', userRoleLabel, userRole, roleLevel, role }: SidebarProps) {
  const pathname = usePathname()
  const level    = roleLevel ?? (role === 'worker' ? 1 : role === 'owner' ? 5 : 3)
  const { prefs } = useUIPreferences()
  const groups   = getVisibleGroups(level, prefs)

  const [activeGroupId, setActiveGroupId] = useState<string>(() => detectActiveGroup(pathname, groups))
  const [isExpanded, setIsExpanded] = useState(false)
  const [hoveredGroupId, setHoveredGroupId] = useState<string | null>(null)
  const [hoveredItemHref, setHoveredItemHref] = useState<string | null>(null)
  const [customizerOpen, setCustomizerOpen] = useState(false)

  useEffect(() => {
    const id = detectActiveGroup(pathname, groups)
    if (id) setActiveGroupId(id)
  }, [pathname])

  // Show the hovered group's items while previewing, fall back to active group
  const displayGroupId = hoveredGroupId ?? activeGroupId
  const activeGroup = groups.find(g => g.id === displayGroupId) ?? groups[0]

  return (
    <>
    <motion.aside
      className="hidden lg:flex fixed left-0 top-16 z-30 bg-surface overflow-hidden flex-shrink-0"
      style={{ height: 'calc(100vh - 4rem)' }}
      animate={{ width: isExpanded ? 240 : 72 }}
      transition={{ type: 'tween', ease: 'easeOut', duration: 0.2 }}
      onMouseEnter={() => setIsExpanded(true)}
      onMouseLeave={() => { setIsExpanded(false); setHoveredGroupId(null); setHoveredItemHref(null) }}
    >

      {/* ── Narrow icon strip (72px) ── */}
      <div className="flex flex-col items-center w-[72px] flex-shrink-0">
        <nav className="flex-1 flex flex-col items-center pt-3 gap-1 w-full px-2">
          {groups.map(group => {
            const isCurrent      = activeGroupId === group.id
            const isIconHovered  = hoveredGroupId === group.id
            const hasActivePath  = isCurrent
            const showHighlight  = isIconHovered || (isCurrent && !hoveredGroupId)
            return (
              <Link
                key={group.id}
                href={group.items[0].href}
                onClick={() => setActiveGroupId(group.id)}
                onMouseEnter={() => setHoveredGroupId(group.id)}
                title={group.label}
                className="relative flex flex-col items-center justify-center w-full py-3 rounded-xl gap-1.5 hover:scale-[1.08] transition-transform duration-200 ease-out"
              >
                {showHighlight && (
                  <motion.div
                    layoutId="icon-strip-highlight"
                    className="absolute inset-0 rounded-xl bg-elevated"
                    transition={{ type: 'spring', bounce: 0.2, duration: 0.32 }}
                  />
                )}
                <group.icon className={cn('relative z-10 h-6 w-6 transition-colors duration-150', hasActivePath ? 'text-accent' : isCurrent || isIconHovered ? 'text-ink' : 'text-faint')} />
                <span className={cn('relative z-10 text-[11px] font-semibold leading-none transition-colors duration-150', hasActivePath ? 'text-accent' : isCurrent || isIconHovered ? 'text-ink' : 'text-faint')}>
                  {group.label}
                </span>
              </Link>
            )
          })}
        </nav>

        {/* ── Interface button — bottom of icon strip ── */}
        <div className="pb-3 px-2 flex-shrink-0">
          <button
            onClick={() => setCustomizerOpen(v => !v)}
            title="Customize interface"
            className={cn(
              'relative flex flex-col items-center justify-center w-full py-3 rounded-xl gap-1.5 transition-all duration-200 ease-out hover:scale-[1.08]',
              customizerOpen && 'bg-elevated',
            )}
          >
            <SlidersHorizontal className={cn('h-6 w-6 transition-colors duration-150', customizerOpen ? 'text-accent' : 'text-faint')} />
            <span className={cn('text-[11px] font-semibold leading-none transition-colors duration-150', customizerOpen ? 'text-accent' : 'text-faint')}>
              Layout
            </span>
          </button>
        </div>
      </div>

      {/* ── Sub-nav panel — slides in on hover ── */}
      <motion.div
        className="flex flex-col min-w-0 min-h-0 overflow-hidden bg-elevated/40 rounded-tl-2xl"
        style={{ width: 168 }}
        animate={isExpanded ? 'open' : 'closed'}
        variants={panelVariants}
      >
        {displayGroupId === 'checki' ? (
          <Suspense fallback={
            <div className="flex-1 flex items-center justify-center">
              <span className="text-xs text-faint">Loading…</span>
            </div>
          }>
            <CheckiSidebarPanel />
          </Suspense>
        ) : (
          <>
            <motion.div
              className="flex items-center px-4 pt-4 pb-1 flex-shrink-0"
              variants={labelVariants}
            >
              <span className="text-xs font-semibold uppercase tracking-widest text-faint whitespace-nowrap">
                {activeGroup?.label}
              </span>
            </motion.div>

            <nav
              className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5 scrollbar-none"
              onMouseLeave={() => setHoveredItemHref(null)}
            >
              {(() => {
                // Find the most specific (longest href) item that matches the current path
                const activeItemHref = activeGroup?.items.reduce<string | null>((best, item) => {
                  if (pathname === item.href || pathname.startsWith(item.href + '/')) {
                    if (best === null || item.href.length > best.length) return item.href
                  }
                  return best
                }, null) ?? null

                return activeGroup?.items.map((item, i) => {
                const active      = activeGroupId === displayGroupId && activeItemHref === item.href
                const isHovered   = hoveredItemHref === item.href
                // The sliding highlight lives in whichever item is hovered, falling back to active
                const showHighlight = hoveredItemHref
                  ? isHovered
                  : active
                return (
                  <motion.div
                    key={item.href}
                    variants={{
                      open:   { opacity: 1, x: 0,  transition: { duration: 0.15, ease: 'easeOut', delay: 0.07 + i * 0.03 } },
                      closed: { opacity: 0, x: -6, transition: { duration: 0.1,  ease: 'easeIn' } },
                    }}
                  >
                    <Link
                      href={item.href}
                      onMouseEnter={() => setHoveredItemHref(item.href)}
                      className={cn(
                        'relative flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium whitespace-nowrap transition-colors duration-100',
                        active || isHovered ? 'text-ink' : 'text-muted',
                        active ? 'text-accent' : '',
                      )}
                    >
                      {showHighlight && (
                        <motion.div
                          layoutId={`subnav-highlight-${displayGroupId}`}
                          className={cn(
                            'absolute inset-0 rounded-lg',
                            active ? 'bg-accent/10' : 'bg-elevated/70'
                          )}
                          transition={{ type: 'spring', bounce: 0.18, duration: 0.3 }}
                        />
                      )}
                      <item.icon className={cn(
                        'relative z-10 h-4 w-4 flex-shrink-0 transition-colors duration-100',
                        active ? 'text-accent' : isHovered ? 'text-ink' : 'text-faint'
                      )} />
                      <span className="relative z-10">{item.label}</span>
                    </Link>
                  </motion.div>
                )
              })
              })()}
            </nav>
          </>
        )}

        {/* Bottom: sign out + user card */}
      </motion.div>
    </motion.aside>

    {/* ── Interface customizer panel ── */}
    <AnimatePresence>
      {customizerOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[35]"
            onClick={() => setCustomizerOpen(false)}
          />

          {/* Panel */}
          <motion.div
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ type: 'spring', stiffness: 340, damping: 28 }}
            className="fixed left-[72px] top-16 z-[36] flex flex-col bg-surface border-r border-line shadow-2xl"
            style={{ width: 320, height: 'calc(100vh - 4rem)' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-line flex-shrink-0">
              <div className="flex items-center gap-2.5">
                <SlidersHorizontal className="h-4 w-4 text-accent" />
                <span className="text-sm font-semibold text-ink">Interface</span>
              </div>
              <button
                onClick={() => setCustomizerOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-faint hover:text-ink hover:bg-elevated transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-4 py-5 scrollbar-none">
              <InterfaceCustomizer />
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  </>
  )
}
