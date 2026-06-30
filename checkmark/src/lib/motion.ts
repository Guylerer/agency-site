/**
 * motion.ts — Checkmark animation token library
 *
 * Single source of truth for every motion pattern used in the app.
 * Import from here instead of hard-coding values in components.
 *
 * Categories:
 *  1. CSS hover-scale classes (Tailwind strings)
 *  2. CSS keyframe animation classes (defined in globals.css)
 *  3. Framer Motion transition configs
 *  4. Framer Motion variants
 *  5. OriginButton ripple config (see /components/ui/origin-button.tsx)
 */

import type { Transition, Variants } from 'framer-motion'

// ─────────────────────────────────────────────────────────────────────────────
// 1. CSS HOVER-SCALE CLASSES (Tailwind)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Cards, notification items, table rows, KPI cards — subtle floating lift.
 * Usage: <div className={SCALE_CARD}>
 */
export const SCALE_CARD = 'hover:scale-[1.02] transition-transform duration-150 ease-out'

/**
 * Action buttons (New Task, New Project, etc.) — medium confident grow.
 * Usage: <button className={SCALE_BUTTON}>
 */
export const SCALE_BUTTON = 'hover:scale-[1.04] transition-all duration-200 ease-out'

/**
 * Sidebar icon strip, bell icon — prominent grow for icon-only targets.
 * Usage: <Link className={SCALE_ICON}>
 */
export const SCALE_ICON = 'hover:scale-[1.08] transition-transform duration-200 ease-out'

/**
 * Floating card items (Create dropdown, notification cards) — lift with shadow.
 * Usage: <div className={SCALE_FLOAT}>
 */
export const SCALE_FLOAT = 'hover:scale-[1.03] hover:shadow-md transition-all duration-150 ease-out'

/**
 * Group-clipped row scale — apply OUTER to the wrapper, INNER to the content.
 * The outer clips overflow so the scaled content doesn't bleed into siblings.
 * Required for <tr>-replacement div-grid rows and any fixed-layout row.
 *
 * Usage:
 *   <div className={cn(GROUP_ROW_OUTER, 'border-t border-line')}>
 *     <div className={cn(WORKER_COL, GROUP_ROW_INNER, 'py-3 px-4')}>
 *       ...columns...
 *     </div>
 *   </div>
 */
export const GROUP_ROW_OUTER = 'group overflow-hidden'
export const GROUP_ROW_INNER = 'group-hover:scale-[1.02] transition-transform duration-150 ease-out'

// ─────────────────────────────────────────────────────────────────────────────
// 2. CSS KEYFRAME ANIMATION CLASSES  (defined in globals.css)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * animate-fade-in   — opacity 0→1, 0.18s ease-out
 * animate-slide-in  — translateX(100%)→0, 0.26s cubic-bezier(0.22,1,0.36,1)  [right drawer]
 * animate-slide-up  — translateY(12px)+opacity→full, 0.22s ease-out
 *
 * Apply directly as className strings.
 * Example: <div className="animate-slide-in">
 */
export const CSS_FADE_IN  = 'animate-fade-in'
export const CSS_SLIDE_IN = 'animate-slide-in'  // right-side drawer / panel
export const CSS_SLIDE_UP = 'animate-slide-up'  // bottom sheet / modal

// ─────────────────────────────────────────────────────────────────────────────
// 3. FRAMER MOTION TRANSITION CONFIGS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Snappy spring — dropdowns, icon rotations (Plus/chevron in Create button).
 * stiffness 300 / damping 20 = quick settle with minimal overshoot.
 */
export const SPRING_SNAPPY: Transition = { type: 'spring', stiffness: 300, damping: 20 }

/**
 * Faster spring — Create dropdown floating card entrance.
 * stiffness 320 / damping 22 = slightly crisper than SNAPPY.
 */
export const SPRING_CRISP: Transition = { type: 'spring', stiffness: 320, damping: 22 }

/**
 * Sidebar active-group highlight pill (layoutId slide).
 * bounce 0.2 keeps a gentle spring feel without over-bouncing.
 */
export const SPRING_HIGHLIGHT: Transition = { type: 'spring', bounce: 0.2, duration: 0.32 }

/**
 * Sidebar sub-nav active item highlight pill.
 * Slightly less bounce than HIGHLIGHT for a tighter feel.
 */
export const SPRING_SUBNAV: Transition = { type: 'spring', bounce: 0.18, duration: 0.3 }

