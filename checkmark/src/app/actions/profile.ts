'use server'

import { createClient } from '@/lib/supabase-server'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'

// ─── helpers ────────────────────────────────────────────────────────────────

function parseJWTPayload(token: string): Record<string, unknown> {
  try {
    const raw = token.split('.')[1]
    const b64 = raw.replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(Buffer.from(b64, 'base64').toString('utf8'))
  } catch { return {} }
}

function parseDevice(ua: string) {
  const browser = ua.includes('Chrome') && !ua.includes('Edg') ? 'Chrome'
    : ua.includes('Firefox') ? 'Firefox'
    : ua.includes('Safari') && !ua.includes('Chrome') ? 'Safari'
    : ua.includes('Edg') ? 'Edge' : 'Browser'
  const os = ua.includes('Windows') ? 'Windows'
    : ua.includes('Mac') ? 'Mac'
    : ua.includes('Linux') ? 'Linux'
    : ua.includes('Android') ? 'Android'
    : ua.includes('iPhone') || ua.includes('iPad') ? 'iOS' : 'Device'
  return { browser, os, name: `${os} · ${browser}` }
}

export async function updateProfile(data: {
  full_name?: string
  phone?: string
  department?: string
  mobile_phone?: string
  location?: string
  birthday?: string | null
  work_anniversary?: string | null
  avatar_url?: string | null
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const updates: Record<string, unknown> = {}

  if (data.full_name !== undefined)       updates.full_name       = data.full_name.trim()
  if (data.phone !== undefined)           updates.phone           = data.phone.trim()
  if (data.department !== undefined)      updates.department      = data.department.trim()
  if (data.mobile_phone !== undefined)    updates.mobile_phone    = data.mobile_phone.trim()
  if (data.location !== undefined)        updates.location        = data.location.trim()
  if (data.birthday !== undefined)        updates.birthday        = data.birthday || null
  if (data.work_anniversary !== undefined) updates.work_anniversary = data.work_anniversary || null
  if (data.avatar_url !== undefined)      updates.avatar_url      = data.avatar_url

  const { error } = await supabase
    .from('users')
    .update(updates)
    .eq('id', user.id)

  if (error) throw new Error(error.message)

  revalidatePath('/settings')
  revalidatePath('/overview')
}

export async function updateWorkStatus(data: {
  work_status: string
  disable_notif_ooo?: boolean
  hide_online?: boolean
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { error } = await supabase
    .from('users')
    .update({
      work_status:        data.work_status,
      disable_notif_ooo:  data.disable_notif_ooo ?? false,
      hide_online:        data.hide_online ?? false,
    })
    .eq('id', user.id)

  if (error) throw new Error(error.message)
  revalidatePath('/settings')
}

export async function updateNotificationPrefs(prefs: Record<string, boolean>) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { error } = await supabase
    .from('users')
    .update({ notification_prefs: prefs })
    .eq('id', user.id)

  if (error) throw new Error(error.message)
}

export async function changeEmail(newEmail: string) {
  const supabase = await createClient()
  const { error } = await supabase.auth.updateUser({ email: newEmail })
  if (error) throw new Error(error.message)
}

// ─────────────────────────────────────────────────────────────────────────────
// Session tracking
// ─────────────────────────────────────────────────────────────────────────────

export async function upsertSession() {
  try {
    const supabase = await createClient()
    const { data: { user } }    = await supabase.auth.getUser()
    const { data: { session } } = await supabase.auth.getSession()
    if (!user || !session) return null

    const h         = await headers()
    const ua        = h.get('user-agent') ?? ''
    const ip        = h.get('x-forwarded-for')?.split(',')[0]?.trim()
                   ?? h.get('x-real-ip')
                   ?? 'Unknown'
    const payload   = parseJWTPayload(session.access_token)
    const sessionId = (payload.session_id as string | undefined)
                   ?? `${user.id}_${payload.iat ?? Date.now()}`
    const { name }  = parseDevice(ua)

    await supabase.from('user_sessions').upsert({
      id:          sessionId,
      user_id:     user.id,
      device_name: name,
      ip,
      last_seen:   new Date().toISOString(),
    }, { onConflict: 'id' })

    return sessionId
  } catch { return null }
}

export async function getUserSessions() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { sessions: [], currentId: null }

    const { data: { session } } = await supabase.auth.getSession()
    const payload   = session ? parseJWTPayload(session.access_token) : {}
    const currentId = (payload.session_id as string | undefined)
                   ?? `${user.id}_${payload.iat ?? ''}`

    const { data } = await supabase
      .from('user_sessions')
      .select('*')
      .eq('user_id', user.id)
      .order('last_seen', { ascending: false })

    return { sessions: data ?? [], currentId }
  } catch { return { sessions: [], currentId: null } }
}

export async function deleteSession(sessionId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return
  await supabase
    .from('user_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('user_id', user.id)
}

export async function deleteAllOtherSessions() {
  const supabase = await createClient()
  const { data: { user } }    = await supabase.auth.getUser()
  const { data: { session } } = await supabase.auth.getSession()
  if (!user || !session) return

  const payload   = parseJWTPayload(session.access_token)
  const currentId = (payload.session_id as string | undefined)
                 ?? `${user.id}_${payload.iat ?? ''}`

  await supabase
    .from('user_sessions')
    .delete()
    .eq('user_id', user.id)
    .neq('id', currentId)

  // Actually revoke the other Supabase auth sessions
  await supabase.auth.signOut({ scope: 'others' })
}
