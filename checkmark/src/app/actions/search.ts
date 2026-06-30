'use server'

import { createClient } from '@/lib/supabase-server'

export type SearchResultType = 'task' | 'project' | 'note' | 'checklist' | 'event' | 'member'

export interface SearchResult {
  id: string
  type: SearchResultType
  title: string
  subtitle?: string
  href: string
}

export async function globalSearch(query: string): Promise<SearchResult[]> {
  const q = query.trim()
  if (q.length < 2) return []

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const { data: profile } = await supabase
    .from('users')
    .select('company_id')
    .eq('id', user.id)
    .single()

  if (!profile?.company_id) return []

  const cid  = profile.company_id
  const uid  = user.id
  const like = `%${q}%`
  const N    = 5

  const [tasks, projects, notes, checklists, events, members] = await Promise.all([
    // Tasks: search title OR description
    supabase
      .from('tasks')
      .select('id, title, status')
      .eq('company_id', cid)
      .or(`title.ilike.${like},description.ilike.${like}`)
      .limit(N),

    // Projects: search name OR description
    supabase
      .from('projects')
      .select('id, name, description')
      .eq('company_id', cid)
      .or(`name.ilike.${like},description.ilike.${like}`)
      .limit(N),

    // Notes: scoped by user_id (RLS), search title OR content
    supabase
      .from('notes')
      .select('id, title, content')
      .eq('user_id', uid)
      .or(`title.ilike.${like},content.ilike.${like}`)
      .limit(N),

    // Checklists: search name OR description
    supabase
      .from('checklists')
      .select('id, name, description')
      .eq('company_id', cid)
      .or(`name.ilike.${like},description.ilike.${like}`)
      .limit(N),

    // Calendar events: search title OR description
    supabase
      .from('calendar_events')
      .select('id, title, date')
      .eq('company_id', cid)
      .or(`title.ilike.${like},description.ilike.${like}`)
      .limit(N),

    // Members: search full_name, role, or position
    supabase
      .from('users')
      .select('id, full_name, role, position')
      .eq('company_id', cid)
      .or(`full_name.ilike.${like},role.ilike.${like},position.ilike.${like}`)
      .limit(N),
  ])

  const STATUS: Record<number, string> = { 0: 'Pending', 1: 'In Progress', 2: 'In Review', 3: 'Completed' }

  return [
    ...(tasks.data ?? []).map(t => ({
      id: t.id, type: 'task' as const,
      title: t.title,
      subtitle: STATUS[t.status as number] ?? 'Active',
      href: '/tasks',
    })),
    ...(projects.data ?? []).map(p => ({
      id: p.id, type: 'project' as const,
      title: p.name,
      subtitle: p.description?.slice(0, 55) ?? undefined,
      href: `/projects/${p.id}`,
    })),
    ...(notes.data ?? []).map(n => ({
      id: n.id, type: 'note' as const,
      title: n.title,
      subtitle: n.content?.slice(0, 55) ?? undefined,
      href: '/notes',
    })),
    ...(checklists.data ?? []).map(c => ({
      id: c.id, type: 'checklist' as const,
      title: c.name,
      subtitle: c.description?.slice(0, 55) ?? undefined,
      href: '/checklists',
    })),
    ...(events.data ?? []).map(e => ({
      id: e.id, type: 'event' as const,
      title: e.title,
      subtitle: e.date
        ? new Date(e.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
        : undefined,
      href: '/calendar',
    })),
    ...(members.data ?? []).map(m => ({
      id: m.id, type: 'member' as const,
      title: m.full_name,
      subtitle: (m.position || m.role) ?? undefined,
      href: '/team',
    })),
  ]
}
