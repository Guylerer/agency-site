"use client"

import { motion } from "framer-motion"
import * as React from "react"
import { cn } from "@/lib/utils"

const FILL_DURATION = 0.5
const FILL_EASE = [0.16, 1, 0.3, 1] as const

type ButtonHTMLAttributesForMotion = Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  | "onAnimationEnd" | "onAnimationIteration" | "onAnimationStart"
  | "onDrag" | "onDragEnd" | "onDragEnter" | "onDragExit"
  | "onDragLeave" | "onDragOver" | "onDragStart" | "onDrop"
>

function getCoverDiameter(width: number, height: number, x: number, y: number) {
  return Math.ceil(2 * Math.max(
    Math.hypot(x, y), Math.hypot(width - x, y),
    Math.hypot(x, height - y), Math.hypot(width - x, height - y),
  ))
}

function assignRef<T>(ref: React.ForwardedRef<T>, value: T | null) {
  if (typeof ref === "function") { ref(value); return }
  if (ref) ref.current = value
}

export type OriginButtonProps = ButtonHTMLAttributesForMotion & {
  children?: React.ReactNode
  loading?: boolean
  /** Tailwind class for the ripple fill colour. Defaults to `bg-white/25`. */
  fillClassName?: string
}

export const OriginButton = React.forwardRef<HTMLButtonElement, OriginButtonProps>(
  (
    {
      children, className, fillClassName,
      disabled = false, loading = false, type = "button",
      onBlur, onClick, onFocus, onKeyDown, onKeyUp,
      onPointerCancel, onPointerDown, onPointerEnter, onPointerLeave, onPointerUp,
      ...props
    },
    ref,
  ) => {
    const buttonRef = React.useRef<HTMLButtonElement>(null)
    const isDisabled = Boolean(disabled || loading)
    const [hovered, setHovered] = React.useState(false)
    const [isPressed, setIsPressed] = React.useState(false)
    const [origin, setOrigin] = React.useState({ x: 0, y: 0 })
    const [coverSize, setCoverSize] = React.useState(0)

    const updateOrigin = React.useCallback((x: number, y: number) => {
      const node = buttonRef.current
      if (!node) return
      const rect = node.getBoundingClientRect()
      setOrigin({ x, y })
      setCoverSize(getCoverDiameter(rect.width, rect.height, x, y))
    }, [])

    const updateOriginFromPointer = React.useCallback(
      (event: React.PointerEvent<HTMLButtonElement>) => {
        const rect = event.currentTarget.getBoundingClientRect()
        updateOrigin(event.clientX - rect.left, event.clientY - rect.top)
      }, [updateOrigin],
    )

    const updateOriginFromCenter = React.useCallback(() => {
      const node = buttonRef.current
      if (!node) return
      const rect = node.getBoundingClientRect()
      updateOrigin(rect.width / 2, rect.height / 2)
    }, [updateOrigin])

    const showFill = !isDisabled && (hovered || isPressed)

    React.useLayoutEffect(() => {
      const node = buttonRef.current
      if (!(node && showFill)) return
      const measure = () => {
        const rect = node.getBoundingClientRect()
        setCoverSize(getCoverDiameter(rect.width, rect.height, origin.x, origin.y))
      }
      measure()
      const observer = new ResizeObserver(measure)
      observer.observe(node)
      document.fonts?.ready?.then(measure).catch(() => undefined)
      return () => observer.disconnect()
    }, [showFill, origin.x, origin.y])

    const setMergedRef = React.useCallback(
      (node: HTMLButtonElement | null) => { buttonRef.current = node; assignRef(ref, node) },
      [ref],
    )

    return (
      <motion.button
        {...props}
        aria-busy={loading || undefined}
        className={cn(
          "relative inline-flex cursor-pointer touch-manipulation select-none items-center justify-center gap-2 overflow-hidden",
          "h-9 rounded-xl px-4 text-sm font-semibold",
          "bg-accent text-white shadow-md shadow-accent/20",
          "transition-colors duration-150 ease-out",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2",
          "disabled:pointer-events-none disabled:opacity-50",
          className,
        )}
        data-pressed={isPressed ? "true" : "false"}
        disabled={isDisabled}
        onBlur={e => { onBlur?.(e); setIsPressed(false); if (!e.defaultPrevented) setHovered(false) }}
        onClick={onClick}
        onFocus={e => {
          onFocus?.(e)
          if (isDisabled || e.defaultPrevented) return
          if (e.currentTarget.matches(":focus-visible")) { updateOriginFromCenter(); setHovered(true) }
        }}
        onKeyDown={e => {
          onKeyDown?.(e)
          if (e.defaultPrevented || isDisabled || e.repeat || (e.key !== " " && e.key !== "Enter")) return
          if (e.key === " ") e.preventDefault()
          updateOriginFromCenter(); setIsPressed(true); setHovered(true)
        }}
        onKeyUp={e => {
          onKeyUp?.(e)
          if (e.key === " " || e.key === "Enter") {
            setIsPressed(false)
            if (!e.currentTarget.matches(":focus-visible")) setHovered(false)
          }
        }}
        onPointerCancel={e => { onPointerCancel?.(e); setIsPressed(false) }}
        onPointerDown={e => {
          onPointerDown?.(e)
          if (e.defaultPrevented || isDisabled || e.button !== 0) return
          updateOriginFromPointer(e); setIsPressed(true); setHovered(true)
        }}
        onPointerEnter={e => {
          onPointerEnter?.(e)
          if (isDisabled || e.defaultPrevented) return
          updateOriginFromPointer(e); setHovered(true)
        }}
        onPointerLeave={e => { onPointerLeave?.(e); setHovered(false); setIsPressed(false) }}
        onPointerUp={e => { onPointerUp?.(e); setIsPressed(false) }}
        ref={setMergedRef}
        type={type}
        whileTap={isDisabled ? undefined : { scale: 0.97 }}
      >
        {/* Ripple fill */}
        <motion.span
          animate={{ scale: showFill && coverSize > 0 ? 1 : 0 }}
          aria-hidden
          className={cn(
            "pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full",
            fillClassName ?? "bg-white/75",
          )}
          initial={false}
          style={{ height: coverSize, left: origin.x, top: origin.y, width: coverSize }}
          transition={{ duration: FILL_DURATION, ease: FILL_EASE }}
        />
        <span className="relative z-10 inline-flex items-center justify-center gap-2">
          {children}
        </span>
      </motion.button>
    )
  },
)
OriginButton.displayName = "OriginButton"
