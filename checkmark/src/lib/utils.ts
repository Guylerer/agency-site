import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { TaskStatus } from '@/types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getStatusLabel(status: TaskStatus): string {
  switch (status) {
    case 1: return 'Completed & Approved'
    case 2: return 'Awaiting Approval'
    case 3: return 'In Progress'
  }
}

export function getStatusColor(status: TaskStatus): string {
  switch (status) {
    case 1: return 'emerald'
    case 2: return 'amber'
    case 3: return 'blue'
  }
}

export function getRoleLabel(role: string): string {
  switch (role) {
    case 'owner':          return 'Owner'
    case 'ceo':            return 'CEO'
    case 'senior_manager': return 'Senior Manager'
    case 'manager':        return 'Manager'
    case 'field_manager':  return 'Manager'
    case 'worker':         return 'Worker'
    default: return role
  }
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}
