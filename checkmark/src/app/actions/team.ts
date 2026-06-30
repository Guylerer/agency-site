'use server'

import { createClient as createServerClient } from '@/lib/supabase-server'
import { createClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { getPrimaryRole } from '@/lib/roles'

export async function inviteTeamMember(data: {
  full_name: string
  email: string
  roles: string[]
  position?: string
  department: string
  phone: string
  manager_id?: string
  can_invite_members?: boolean
}) {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: profile } = await supabase
    .from('users')
    .select('company_id, role, can_invite_members')
    .eq('id', user.id)
    .single()

  if (!profile?.company_id) throw new Error('No company found')
  const canInvite = profile.role === 'owner' || profile.can_invite_members
  if (!canInvite) throw new Error('You do not have permission to invite team members')

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!serviceRoleKey) throw new Error('Service role key not configured')

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    serviceRoleKey,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  const primaryRole = getPrimaryRole(data.roles)

  const { data: invite, error: inviteError } = await admin.auth.admin.inviteUserByEmail(
    data.email,
    { data: { full_name: data.full_name, role: primaryRole } }
  )

  if (inviteError) throw new Error(inviteError.message)

  const { error: upsertError } = await admin.from('users').upsert({
    id: invite.user.id,
    email: data.email,
    full_name: data.full_name,
    role: primaryRole,
    roles: data.roles,
    position: data.position || null,
    department: data.department,
    phone: data.phone,
    manager_id: data.manager_id || null,
    company_id: profile.company_id,
    can_invite_members: data.can_invite_members ?? false,
  }, { onConflict: 'id' })

  if (upsertError) throw new Error(upsertError.message)

  revalidatePath('/team')
  return { success: true }
}

export async function updateTeamMember(data: {
  memberId: string
  full_name: string
  phone: string
  department: string
  position: string | null
  roles?: string[]
  can_invite_members?: boolean
}) {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: profile } = await supabase
    .from('users')
    .select('company_id, role')
    .eq('id', user.id)
    .single()

  if (!profile?.company_id) throw new Error('No company found')

  const isOwner      = profile.role === 'owner'
  const isSeniorPlus = ['owner', 'ceo', 'senior_manager'].includes(profile.role)
  if (!isSeniorPlus) throw new Error('Unauthorized')

  const updates: Record<string, unknown> = {
    full_name:  data.full_name.trim(),
    phone:      data.phone.trim(),
    department: data.department.trim(),
    position:   data.position || null,
  }

  // Only owner can change roles and invite permission
  if (isOwner) {
    if (data.roles?.length) {
      updates.roles = data.roles
      updates.role  = getPrimaryRole(data.roles)
    }
    if (data.can_invite_members !== undefined) {
      updates.can_invite_members = data.can_invite_members
    }
  }

  const { error } = await supabase
    .from('users')
    .update(updates)
    .eq('id', data.memberId)
    .eq('company_id', profile.company_id)

  if (error) throw new Error(error.message)

  revalidatePath('/team')
  return { success: true }
}
