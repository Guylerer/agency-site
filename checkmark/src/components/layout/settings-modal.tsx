'use client'

import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import { createClient } from '@/lib/supabase-browser'
import { getUserSessions } from '@/app/actions/profile'
import { SettingsClient } from '@/app/(dashboard)/settings/settings-client'
import { useSettingsModal } from './settings-context'

const MANAGER_ROLES = ['owner', 'ceo', 'co_owner', 'senior_manager', 'manager', 'field_manager']

type SettingsData = Parameters<typeof SettingsClient>[0]

export function SettingsModal() {
  const { open, closeSettings } = useSettingsModal()
  const [mounted, setMounted] = useState(false)
  const [data, setData] = useState<SettingsData | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => { setMounted(true) }, [])

  // Lock scroll while open
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  // Fetch settings data when modal opens (once per session)
  useEffect(() => {
    if (!open || data) return
    fetchData()
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  // Keep cached avatar_url in sync so re-opening the modal shows the correct avatar
  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ avatarUrl: string | null }>
      setData(d => d ? { ...d, user: { ...d.user, avatar_url: custom.detail.avatarUrl } } : d)
    }
    window.addEventListener('avatar-updated', handler)
    return () => window.removeEventListener('avatar-updated', handler)
  }, [])

  const fetchData = async () => {
    setLoading(true)
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const [profileRes, sessionRes] = await Promise.all([
        supabase
          .from('users')
          .select('full_name, role, position, department, phone, avatar_url, company_id, mobile_phone, location, birthday, work_anniversary, work_status, disable_notif_ooo, hide_online, notification_prefs')
          .eq('id', user.id)
          .single(),
        getUserSessions(),
      ])

      const profile = profileRes.data
      if (!profile?.company_id) return

      const { data: company } = await supabase
        .from('companies')
        .select('name, industry')
        .eq('id', profile.company_id)
        .single()

      let teamMembers: SettingsData['teamMembers'] = []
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

      setData({
        user: {
          id:               user.id,
          email:            user.email ?? '',
          full_name:        profile.full_name        ?? '',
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
        },
        company: company ?? null,
        teamMembers,
        sessions:         sessionRes.sessions,
        currentSessionId: sessionRes.currentId,
      })
    } finally {
      setLoading(false)
    }
  }

  if (!mounted) return null

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 lg:p-8">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={closeSettings}
          />

          {/* Modal panel */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1,    y: 0  }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="relative z-10 w-full max-w-5xl bg-canvas rounded-2xl shadow-2xl border border-line overflow-hidden flex flex-col"
            style={{ height: 'min(85vh, 780px)' }}
          >
            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-line flex-shrink-0">
              <h2 className="text-base font-semibold text-ink">Settings</h2>
              <button
                onClick={closeSettings}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-faint hover:text-ink hover:bg-elevated transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-hidden">
              {loading ? (
                <div className="flex items-center justify-center h-full">
                  <div className="h-6 w-6 border-2 border-line border-t-accent rounded-full animate-spin" />
                </div>
              ) : data ? (
                <SettingsClient {...data} isModal />
              ) : null}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  )
}
