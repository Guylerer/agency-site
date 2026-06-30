export const ROLE_LEVEL: Record<string, number> = {
  owner:           5,
  ceo:             4,
  senior_manager:  3,
  manager:         2,
  worker:          1,
}

export const ROLE_LABELS: Record<string, string> = {
  owner:          'Owner',
  ceo:            'CEO',
  senior_manager: 'Senior Manager',
  manager:        'Manager',
  worker:         'Worker',
}

// Roles that can be assigned to team members (owner is set at company creation only)
export const ASSIGNABLE_ROLES = [
  { value: 'ceo',            label: 'CEO',            level: 4 },
  { value: 'senior_manager', label: 'Senior Manager', level: 3 },
  { value: 'manager',        label: 'Manager',        level: 2 },
  { value: 'worker',         label: 'Worker',         level: 1 },
] as const

export function getEffectiveLevel(roles: string | string[]): number {
  const list = Array.isArray(roles) ? roles : [roles]
  if (!list.length) return 1
  return Math.max(...list.map(r => ROLE_LEVEL[r] ?? 1))
}

export function getPrimaryRole(roles: string[]): string {
  if (!roles.length) return 'worker'
  return [...roles].sort((a, b) => (ROLE_LEVEL[b] ?? 0) - (ROLE_LEVEL[a] ?? 0))[0]
}
