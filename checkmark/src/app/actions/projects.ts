'use server'

import { createClient } from '@/lib/supabase-server'
import { revalidatePath } from 'next/cache'
import { ROLE_LEVEL } from '@/lib/roles'

export interface Project {
  id: string
  company_id: string
  name: string
  description: string | null
  color: string
  created_by: string | null
  created_at: string
}

async function requireLevel(minLevel: number) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')
  const { data: profile } = await supabase.from('users').select('company_id, role, roles').eq('id', user.id).single()
  if (!profile?.company_id) throw new Error('No company')
  const roles: string[] = (profile.roles as string[] | null)?.length ? (profile.roles as string[]) : [profile.role]
  const level = Math.max(...roles.map(r => ROLE_LEVEL[r] ?? 1))
  if (level < minLevel) throw new Error('Not authorized')
  return { supabase, user, profile, level }
}

export async function createProject(data: {
  name: string
  description?: string
  color: string
  memberIds: string[]
}) {
  const { supabase, user, profile } = await requireLevel(3)

  const { data: project, error } = await supabase
    .from('projects')
    .insert({
      company_id: profile.company_id,
      name: data.name.trim(),
      description: data.description?.trim() || null,
      color: data.color,
      created_by: user.id,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)

  const memberIds = [...new Set([user.id, ...data.memberIds])]
  await supabase.from('project_members').insert(
    memberIds.map(uid => ({ project_id: project.id, user_id: uid }))
  )

  revalidatePath('/projects')
  return project as Project
}

export async function updateProject(projectId: string, data: {
  name: string
  description?: string
  color: string
}) {
  const { supabase } = await requireLevel(3)

  const { error } = await supabase
    .from('projects')
    .update({ name: data.name.trim(), description: data.description?.trim() || null, color: data.color })
    .eq('id', projectId)

  if (error) throw new Error(error.message)
  revalidatePath('/projects')
  revalidatePath(`/projects/${projectId}`)
}

export async function deleteProject(projectId: string) {
  const { supabase } = await requireLevel(3)
  const { error } = await supabase.from('projects').delete().eq('id', projectId)
  if (error) throw new Error(error.message)
  revalidatePath('/projects')
}

export async function addProjectMember(projectId: string, userId: string) {
  const { supabase } = await requireLevel(3)
  const { error } = await supabase.from('project_members').insert({ project_id: projectId, user_id: userId })
  if (error && !error.message.includes('duplicate')) throw new Error(error.message)
  revalidatePath('/projects')
  revalidatePath(`/projects/${projectId}`)
}

export async function removeProjectMember(projectId: string, userId: string) {
  const { supabase } = await requireLevel(3)
  const { error } = await supabase
    .from('project_members')
    .delete()
    .eq('project_id', projectId)
    .eq('user_id', userId)
  if (error) throw new Error(error.message)
  revalidatePath('/projects')
  revalidatePath(`/projects/${projectId}`)
}
