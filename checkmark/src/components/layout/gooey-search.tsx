'use client'

import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { Search, CheckSquare, Folder, FileText, ListChecks, CalendarDays, User } from 'lucide-react'
import { cn } from '@/lib/utils'
import { globalSearch, type SearchResult, type SearchResultType } from '@/app/actions/search'

// Safari / iOS Chrome don't support CSS blur inside transforms
const unsupported =
  typeof navigator !== 'undefined' &&
  /safari/i.test(navigator.userAgent) &&
  !/chrome|chromium|android|firefox|crios/i.test(navigator.userAgent)

// ── Layout constants ───────────────────────────────────────────────────────
const COLLAPSED_W     = 120
const EXPANDED_BAR    = 216
const GAP             = 14
const ICON_W          = 36
const EXPANDED_ICON_X = EXPANDED_BAR + GAP          // 230
const EXPANDED_TOTAL  = EXPANDED_BAR + GAP + ICON_W  // 266
const ITEM_H          = 44   // height of each result pill (px)
const ITEM_STEP       = 52   // vertical spacing between result pills (px)

const SPRING_BAR  = { type: 'spring' as const, stiffness: 220, damping: 22 }
const SPRING_ICON = { type: 'spring' as const, stiffness: 300, damping: 22 }

// ── Type metadata ──────────────────────────────────────────────────────────
const TYPE_META: Record<SearchResultType, { label: string; Icon: React.ElementType; color: string }> = {
  task:      { label: 'Task',      Icon: CheckSquare,  color: 'text-violet-400'  },
  project:   { label: 'Project',   Icon: Folder,       color: 'text-sky-400'     },
  note:      { label: 'Note',      Icon: FileText,     color: 'text-amber-400'   },
  checklist: { label: 'Checklist', Icon: ListChecks,   color: 'text-emerald-400' },
  event:     { label: 'Event',     Icon: CalendarDays, color: 'text-rose-400'    },
  member:    { label: 'Member',    Icon: User,         color: 'text-faint'       },
}

// ── Spinning-lines loading icon (from reference component) ─────────────────
function SpinnerIcon() {
  const spokes = [
    [128, 32, 128, 64], [195.88, 60.12, 173.25, 82.75],
    [224, 128, 192, 128], [195.88, 195.88, 173.25, 173.25],
    [128, 224, 128, 192], [60.12, 195.88, 82.75, 173.25],
    [32, 128, 64, 128], [60.12, 60.12, 82.75, 82.75],
  ] as const
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      className="h-[15px] w-[15px] animate-spin"
      aria-label="Loading"
      role="status"
    >
      <rect width="256" height="256" fill="none" />
      {spokes.map(([x1, y1, x2, y2], i) => (
        <line
          key={i}
          x1={x1} y1={y1} x2={x2} y2={y2}
          stroke="currentColor"
          strokeOpacity={0.3 + i * 0.09}
          strokeLinecap="round"
          strokeWidth="22"
          fill="none"
        />
      ))}
    </svg>
  )
}

// ── Result item drip animation (from reference) ────────────────────────────
function resultVariants(index: number) {
  return {
    initial: {
      y: 0,
      scale: 0.3,
      filter: unsupported ? 'none' : 'blur(10px)',
      opacity: 0.6,
    },
    animate: {
      y: (index + 1) * ITEM_STEP,
      scale: 1,
      filter: 'blur(0px)',
      opacity: 1,
    },
    exit: {
      y: 0,
      scale: 0.3,
      filter: unsupported ? 'none' : 'blur(8px)',
      opacity: 0,
    },
  }
}

function resultTransition(index: number) {
  return {
    duration: 0.75,
    delay: index * 0.1,
    type: 'spring' as const,
    bounce: 0.35,
    filter: { ease: 'easeInOut' as const, duration: 0.45 },
    opacity: { duration: 0.3 },
  }
}

