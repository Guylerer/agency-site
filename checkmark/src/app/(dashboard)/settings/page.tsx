import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import { SettingsClient } from './settings-client'
import { getUserSessions } from '@/app/actions/profile'

const MANAGER_ROLES = ['owner', 'ceo', 'co_owner', 'senior_manager', 'manager', 'field_manager']

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('users')
    .select('full_name, role, position, department, phone, avatar_url, company_id, mobile_phone, location, birthday, work_anniversary, work_status, disable_notif_ooo, hide_online, notification_prefs')
    .eq('id', user.id)
    .single()

  if (!profile?.company_id) redirect('/onboarding')

  const { data: company } = await supabase
    .from('companies')
    .select('name, industry')
    .eq('id', profile.company_id)
    .single()

  // Fetch team members' statuses for managers
  let teamMembers: { id: string; full_name: string; role: string; work_status: string; hide_online: boolean; avatar_url: string | null }[] = []
  if (MANAGER_ROLES.includes(profile.role ?? '')) {
    const { data: members } = await supabase
      .from('users')
      .select('id, full_name, role, work_status, hide_online, avatar_url')
      .eq('company_id', profile.company_id)
      .neq('id', user.id)
      .order('full_name')
    teamMembers = (members ?? []).map(m => ({
      id:          m.id,
      full_name:   m.full_name   ?? 'Unknown',
      role:        m.role        ?? 'worker',
      work_status: m.work_status ?? 'office',
      hide_online: m.hide_online ?? false,
      avatar_url:  m.avatar_url  ?? null,
    }))
  }

  const { sessions, currentId: currentSessionId } = await getUserSessions()

  return (
    <SettingsClient
      user={{
        id:               user.id,
        email:            user.email ?? '',
        full_name:        profile.full_name       ?? '',
        role:             profile.role             ?? 'worker',
        position:         profile.position,
        department:       profile.department,
        phone:            profile.phone,
        avatar_url:       profile.avatar_url,
        mobile_phone:     profile.mobile_phone     ?? '',
        location:         profile.location         ?? '',
        birthday:         profile.birthday         ?? '',
        work_anniversary: profile.work_anniversary ?? '',
        work_status:      profile.work_status      ?? 'office',
        disable_notif_ooo: profile.disable_notif_ooo ?? false,
        hide_online:       profile.hide_online       ?? false,
        notification_prefs: (profile.notification_prefs as Record<string, boolean>) ?? {},
      }}
      company={company ?? null}
      teamMembers={teamMembers}
      sessions={sessions}
      currentSessionId={currentSessionId}
    />
  )
}
