export type UserRole = 'owner' | 'senior_manager' | 'field_manager' | 'worker'
export type TaskStatus = 1 | 2 | 3
export type ChecklistType = 'daily' | 'weekly' | 'monthly' | 'quarterly'

export interface User {
  id: string
  name: string
  role: UserRole
  department: string
  phone: string
  managerId?: string
  language: 'he' | 'en'
  avatar?: string
  completionRate: number
  performanceScore: number
  flaggedForBonus: boolean
  lastActive: string
}

export interface Task {
  id: string
  title: string
  status: TaskStatus
  assigneeId: string
  assigneeName: string
  assigneeRole: UserRole
  managerId: string
  managerName: string
  daysOpen: number
  checklistType: ChecklistType
  department: string
  createdAt: string
}

export interface ChecklistItem {
  id: string
  title: string
  status: TaskStatus
  type: ChecklistType
  assignedTo?: string
}

export interface MorningAlert {
  id: string
  taskName: string
  status: TaskStatus
  daysOpen: number
  responsible: string
  department: string
}

export interface DashboardStats {
  totalTasks: number
  completed: number
  awaitingApproval: number
  inProgress: number
  completionRate: number
  teamMembers: number
  highPerformers: number
}

export interface NavItem {
  label: string
  href: string
  icon: string
}
