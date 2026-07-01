import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase-server'
import { Sidebar } from '@/components/layout/sidebar'
import { BottomNav } from '@/components/layout/bottom-nav'
import { PushSubscribe } from '@/components/notifications/push-subscribe'
import { SettingsProvider } from '@/components/layout/settings-context'
import { SettingsModal } from '@/components/layout/settings-modal'
import { getRoleLabel } from '@/lib/utils'
import { getEffectiveLevel, getPrimaryRole, ROLE_LABELS } from '@/lib/roles'
import { upsertSession } from '@/app/actions/profile'
import { UIPreferencesProvider } from '@/context/ui-preferences-context'
import { decodeUIPrefs } from '@/lib/ui-preferences'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('users')
    .select('full_name, role, roles, company_id, can_invite_members, ui_preferences')
    .eq('id', user.id)
    .single()

  if (!profile?.company_id) redirect('/onboarding')

  // Register / refresh this session in the DB (fire-and-forget, non-blocking on error)
  void upsertSession()

  const userName    = profile?.full_name ?? user.email ?? 'User'
  const primaryRole = profile?.role ?? 'worker'

  // Use roles array if available, else fall back to single role
  const userRoles: string[] = (profile?.roles as string[] | null)?.length
    ? (profile.roles as string[])
    : [primaryRole]

  const effectiveLevel = getEffectiveLevel(userRoles)

  // Label shown in sidebar: combine all roles if multi-role
  const roleLabel = userRoles.length > 1
    ? userRoles.map(r => ROLE_LABELS[r] ?? getRoleLabel(r)).join(' · ')
    : (ROLE_LABELS[primaryRole] ?? getRoleLabel(primaryRole))

  const uiPrefs = decodeUIPrefs((profile as { ui_preferences?: unknown })?.ui_preferences ?? null)

  return (
    <UIPreferencesProvider initialPrefs={uiPrefs}>
    <SettingsProvider>
      <div className="h-screen overflow-hidden flex canvas-texture">
        <Sidebar userName={userName} userRoleLabel={roleLabel} roleLevel={effectiveLevel} />
        <div className="lg:ml-[72px] flex-1 flex flex-col min-w-0 h-full overflow-y-auto pt-16 rounded-tl-2xl bg-canvas">
          <main className="flex-1 pb-24 lg:pb-0">
            {children}
          </main>
        </div>
        <BottomNav roleLevel={effectiveLevel} />
        <PushSubscribe />
        <SettingsModal />
      </div>
    </SettingsProvider>
    </UIPreferencesProvider>
  )
}