/**
 * Sidebar expand / collapse (width tween).
 * Tween is used here instead of spring to give a linear, predictable resize.
 */
export const TWEEN_SIDEBAR: Transition = { type: 'tween', ease: 'easeOut', duration: 0.2 }

/**
 * Fast ease-out — sidebar panel labels, quick state changes.
 */
export const EASE_FAST: Transition = { duration: 0.15, ease: 'easeOut' }

/**
 * OriginButton ripple fill — slow, silky ease for the liquid flood effect.
 * Bezier [0.16, 1, 0.3, 1] = fast start, long tail (feels like water spreading).
 * Used internally in /components/ui/origin-button.tsx.
 */
export const ORIGIN_FILL: Transition = {
  duration: 0.5,
  ease: [0.16, 1, 0.3, 1] as [number, number, number, number],
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. FRAMER MOTION VARIANTS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Dropdown / floating menu entrance — blur + fade + slide up.
 * Used for the Create dropdown container.
 *
 * Usage:
 *   <AnimatePresence>
 *     {open && (
 *       <motion.div variants={dropdownVariants} initial="hidden" animate="visible" exit="exit">
 */
export const dropdownVariants: Variants = {
  hidden:  { opacity: 0, y: -6, filter: 'blur(6px)' },
  visible: { opacity: 1, y: 0,  filter: 'blur(0px)', transition: SPRING_SNAPPY },
  exit:    { opacity: 0, y: -6, filter: 'blur(6px)',  transition: { duration: 0.12, ease: 'easeIn' } },
}

/**
 * Staggered floating card item — each card enters with a spring,
 * delayed by (index × 0.04s) to create a cascade effect.
 * Used for Create dropdown items.
 *
 * Usage:
 *   {items.map((item, i) => (
 *     <motion.div key={item} variants={staggeredItem(i)} initial="hidden" animate="visible">
 */
export function staggeredItem(index: number): Variants {
  return {
    hidden:  { opacity: 0, y: -6, scale: 0.95 },
    visible: {
      opacity: 1, y: 0, scale: 1,
      transition: { delay: index * 0.04, ...SPRING_CRISP },
    },
  }
}

/**
 * Sidebar sub-nav item entrance — slides in from the left with stagger.
 * Used in sidebar.tsx for each nav link inside the expanded panel.
 *
 * Usage:
 *   <motion.div variants={sidebarNavItem(i)}>
 *   (parent must animate="open" / "closed")
 */
export function sidebarNavItem(index: number): Variants {
  return {
    open:   { opacity: 1, x: 0,  transition: { duration: 0.15, ease: 'easeOut', delay: 0.07 + index * 0.03 } },
    closed: { opacity: 0, x: -6, transition: { duration: 0.1,  ease: 'easeIn'  } },
  }
}

/**
 * Sidebar sub-nav panel — the right-side panel that slides in when sidebar expands.
 */
export const sidebarPanelVariants: Variants = {
  open:   { opacity: 1, x: 0,  transition: { duration: 0.18, ease: 'easeOut', delay: 0.05 } },
  closed: { opacity: 0, x: -8, transition: { duration: 0.12, ease: 'easeIn'  } },
}

/**
 * Sidebar label fade-in — the section title ("HOME", "WORK", …) in the panel.
 */
export const sidebarLabelVariants: Variants = {
  open:   { opacity: 1, x: 0,  transition: { duration: 0.15, ease: 'easeOut', delay: 0.08 } },
  closed: { opacity: 0, x: -6, transition: { duration: 0.1,  ease: 'easeIn'  } },
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. ORIGIN BUTTON (liquid ripple)
// ─────────────────────────────────────────────────────────────────────────────
//
// The OriginButton component tracks where the pointer enters the button and
// expands a circular fill from that exact point.
//
// Import: import { OriginButton } from '@/components/ui/origin-button'
//
// Props:
//   className     — override size, radius, shadow (bg-accent text-white are defaults)
//   fillClassName — ripple colour (default: 'bg-white/25' — white shimmer over accent)
//   disabled      — disables interaction + ripple
//   loading       — same as disabled, sets aria-busy
//
// Example:
//   <OriginButton className="px-4 h-9 rounded-xl" onClick={...}>
//     <Plus className="h-4 w-4" /> New Task
//   </OriginButton>
//
// Custom fill for non-accent buttons:
//   <OriginButton className="bg-surface text-ink border border-line" fillClassName="bg-foreground/10">
//     Save
//   </OriginButton>