// ── Component ──────────────────────────────────────────────────────────────
export function GooeySearch() {
  const router = useRouter()
  const [expanded,  setExpanded]  = useState(false)
  const [value,     setValue]     = useState('')
  const [results,   setResults]   = useState<SearchResult[] | null>(null)
  const [loading,   setLoading]   = useState(false)
  const [activeIdx, setActiveIdx] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)
  const wrapRef  = useRef<HTMLDivElement>(null)

  const close = useCallback(() => {
    setExpanded(false)
    setValue('')
    setResults(null)
    setLoading(false)
    setActiveIdx(-1)
  }, [])

  const open = useCallback(() => { if (!expanded) setExpanded(true) }, [expanded])

  // Auto-focus input when bar opens
  useEffect(() => {
    if (!expanded) return
    const t = setTimeout(() => inputRef.current?.focus(), 80)
    return () => clearTimeout(t)
  }, [expanded])

  // Click outside → close
  useEffect(() => {
    if (!expanded) return
    const h = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) close()
    }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [expanded, close])

  // Debounced search (300 ms)
  useEffect(() => {
    const q = value.trim()
    if (q.length < 2) { setResults(null); setLoading(false); setActiveIdx(-1); return }
    setLoading(true)
    setActiveIdx(-1)
    const t = setTimeout(async () => {
      try { setResults(await globalSearch(q)) }
      catch { setResults([]) }
      finally { setLoading(false) }
    }, 300)
    return () => clearTimeout(t)
  }, [value])

  const shown = useMemo(() => (results ?? []).slice(0, 8), [results])
  const showResults = expanded && value.trim().length >= 2

  // Keyboard navigation
  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') { close(); return }
    if (!shown.length) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx(i => Math.min(i + 1, shown.length - 1)) }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setActiveIdx(i => Math.max(i - 1, 0)) }
    if (e.key === 'Enter' && activeIdx >= 0) { e.preventDefault(); router.push(shown[activeIdx].href); close() }
  }

  function go(r: SearchResult) { router.push(r.href); close() }

  return (
    <div ref={wrapRef} className="hidden md:flex items-center justify-center relative">

      {/* SVG gooey filter for the pill+icon bar */}
      <svg aria-hidden style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}>
        <defs>
          <filter id="gooey-search-bar" x="-15%" y="-70%" width="130%" height="240%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
            <feColorMatrix
              in="blur" type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -15"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      {/* ── Gooey bar + separating icon ── */}
      <motion.div
        style={{ filter: 'url(#gooey-search-bar)' }}
        animate={{ width: expanded ? EXPANDED_TOTAL : COLLAPSED_W }}
        transition={SPRING_BAR}
        className="relative h-9 cursor-pointer z-10"
      >
        {/* Input pill */}
        <motion.div
          animate={{ width: expanded ? EXPANDED_BAR : COLLAPSED_W }}
          transition={SPRING_BAR}
          className="absolute top-0 left-0 h-9 rounded-full bg-elevated overflow-hidden"
          onClick={open}
        >
          {/* Collapsed "Search" label */}
          <div className={cn(
            'absolute inset-0 flex items-center pl-11 text-sm font-medium text-muted select-none transition-opacity duration-100',
            expanded ? 'opacity-0 pointer-events-none' : 'opacity-100',
          )}>
            Search
          </div>

          {/* Expanded input + icons */}
          <div className="flex items-center h-full px-4 gap-2">
            <input
              ref={inputRef}
              value={value}
              onChange={e => setValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Search…"
              className={cn(
                'flex-1 min-w-0 bg-transparent text-sm text-ink placeholder:text-faint outline-none transition-opacity duration-150',
                expanded ? 'opacity-100' : 'opacity-0 pointer-events-none',
              )}
            />

            <AnimatePresence mode="wait">
              {loading && expanded && (
                <motion.span key="spin"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="flex-shrink-0 text-faint"
                >
                  <SpinnerIcon />
                </motion.span>
              )}
              {!loading && value && expanded && (
                <motion.button key="clear"
                  initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.7 }}
                  onClick={e => { e.stopPropagation(); setValue(''); setResults(null); inputRef.current?.focus() }}
                  className="flex-shrink-0 text-faint hover:text-ink transition-colors"
                >
                  <svg width="12" height="12" viewBox="0 0 15 15" fill="currentColor">
                    <path d="M11.7816 4.03157C12.0062 3.80702 12.0062 3.44295 11.7816 3.2184C11.5571 2.99385 11.193 2.99385 10.9685 3.2184L7.50005 6.68682L4.03164 3.2184C3.80708 2.99385 3.44301 2.99385 3.21846 3.2184C2.99391 3.44295 2.99391 3.80702 3.21846 4.03157L6.68688 7.49999L3.21846 10.9684C2.99391 11.193 2.99391 11.557 3.21846 11.7816C3.44301 12.0061 3.80708 12.0061 4.03164 11.7816L7.50005 8.31316L10.9685 11.7816C11.193 12.0061 11.5571 12.0061 11.7816 11.7816C12.0062 11.557 12.0062 11.193 11.7816 10.9684L8.31322 7.49999L11.7816 4.03157Z" fillRule="evenodd" clipRule="evenodd" />
                  </svg>
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* Icon circle — flies off to the right on expand */}
        <motion.button
          animate={{ x: expanded ? EXPANDED_ICON_X : 0 }}
          transition={SPRING_ICON}
          className="absolute top-0 left-0 h-9 w-9 rounded-full bg-elevated flex items-center justify-center z-10"
          onClick={open}
        >
          <Search className="h-[14px] w-[14px] text-muted" />
        </motion.button>
      </motion.div>

      {/* ── Result pills — drip down from the bar (reference-style animation) ── */}
      <div
        className="absolute pointer-events-none"
        style={{ top: 0, left: '50%', transform: 'translateX(-50%)', width: EXPANDED_BAR }}
      >
        <AnimatePresence mode="popLayout">

          {/* Loading skeleton pills */}
          {showResults && loading && shown.length === 0 && [0, 1, 2].map(i => (
            <motion.div
              key={`skel-${i}`}
              className="absolute left-0 right-0 rounded-2xl bg-elevated/50"
              style={{ height: ITEM_H }}
              variants={resultVariants(i)}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={resultTransition(i)}
            />
          ))}

          {/* Actual result pills */}
          {showResults && shown.map((result, i) => {
            const { Icon, color, label } = TYPE_META[result.type]
            const active = i === activeIdx
            return (
              <motion.button
                key={result.id}
                className={cn(
                  'absolute left-0 right-0 rounded-2xl flex items-center gap-3 px-3.5 pointer-events-auto text-left',
                  active ? 'bg-elevated/95 ring-1 ring-line' : 'bg-elevated hover:bg-elevated/80',
                  'transition-colors duration-100',
                )}
                style={{ height: ITEM_H, top: 0 }}
                variants={resultVariants(i)}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={resultTransition(i)}
                whileHover={{ scale: 1.02, transition: { duration: 0.15 } }}
                whileTap={{ scale: 0.97 }}
                onMouseEnter={() => setActiveIdx(i)}
                onMouseLeave={() => setActiveIdx(-1)}
                onClick={() => go(result)}
              >
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.1 + 0.2 }}
                  className={cn('flex-shrink-0', color)}
                >
                  <Icon className="h-3.5 w-3.5" />
                </motion.div>

                <div className="flex-1 min-w-0">
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.1 + 0.2 }}
                    className="text-sm font-medium text-ink truncate leading-tight"
                  >
                    {result.title}
                  </motion.p>
                  {result.subtitle && (
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.1 + 0.3 }}
                      className="text-[11px] text-faint truncate mt-0.5"
                    >
                      {result.subtitle}
                    </motion.p>
                  )}
                </div>

                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.1 + 0.2 }}
                  className="text-[9px] font-semibold text-faint uppercase tracking-wider flex-shrink-0"
                >
                  {label}
                </motion.span>
              </motion.button>
            )
          })}

          {/* No-results pill */}
          {showResults && !loading && results !== null && shown.length === 0 && (
            <motion.div
              key="no-results"
              className="absolute left-0 right-0 rounded-2xl bg-elevated flex items-center justify-center gap-2 px-4 pointer-events-auto"
              style={{ height: ITEM_H, top: 0 }}
              variants={resultVariants(0)}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={resultTransition(0)}
            >
              <Search className="h-3.5 w-3.5 text-faint" />
              <span className="text-sm text-faint">
                No results for &ldquo;{value.trim()}&rdquo;
              </span>
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  )
}
