'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase-browser'
import { Settings, LogOut, Sun, Moon, Monitor } from 'lucide-react'
import { getInitials, cn } from '@/lib/utils'
import { getPresetBackground, isPhotoUrl } from '@/lib/avatar-presets'
import { isFigureUrl, decodeFigureConfig } from '@/lib/avatar-figure'
import { AvatarFigure } from '@/components/ui/avatar-figure'
import { motion, AnimatePresence } from 'framer-motion'
import { useSettingsModal } from './settings-context'

type Theme = 'light' | 'dark' | 'midnight' | 'system'

const THEMES: { key: Theme; icon: React.ElementType; label: string }[] = [
  { key: 'light',  icon: Sun,     label: 'Light'  },
  { key: 'dark',   icon: Moon,    label: 'Dark'   },
  { key: 'system', icon: Monitor, label: 'System' },
]

const ALL_VARS = [
  '--color-canvas','--color-surface','--color-elevated','--color-accent',
  '--color-accent-hover','--color-ink','--color-muted','--color-faint',
  '--color-line','--color-danger','--color-success','--color-warning',
]

const AVATAR_COLORS = [
  'bg-accent/15 text-accent',
  'bg-purple-500/15 text-purple-400',
  'bg-sky-500/15 text-sky-400',
  'bg-emerald-500/15 text-emerald-400',
  'bg-rose-500/15 text-rose-400',
]

export function AvatarMenu() {
  const router = useRouter()
  const { openSettings } = useSettingsModal()
  const [open, setOpen]     = useState(false)
  const [theme, setTheme]   = useState<Theme>('dark')
  const [profile, setProfile] = useState<{ name: string; email: string; avatar: string | null } | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const saved = (localStorage.getItem('theme') as Theme) || 'dark'
    setTheme(saved)

    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      supabase
        .from('users')
        .select('full_name, avatar_url')
        .eq('id', user.id)
        .single()
        .then(({ data }) => {
          setProfile({
            name:   data?.full_name ?? user.email ?? 'User',
            email:  user.email ?? '',
            avatar: data?.avatar_url ?? null,
          })
        })
    })
  }, [])

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  // Sync avatar changes from the settings customizer in real-time
  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ avatarUrl: string | null }>
      setProfile(p => p ? { ...p, avatar: custom.detail.avatarUrl } : p)
    }
    window.addEventListener('avatar-updated', handler)
    return () => window.removeEventListener('avatar-updated', handler)
  }, [])

  const applyTheme = (t: Theme) => {
    setTheme(t)
    localStorage.setItem('theme', t)
    ALL_VARS.forEach(v => document.documentElement.style.removeProperty(v))
    const resolved = t === 'system'
      ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
      : t
    document.documentElement.setAttribute('data-theme', resolved)
  }

  const handleSignOut = async () => {
    setOpen(false)
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const initials   = profile?.name ? getInitials(profile.name) : '?'
  const colorClass = profile?.name
    ? AVATAR_COLORS[profile.name.charCodeAt(0) % AVATAR_COLORS.length]
    : AVATAR_COLORS[0]
  const presetBg   = getPresetBackground(profile?.avatar)
  const showPhoto  = isPhotoUrl(profile?.avatar)
  const figureCfg  = isFigureUrl(profile?.avatar) ? decodeFigureConfig(profile?.avatar) : null

  return (
    <div className="relative" ref={ref}>
      {/* Avatar button */}
      <button
        onClick={() => setOpen(v => !v)}
        aria-label="Account menu"
        className="flex h-9 w-9 items-center justify-center rounded-xl overflow-hidden hover:scale-[1.08] transition-transform duration-200 ease-out ring-1 ring-transparent hover:ring-line"
      >
        {showPhoto ? (
          <img src={profile!.avatar!} alt={profile!.name} className="h-full w-full object-cover" />
        ) : figureCfg ? (
          <AvatarFigure config={figureCfg} size={36} crop />
        ) : (
          <div
            className={cn('h-full w-full flex items-center justify-center text-xs font-bold', !presetBg && colorClass)}
            style={presetBg ? { background: presetBg, color: 'white' } : undefined}
          >
            {initials}
          </div>
        )}
      </button>

      {/* Dropdown */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.95, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0,  scale: 1,    filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -8, scale: 0.95, filter: 'blur(4px)' }}
            transition={{ type: 'spring', stiffness: 340, damping: 26 }}
            className="absolute right-0 top-full mt-2 w-72 z-50 rounded-2xl border border-line bg-surface/95 backdrop-blur-xl shadow-2xl overflow-hidden"
          >
            {/* User info */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-line">
              <div
                className={cn('flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold flex-shrink-0 overflow-hidden', !showPhoto && !presetBg && !figureCfg && colorClass)}
                style={!figureCfg && presetBg ? { background: presetBg, color: 'white' } : undefined}
              >
                {showPhoto
                  ? <img src={profile!.avatar!} alt={profile!.name} className="h-full w-full object-cover" />
                  : figureCfg
                    ? <AvatarFigure config={figureCfg} size={40} crop />
                    : initials
                }
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink truncate">{profile?.name ?? '…'}</p>
                <p className="text-xs text-faint truncate">{profile?.email ?? ''}</p>
              </div>
            </div>

            {/* Appearance */}
            <div className="px-4 py-3 border-b border-line">
              <p className="text-[10px] font-bold uppercase tracking-widest text-faint mb-2.5">Appearance</p>

              {/* Light / Dark / System */}
              <div className="flex items-center bg-elevated border border-line rounded-xl p-1 gap-0.5">
                {THEMES.map(({ key, icon: Icon, label }) => (
                  <button
                    key={key}
                    onClick={() => applyTheme(key)}
                    className={cn(
                      'flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition-all',
                      theme === key
                        ? 'bg-accent text-white shadow-sm'
                        : 'text-muted hover:text-ink'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>

              {/* Midnight */}
              <button
                onClick={() => applyTheme('midnight')}
                className={cn(
                  'mt-1.5 w-full flex items-center gap-3 px-3 py-2 rounded-xl transition-all text-sm font-medium',
                  theme === 'midnight'
                    ? 'bg-[#1E2438] border border-[#818CF8]/40 text-[#E8EAFF]'
                    : 'text-muted hover:bg-elevated hover:text-ink'
                )}
              >
                <div className="flex gap-1">
                  {['#0D1117', '#161B2A', '#1E2438', '#818CF8'].map(c => (
                    <div key={c} className="h-3.5 w-3.5 rounded-full border border-white/10" style={{ background: c }} />
                  ))}
                </div>
                Midnight
              </button>
            </div>

            {/* Actions */}
            <div className="p-2">
              <button
                onClick={() => { setOpen(false); openSettings() }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-muted hover:text-ink hover:bg-elevated/60 transition-colors"
              >
                <Settings className="h-4 w-4 text-faint flex-shrink-0" />
                Settings
              </button>
              <button
                onClick={handleSignOut}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-danger hover:bg-danger/10 transition-colors"
              >
                <LogOut className="h-4 w-4 flex-shrink-0" />
                Sign out
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
