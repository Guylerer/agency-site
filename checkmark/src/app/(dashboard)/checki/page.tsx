import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import { CheckiClient } from './checki-client'

export default async function CheckiPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('users')
    .select('full_name, company_id')
    .eq('id', user.id)
    .single()

  if (!profile?.company_id) redirect('/onboarding')

  const [{ data: teamMembers }, { data: positions }] = await Promise.all([
    supabase
      .from('users')
      .select('id, full_name, role, department, position')
      .eq('company_id', profile.company_id),
    supabase
      .from('company_positions')
      .select('id, name, color, access_level, order_index')
      .eq('company_id', profile.company_id)
      .order('order_index', { ascending: true }),
  ])

  const allMembers = (teamMembers ?? []).map(m => ({
    id: m.id,
    full_name: m.full_name ?? '',
    role: m.role ?? '',
    department: m.department ?? '',
    position: m.position ?? null,
  }))

  return (
    <CheckiClient
      companyId={profile.company_id}
      currentUserId={user.id}
      teamMembers={allMembers}
      positions={positions ?? []}
    />
  )
}
