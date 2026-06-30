'use client'

import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Plus, ChevronDown, CheckSquare, Folder, ListChecks, CalendarPlus, FileText, UserPlus, SquarePen } from 'lucide-react'
import { NotificationBell } from '@/components/layout/notification-bell'
import { AvatarMenu } from '@/components/layout/avatar-menu'
import { Logo } from '@/components/ui/logo'
import { OriginButton } from '@/components/ui/origin-button'
import { GooeySearch } from '@/components/layout/gooey-search'
import { cn } from '@/lib/utils'

const CREATE_ITEMS = [
  { label: 'Task',      icon: CheckSquare,  href: '/tasks?new=1' },
  { label: 'Project',   icon: Folder,       href: '/projects?new=1' },
  { label: 'Checklist', icon: ListChecks,   href: '/tasks?new=1&steps=1' },
  { label: 'Event',     icon: CalendarPlus, href: '/calendar?new-event=1' },
  { label: 'Note',      icon: FileText,     href: '/notes?new=1' },
  { label: 'Member',    icon: UserPlus,     href: '/team?new=1' },
] as const

interface TopBarProps {
  title?: string
  subtitle?: string
  action?: React.ReactNode
  backHref?: string
  hideSearch?: boolean
}

export function TopBar({ title, subtitle, action, backHref, hideSearch }: TopBarProps) {
  const router = useRouter()
  const [createOpen, setCreateOpen] = useState(false)
  const createRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!createOpen) return
    const handle = (e: MouseEvent) => {
      if (!createRef.current?.contains(e.target as Node)) setCreateOpen(false)
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [createOpen])

  return (
    <header className="fixed top-0 left-0 right-0 z-40 flex items-center bg-surface h-16">
      {/* Logo — sits above the icon rail */}
      <div className="hidden lg:flex items-center justify-center w-[72px] h-full flex-shrink-0">
        <Link href="/overview">
          <Logo size={36} />
        </Link>
      </div>

      {/* Rest of top bar */}
      <div className="flex-1 flex items-center gap-3 px-4 lg:px-6 min-w-0">
        {backHref && (
          <Link href={backHref} className="flex h-8 w-8 items-center justify-center rounded-xl hover:bg-elevated text-faint hover:text-ink transition-colors flex-shrink-0">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        )}

        {/* + Create button */}
        <div ref={createRef} className="relative flex-shrink-0">
          <OriginButton
            onClick={() => setCreateOpen(v => !v)}
            className="px-3 h-9 rounded-md text-sm font-semibold"
          >
            <motion.div
              animate={{ rotate: createOpen ? 45 : 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            >
              <Plus className="h-[15px] w-[15px]" />
            </motion.div>
            <span>Create</span>
            <motion.div
              animate={{ rotate: createOpen ? 180 : 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </motion.div>
          </OriginButton>
          <AnimatePresence>
            {createOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, filter: 'blur(6px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -6, filter: 'blur(6px)' }}
                transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                className="absolute top-full left-0 mt-2 flex flex-col gap-1.5 z-50 min-w-[152px]"
              >
                {CREATE_ITEMS.map((item, index) => (
                  <motion.button
                    key={item.label}
                    initial={{ opacity: 0, y: -6, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ delay: index * 0.04, type: 'spring', stiffness: 320, damping: 22 }}
                    onClick={() => { router.push(item.href); setCreateOpen(false) }}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-surface/90 backdrop-blur-sm border border-line shadow-sm hover:shadow-md hover:scale-[1.03] text-sm text-muted hover:text-ink transition-all duration-150 ease-out"
                  >
                    <item.icon className="h-[14px] w-[14px] text-faint flex-shrink-0" />
                    {item.label}
                  </motion.button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Search — centred */}
        <div className="flex-1 flex justify-center">
          {!hideSearch && <GooeySearch />}
        </div>

        {/* Right side: page action + new task + notifications + avatar */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {action}
          <button
            onClick={() => router.push('/tasks?new=1')}
            aria-label="New task"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-muted hover:text-ink border border-transparent hover:bg-surface hover:border-line hover:scale-[1.08] transition-all duration-200 ease-out"
          >
            <SquarePen className="h-5 w-5" />
          </button>
          <NotificationBell />
          <AvatarMenu />
        </div>
      </div>
    </header>
  )
}
