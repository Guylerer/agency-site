'use server'

import { createClient } from '@/lib/supabase-server'
import type { UIPreferences } from '@/lib/ui-preferences'

export async function updateUIPreferences(prefs: UIPreferences): Promise<void> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { error } = await supabase
    .from('users')
    .update({ ui_preferences: prefs as unknown as Record<string, unknown> })
    .eq('id', user.id)

  if (error) throw new Error(error.message)
}
