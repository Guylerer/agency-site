'use client'

import { cn } from '@/lib/utils'
import { TaskStatus } from '@/types'

interface BadgeProps {
  status: TaskStatus
  className?: string
}

const config: Record<TaskStatus, { label: string; className: string }> = {
  1: {
    label: 'Approved',
    className: 'bg-stone-400/10 text-stone-500 ring-1 ring-stone-400/15',
  },
  2: {
    label: 'Awaiting Approval',
    className: 'bg-stone-400/10 text-stone-500 ring-1 ring-stone-400/15',
  },
  3: {
    label: 'In Progress',
    className: 'bg-accent/10 text-accent ring-1 ring-accent/20',
  },
}

export function StatusBadge({ status, className }: BadgeProps) {
  const { label, className: badgeClass } = config[status]
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        badgeClass,
        className
      )}
    >
      {label}
    </span>
  )
}

interface RoleBadgeProps {
  role: string
  className?: string
}

const roleConfig: Record<string, { label: string; className: string }> = {
  owner:          { label: 'Owner',          className: 'bg-violet-500/8 text-violet-600 ring-1 ring-violet-500/12' },
  ceo:            { label: 'CEO',            className: 'bg-indigo-500/8 text-indigo-600 ring-1 ring-indigo-500/12' },
  senior_manager: { label: 'Senior Manager', className: 'bg-sky-500/8 text-sky-600 ring-1 ring-sky-500/12' },
  field_manager:  { label: 'Field Manager',  className: 'bg-teal-500/8 text-teal-600 ring-1 ring-teal-500/12' },
  manager:        { label: 'Manager',        className: 'bg-teal-500/8 text-teal-600 ring-1 ring-teal-500/12' },
  worker:         { label: 'Worker',         className: 'bg-black/[0.04] text-muted ring-1 ring-line' },
}

export function RoleBadge({ role, className }: RoleBadgeProps) {
  const conf = roleConfig[role] ?? { label: role, className: 'bg-white/[0.06] text-muted ring-1 ring-line' }
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        conf.className,
        className
      )}
    >
      {conf.label}
    </span>
  )
}
