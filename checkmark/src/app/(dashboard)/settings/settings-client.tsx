'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase-browser'
import {
  updateProfile, updateWorkStatus,
  updateNotificationPrefs, changeEmail,
  deleteSession, deleteAllOtherSessions,
} from '@/app/actions/profile'
import { TopBar } from '@/components/layout/top-bar'
import { getInitials, cn } from '@/lib/utils'
import {
  User, Phone, Mail, Building2, Briefcase,
  Loader2, X, Bell, Globe,
  Lock, Clock, Eye, LogOut, ChevronRight, ChevronLeft,
  MapPin, Smartphone, Pencil, Activity, CalendarDays,
  Monitor, Check, AlertCircle, CheckSquare, MessageSquare,
  AtSign, AlarmClock, Folder, Receipt, Target, Users,
  BarChart3, DollarSign, TrendingUp, Cake, CalendarCheck, Laptop, Smartphone as SmartphoneIcon,
} from 'lucide-react'
import {
  CustomThemeEditor, applyCustomTheme,
  DARK_DEFAULTS, LIGHT_DEFAULTS,
  type CustomTheme,
} from '@/components/settings/custom-theme-editor'
import { AnimatePresence } from 'framer-motion'
import { getPresetBackground } from '@/lib/avatar-presets'
import { isFigureUrl, decodeFigureConfig } from '@/lib/avatar-figure'
import { AvatarCustomizer } from '@/components/settings/avatar-customizer'
import { FigureCustomizer } from '@/components/settings/figure-customizer'
import { AvatarFigure } from '@/components/ui/avatar-figure'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

type Theme = 'light' | 'dark' | 'midnight' | 'custom' | 'system'
type Tab = 'personal' | 'status' | 'notifications' | 'language' | 'password' | 'sessions'

interface SettingsUser {
  id: string
  email: string
  full_name: string
  role: string
  position?: string | null
  department?: string | null
  phone?: string | null
  avatar_url?: string | null
  mobile_phone: string
  location: string
  birthday: string
  work_anniversary: string
  work_status: string
  disable_notif_ooo: boolean
  hide_online: boolean
  notification_prefs: Record<string, boolean>
}

interface TeamMember {
  id: string
  full_name: string
  role: string
  work_status: string
  hide_online: boolean
  avatar_url?: string | null
}

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const roleLabels: Record<string, string> = {
  owner: 'Owner', ceo: 'CEO', senior_manager: 'Senior Manager',
  manager: 'Manager', field_manager: 'Manager', worker: 'Worker',
  co_owner: 'Co Owner',
}

const avatarColors = [
  'bg-accent/15 text-accent',
  'bg-purple-500/15 text-purple-400',
  'bg-sky-500/15 text-sky-400',
  'bg-emerald-500/15 text-emerald-400',
  'bg-rose-500/15 text-rose-400',
]

const WORK_STATUSES = [
  { id: 'office',  label: 'In the office',     color: 'bg-emerald-400' },
  { id: 'wfh',     label: 'Working from home',  color: 'bg-sky-400' },
  { id: 'sick',    label: 'Out sick',           color: 'bg-amber-400' },
  { id: 'break',   label: 'On break',           color: 'bg-yellow-400' },
  { id: 'ooo',     label: 'Out of office',      color: 'bg-orange-400' },
  { id: 'outside', label: 'Working outside',    color: 'bg-blue-400' },
  { id: 'family',  label: 'Family time',        color: 'bg-pink-400' },
  { id: 'dnd',     label: 'Do not disturb',     color: 'bg-rose-400' },
]

const STATUS_COLOR: Record<string, string> = Object.fromEntries(
  WORK_STATUSES.map(s => [s.id, s.color])
)

const NOTIF_ITEMS: {
  key: string; label: string; sub: string
  icon: React.ElementType; iconBg: string; iconColor: string
  managerOnly?: boolean
}[] = [
  { key: 'task_assigned',    icon: CheckSquare,   iconBg: 'bg-accent/15',       iconColor: 'text-accent',       label: 'Task assigned',        sub: 'When someone assigns you a task' },
  { key: 'task_approved',    icon: Check,         iconBg: 'bg-emerald-500/15',  iconColor: 'text-emerald-400',  label: 'Task approved',        sub: 'When your task gets approved' },
  { key: 'task_rejected',    icon: X,             iconBg: 'bg-rose-500/15',     iconColor: 'text-rose-400',     label: 'Task rejected',        sub: 'When your task is rejected' },
  { key: 'task_overdue',     icon: Clock,         iconBg: 'bg-amber-500/15',    iconColor: 'text-amber-400',    label: 'Task overdue',         sub: 'When a task you own passes its due date' },
  { key: 'task_comment',     icon: MessageSquare, iconBg: 'bg-sky-500/15',      iconColor: 'text-sky-400',      label: 'Task comment',         sub: 'When someone comments on your task' },
  { key: 'mention',          icon: AtSign,        iconBg: 'bg-purple-500/15',   iconColor: 'text-purple-400',   label: 'Mentioned',            sub: "When you're mentioned in a task or note" },
  { key: 'project_assigned', icon: Folder,        iconBg: 'bg-indigo-500/15',   iconColor: 'text-indigo-400',   label: 'Project assigned',     sub: "When you're added to a project" },
  { key: 'reminder',         icon: AlarmClock,    iconBg: 'bg-teal-500/15',     iconColor: 'text-teal-400',     label: 'Reminder triggered',   sub: 'When one of your reminders fires' },
  { key: 'new_member',       icon: Users,         iconBg: 'bg-violet-500/15',   iconColor: 'text-violet-400',   label: 'New team member',      sub: 'When someone joins your company' },
  { key: 'invoice_overdue',  icon: Receipt,       iconBg: 'bg-orange-500/15',   iconColor: 'text-orange-400',   label: 'Invoice overdue',      sub: 'When a client invoice becomes overdue',       managerOnly: true },
  { key: 'budget_alert',     icon: Target,        iconBg: 'bg-pink-500/15',     iconColor: 'text-pink-400',     label: 'Budget alert',         sub: 'When a budget category exceeds its limit',    managerOnly: true },
]

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: 'personal',      label: 'Personal info',     icon: User },
  { id: 'status',        label: 'Working status',    icon: Activity },
  { id: 'notifications', label: 'Notifications',     icon: Bell },
  { id: 'language',      label: 'Language & region', icon: Globe },
  { id: 'password',      label: 'Password',          icon: Lock },
  { id: 'sessions',      label: 'Session history',   icon: Clock },
]

// ─────────────────────────────────────────────────────────────────────────────
// DatePickerField — custom branded calendar popup
// ─────────────────────────────────────────────────────────────────────────────

function DatePickerField({
  value, onChange, placeholder = 'Add a date',
}: {
  value: string
  onChange: (iso: string) => void
  placeholder?: string
}) {
  const [open, setOpen] = useState(false)
  const [viewDate, setViewDate] = useState(() => {
    if (value) return new Date(value + 'T00:00:00')
    return new Date()
  })
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const today    = new Date()
  const selected = value ? new Date(value + 'T00:00:00') : null
  const year     = viewDate.getFullYear()
  const month    = viewDate.getMonth()
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const monthLabel  = viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  const displayValue = selected
    ? selected.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : placeholder

  const handleDay = (day: number) => {
    const d = new Date(year, month, day)
    onChange(d.toISOString().split('T')[0])
    setOpen(false)
  }

  const prevMonth = () => setViewDate(new Date(year, month - 1, 1))
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1))

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className={cn(
          'text-xs font-medium mt-0.5 px-2 py-1 rounded-lg border transition-colors',
          selected
            ? 'border-accent/40 bg-accent/8 text-accent hover:bg-accent/15'
            : 'border-line bg-elevated text-faint hover:text-muted hover:border-accent/40'
        )}
      >
        {displayValue}
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-2 z-50 w-64 bg-elevated border border-line rounded-2xl shadow-2xl p-4">
          {/* Header */}
          <div className="flex items-center justify-between mb-3">
            <button onClick={prevMonth} className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-surface transition-colors">
              <ChevronLeft className="h-4 w-4 text-faint" />
            </button>
            <span className="text-xs font-bold text-ink">{monthLabel}</span>
            <button onClick={nextMonth} className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-surface transition-colors">
              <ChevronRight className="h-4 w-4 text-faint" />
            </button>
          </div>

          {/* Day headers */}
          <div className="grid grid-cols-7 mb-1">
            {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => (
              <div key={d} className="text-center text-[10px] font-semibold text-faint py-1">{d}</div>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-y-0.5">
            {Array.from({ length: firstDay }, (_, i) => <div key={`e-${i}`} />)}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const day = i + 1
              const isToday    = today.getFullYear()    === year && today.getMonth()    === month && today.getDate()    === day
              const isSel      = selected && selected.getFullYear() === year && selected.getMonth() === month && selected.getDate() === day
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => handleDay(day)}
                  className={cn(
                    'mx-auto flex h-8 w-8 items-center justify-center rounded-lg text-xs font-medium transition-colors',
                    isSel      ? 'bg-accent text-white' :
                    isToday    ? 'border border-accent/50 text-accent' :
                    'text-muted hover:bg-surface hover:text-ink'
                  )}
                >
                  {day}
                </button>
              )
            })}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-line">
            <button
              type="button"
              onClick={() => { onChange(''); setOpen(false) }}
              className="text-xs text-faint hover:text-muted transition-colors"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => {
                const t = new Date()
                setViewDate(new Date(t.getFullYear(), t.getMonth(), 1))
                handleDay(t.getDate())
              }}
              className="text-xs font-semibold text-accent hover:text-accent/80 transition-colors"
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Toggle — larger, properly aligned
// ─────────────────────────────────────────────────────────────────────────────

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-6 w-11 rounded-full flex-shrink-0 transition-colors duration-200',
        checked ? 'bg-accent' : 'bg-elevated border border-line'
      )}
    >
      <span className={cn(
        'absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200',
        checked ? 'translate-x-5' : 'translate-x-0'
      )} />
    </button>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// ManagementTool row
// ─────────────────────────────────────────────────────────────────────────────

function ManagementTool({
  icon: Icon, iconBg, iconColor, label, sub, onClick,
}: {
  icon: React.ElementType; iconBg: string; iconColor: string
  label: string; sub: string; onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-4 px-5 py-4 hover:bg-elevated/60 transition-colors group"
    >
      <div className={cn('flex h-10 w-10 items-center justify-center rounded-xl flex-shrink-0', iconBg)}>
        <Icon className={cn('h-4 w-4', iconColor)} />
      </div>
      <div className="flex-1 text-left">
        <p className="text-sm font-semibold text-ink">{label}</p>
        <p className="text-xs text-faint">{sub}</p>
      </div>
      <ChevronRight className="h-4 w-4 text-faint group-hover:text-muted transition-colors" />
    </button>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// StatusDot
// ─────────────────────────────────────────────────────────────────────────────

function StatusDot({ status }: { status: string }) {
  const color = STATUS_COLOR[status] ?? 'bg-faint'
  const label = WORK_STATUSES.find(s => s.id === status)?.label ?? status
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium text-muted')}>
      <span className={cn('h-2 w-2 rounded-full flex-shrink-0', color)} />
      {label}
    </span>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// EditableContactField
// ─────────────────────────────────────────────────────────────────────────────

function EditableContactField({
  icon: Icon, label, value, placeholder, editMode, onChange,
}: {
  icon: React.ElementType; label: string; value: string; placeholder: string
  editMode: boolean; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="h-4 w-4 text-faint mt-0.5 flex-shrink-0" />
      <div className="flex-1">
        <p className="text-xs font-semibold text-ink">{label}</p>
        {editMode ? (
          <input
            value={value}
            onChange={onChange}
            placeholder={placeholder}
            className="text-xs text-muted bg-elevated border border-line rounded-lg outline-none w-full mt-1 px-2.5 py-1.5 focus:border-accent transition-colors placeholder:text-faint"
          />
        ) : (
          <p className={cn('text-xs', value ? 'text-muted' : 'text-faint')}>{value || placeholder}</p>
        )}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main client
// ─────────────────────────────────────────────────────────────────────────────

interface UserSession {
  id: string
  device_name: string
  ip: string | null
  created_at: string
  last_seen: string
}

export function SettingsClient({
  user,
  company,
  teamMembers = [],
  sessions: initialSessions = [],
  currentSessionId = null,
  isModal = false,
}: {
  user: SettingsUser
  company: { name: string; industry: string } | null
  teamMembers?: TeamMember[]
  sessions?: UserSession[]
  currentSessionId?: string | null
  isModal?: boolean
}) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<Tab>('personal')

  // ── personal edit ──
  const [editMode, setEditMode] = useState(false)
  const [form, setForm] = useState({
    full_name:        user.full_name,
    phone:            user.phone ?? '',
    mobile_phone:     user.mobile_phone,
    location:         user.location,
    department:       user.department ?? '',
    birthday:         user.birthday,
    work_anniversary: user.work_anniversary,
  })
  const [saving, setSaving]   = useState(false)
  const [saveMsg, setSaveMsg] = useState<{ ok: boolean; text: string } | null>(null)

  // email change
  const [newEmail, setNewEmail]       = useState(user.email)
  const [emailSaving, setEmailSaving] = useState(false)
  const [emailMsg, setEmailMsg]       = useState<{ ok: boolean; text: string } | null>(null)


  // working status
  const [workStatus, setWorkStatus]           = useState(user.work_status)
  const [disableNotifOOO, setDisableNotifOOO] = useState(user.disable_notif_ooo)
  const [hideOnline, setHideOnline]           = useState(user.hide_online)
  const [statusSaving, setStatusSaving]       = useState(false)
  const [statusMsg, setStatusMsg]             = useState<{ ok: boolean; text: string } | null>(null)

  // notifications
  const defaultPrefs = Object.fromEntries(
    NOTIF_ITEMS.map(n => [n.key, user.notification_prefs[n.key] ?? true])
  )
  const [notifPrefs, setNotifPrefs]   = useState<Record<string, boolean>>(defaultPrefs)
  const [notifSaving, setNotifSaving] = useState(false)

  // password
  const [pwCurrent, setPwCurrent]   = useState('')
  const [pwNew, setPwNew]           = useState('')
  const [pwConfirm, setPwConfirm]   = useState('')
  const [pwSaving, setPwSaving]     = useState(false)
  const [pwMsg, setPwMsg]           = useState<{ ok: boolean; text: string } | null>(null)
  const [resetSent, setResetSent]   = useState(false)
  const [resetSending, setResetSending] = useState(false)

  // theme
  const [theme, setTheme]             = useState<Theme>('dark')
  const [customTheme, setCustomTheme] = useState<CustomTheme>(DARK_DEFAULTS)

  // sign out
  const [signingOut, setSigningOut] = useState(false)

  // sessions
  const [sessions, setSessions] = useState<UserSession[]>(initialSessions)
  const [deletingSession, setDeletingSession] = useState<string | null>(null)

  // avatar customizer
  type CustomizerMode = 'color' | 'figure' | null
  const [customizerMode, setCustomizerMode]     = useState<CustomizerMode>(null)
  const [currentAvatarUrl, setCurrentAvatarUrl] = useState(user.avatar_url ?? null)

  useEffect(() => {
    const saved = (localStorage.getItem('theme') as Theme) || 'dark'
    setTheme(saved)
    try {
      const raw = localStorage.getItem('custom-theme')
      if (raw) setCustomTheme(JSON.parse(raw) as CustomTheme)
    } catch { /* ignore */ }
  }, [])

  const ALL_VARS = [
    '--color-canvas','--color-surface','--color-elevated','--color-accent',
    '--color-accent-hover','--color-ink','--color-muted','--color-faint',
    '--color-line','--color-danger','--color-success','--color-warning',
  ]

  const applyTheme = (t: Theme) => {
    setTheme(t)
    localStorage.setItem('theme', t)
    if (t !== 'custom') ALL_VARS.forEach(v => document.documentElement.style.removeProperty(v))
    const resolved = t === 'system'
      ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : t
    document.documentElement.setAttribute('data-theme', resolved)
    if (t === 'custom') applyCustomTheme(customTheme)
  }

  const handleCustomChange = (t: CustomTheme) => {
    setCustomTheme(t)
    localStorage.setItem('custom-theme', JSON.stringify(t))
    applyCustomTheme(t)
  }

  const handleCustomReset = (base: 'dark' | 'light') => {
    const defaults = base === 'dark' ? DARK_DEFAULTS : LIGHT_DEFAULTS
    setCustomTheme(defaults)
    localStorage.setItem('custom-theme', JSON.stringify(defaults))
    applyCustomTheme(defaults)
  }


  const resetForm = () => setForm({
    full_name:        user.full_name,
    phone:            user.phone ?? '',
    mobile_phone:     user.mobile_phone,
    location:         user.location,
    department:       user.department ?? '',
    birthday:         user.birthday,
    work_anniversary: user.work_anniversary,
  })

  const handleSave = async () => {
    if (!form.full_name.trim()) { setSaveMsg({ ok: false, text: 'Name is required' }); return }
    setSaving(true); setSaveMsg(null)
    try {
      await updateProfile({
        full_name:        form.full_name,
        phone:            form.phone,
        mobile_phone:     form.mobile_phone,
        location:         form.location,
        department:       form.department,
        birthday:         form.birthday || null,
        work_anniversary: form.work_anniversary || null,
      })
      setSaveMsg({ ok: true, text: 'Saved!' })
      setEditMode(false)
      router.refresh()
    } catch (e: unknown) {
      setSaveMsg({ ok: false, text: e instanceof Error ? e.message : 'Failed to save' })
    } finally { setSaving(false) }
  }

  const handleEmailChange = async () => {
    if (!newEmail || newEmail === user.email) return
    setEmailSaving(true); setEmailMsg(null)
    try {
      await changeEmail(newEmail)
      setEmailMsg({ ok: true, text: 'Check your new email inbox for a confirmation link.' })
    } catch (e: unknown) {
      setEmailMsg({ ok: false, text: e instanceof Error ? e.message : 'Failed to update email' })
    } finally { setEmailSaving(false) }
  }

  const handleStatusSave = async () => {
    setStatusSaving(true); setStatusMsg(null)
    try {
      await updateWorkStatus({ work_status: workStatus, disable_notif_ooo: disableNotifOOO, hide_online: hideOnline })
      setStatusMsg({ ok: true, text: 'Status updated!' })
    } catch (e: unknown) {
      setStatusMsg({ ok: false, text: e instanceof Error ? e.message : 'Failed to save' })
    } finally { setStatusSaving(false) }
  }

  const handleNotifToggle = async (key: string, val: boolean) => {
    const next = { ...notifPrefs, [key]: val }
    setNotifPrefs(next)
    setNotifSaving(true)
    try { await updateNotificationPrefs(next) }
    finally { setNotifSaving(false) }
  }

  const handlePasswordSave = async () => {
    setPwMsg(null)
    if (!pwCurrent) { setPwMsg({ ok: false, text: 'Enter your current password first' }); return }
    if (!pwNew)     { setPwMsg({ ok: false, text: 'New password is required' }); return }
    if (pwNew.length < 6) { setPwMsg({ ok: false, text: 'Password must be at least 6 characters' }); return }
    if (pwNew !== pwConfirm) { setPwMsg({ ok: false, text: 'Passwords do not match' }); return }
    setPwSaving(true)
    try {
      const supabase = createClient()
      // Verify current password by re-authenticating
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: pwCurrent,
      })
      if (signInError) { setPwMsg({ ok: false, text: 'Current password is incorrect' }); return }
      const { error } = await supabase.auth.updateUser({ password: pwNew })
      if (error) throw error
      setPwMsg({ ok: true, text: 'Password updated successfully!' })
      setPwCurrent(''); setPwNew(''); setPwConfirm('')
    } catch (e: unknown) {
      setPwMsg({ ok: false, text: e instanceof Error ? e.message : 'Failed to update password' })
    } finally { setPwSaving(false) }
  }

  const handleResetPassword = async () => {
    setResetSending(true)
    try {
      const supabase = createClient()
      await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: `${window.location.origin}/settings`,
      })
      setResetSent(true)
    } finally { setResetSending(false) }
  }

  const handleSignOut = async () => {
    setSigningOut(true)
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const handleSignOutAll = async () => {
    setSigningOut(true)
    const supabase = createClient()
    await supabase.auth.signOut({ scope: 'global' })
    router.push('/login')
    router.refresh()
  }

  const handleDeleteSession = async (sessionId: string) => {
    setDeletingSession(sessionId)
    try {
      if (sessionId === currentSessionId) {
        // Signing out current session — navigate away
        await deleteSession(sessionId)
        const supabase = createClient()
        await supabase.auth.signOut({ scope: 'local' })
        router.push('/login')
      } else {
        await deleteSession(sessionId)
        setSessions(s => s.filter(x => x.id !== sessionId))
      }
    } finally { setDeletingSession(null) }
  }

  const handleSignOutOthers = async () => {
    setSigningOut(true)
    try {
      await deleteAllOtherSessions()
      setSessions(s => s.filter(x => x.id === currentSessionId))
    } finally { setSigningOut(false) }
  }

  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(f => ({ ...f, [field]: e.target.value }))

  const avatarColor  = avatarColors[user.full_name.charCodeAt(0) % avatarColors.length]
  const currentBg    = getPresetBackground(currentAvatarUrl)
  const figureCfg    = isFigureUrl(currentAvatarUrl) ? decodeFigureConfig(currentAvatarUrl) : null
  const isManager = ['owner', 'ceo', 'senior_manager', 'manager', 'field_manager', 'co_owner'].includes(user.role)
  const isOwner   = ['owner', 'co_owner'].includes(user.role)
  const level     = isOwner ? 5 : isManager ? 3 : 1

  // ─── visible notifications for this user's level ───
  const visibleNotifs = NOTIF_ITEMS.filter(n => !n.managerOnly || isManager)

  return (
    <div className="flex flex-col h-full">
      {!isModal && <TopBar />}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Left nav ── */}
        <aside className="w-52 flex-shrink-0 border-r border-line px-3 py-6 space-y-0.5 overflow-y-auto">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={cn(
                'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors text-left',
                activeTab === id
                  ? 'bg-accent/15 text-accent font-semibold'
                  : 'text-muted hover:text-ink hover:bg-elevated/60'
              )}
            >
              <Icon className="h-4 w-4 flex-shrink-0" />
              {label}
            </button>
          ))}
          <div className="pt-4 mt-4 border-t border-line">
            <button
              onClick={handleSignOut}
              disabled={signingOut}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-danger hover:bg-danger/10 transition-colors"
            >
              <LogOut className="h-4 w-4 flex-shrink-0" />
              Sign out
            </button>
          </div>
        </aside>

        {/* ── Right content ── */}
        <main className="flex-1 overflow-y-auto px-8 py-8">

          {/* ───── PERSONAL INFO ───── */}
          {activeTab === 'personal' && (
            <div className="max-w-3xl space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-ink">Personal info</h2>
                {!editMode ? (
                  <button
                    onClick={() => { setEditMode(true); setSaveMsg(null) }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line text-sm text-muted hover:text-ink hover:bg-elevated transition-colors"
                  >
                    <Pencil className="h-3.5 w-3.5" />Edit
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => { setEditMode(false); resetForm() }}
                      className="px-3 py-1.5 rounded-lg text-sm text-muted border border-line hover:bg-elevated transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSave}
                      disabled={saving}
                      className="flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-semibold bg-accent text-white hover:bg-accent-hover disabled:opacity-60 transition-colors"
                    >
                      {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}Save changes
                    </button>
                    {saveMsg && (
                      <p className={cn('text-xs', saveMsg.ok ? 'text-success' : 'text-danger')}>{saveMsg.text}</p>
                    )}
                  </div>
                )}
              </div>

              {/* Main profile card */}
              <div className="bg-surface rounded-xl border border-line p-6">
                <div className="flex gap-6">
                  {/* Avatar — click to open customizer */}
                  <div className="flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => setCustomizerMode(m => m ? null : (figureCfg ? 'figure' : 'color'))}
                      className="group relative block"
                      aria-label={customizerMode ? 'Close avatar editor' : 'Customize avatar'}
                    >
                      <div
                        className={cn(
                          'h-20 w-20 flex items-center justify-center rounded-2xl select-none overflow-hidden transition-all duration-300',
                          !figureCfg && !currentBg && avatarColor,
                          customizerMode && 'ring-2 ring-accent/50'
                        )}
                        style={!figureCfg && currentBg ? { background: currentBg } : undefined}
                      >
                        {figureCfg ? (
                          <AvatarFigure config={figureCfg} size={80} crop />
                        ) : (
                          <span className={cn('text-2xl font-bold', currentBg && 'text-white')}>
                            {getInitials(user.full_name)}
                          </span>
                        )}
                      </div>
                      <div className="absolute inset-0 rounded-2xl flex items-center justify-center transition-all duration-200 bg-black/0 group-hover:bg-black/30">
                        <Pencil className="h-5 w-5 text-white drop-shadow-sm opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
                      </div>
                    </button>
                  </div>

                  {/* Name + role + schedule */}
                  <div className="flex-1 min-w-0">
                    {editMode ? (
                      <input
                        value={form.full_name}
                        onChange={set('full_name')}
                        autoFocus
                        className="text-2xl font-bold text-ink bg-elevated border border-line rounded-xl outline-none w-full px-3 py-1.5 focus:border-accent transition-colors mb-1"
                      />
                    ) : (
                      <h3 className="text-2xl font-bold text-ink">{user.full_name}</h3>
                    )}
                    <p className="text-sm text-faint mt-0.5">{user.position ?? 'Add a job title'}</p>
                    <span className="inline-block mt-2 text-xs font-semibold px-2.5 py-1 rounded-full bg-accent/15 text-accent">
                      {roleLabels[user.role] ?? user.role}
                    </span>
                    <div className="mt-4 flex items-center gap-2 text-sm text-faint">
                      <CalendarDays className="h-4 w-4" />
                      <span>Work schedule:</span>
                      <button
                        onClick={() => router.push('/calendar')}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-line text-xs font-medium text-muted hover:text-ink hover:bg-elevated transition-colors"
                      >
                        View calendar
                      </button>
                    </div>
                  </div>

                  {/* Contact fields */}
                  <div className="flex-shrink-0 space-y-3 min-w-[220px]">
                    {/* Email */}
                    <div className="flex items-start gap-2">
                      <Mail className="h-4 w-4 text-faint mt-0.5 flex-shrink-0" />
                      <div className="flex-1">
                        <p className="text-xs font-semibold text-ink">Email</p>
                        {editMode ? (
                          <div className="flex items-center gap-1 mt-1">
                            <input
                              value={newEmail}
                              onChange={e => setNewEmail(e.target.value)}
                              type="email"
                              className="text-xs text-muted bg-elevated border border-line rounded-lg outline-none flex-1 px-2.5 py-1.5 focus:border-accent transition-colors"
                            />
                            {newEmail !== user.email && (
                              <button onClick={handleEmailChange} disabled={emailSaving} className="text-accent flex-shrink-0">
                                {emailSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                              </button>
                            )}
                          </div>
                        ) : (
                          <p className="text-xs text-muted">{user.email}</p>
                        )}
                        {emailMsg && (
                          <p className={cn('text-[10px] mt-0.5', emailMsg.ok ? 'text-success' : 'text-danger')}>{emailMsg.text}</p>
                        )}
                      </div>
                    </div>

                    <EditableContactField icon={Smartphone} label="Mobile"   value={form.mobile_phone} placeholder="Add mobile"   editMode={editMode} onChange={set('mobile_phone')} />
                    <EditableContactField icon={Phone}      label="Phone"    value={form.phone}        placeholder="Add phone"    editMode={editMode} onChange={set('phone')} />
                    <EditableContactField icon={MapPin}     label="Location" value={form.location}     placeholder="Add location" editMode={editMode} onChange={set('location')} />
                  </div>
                </div>
              </div>

              {/* Avatar customizer panel */}
              <AnimatePresence mode="wait">
                {customizerMode === 'color' && (
                  <AvatarCustomizer
                    key="color"
                    initials={getInitials(user.full_name)}
                    autoColorClass={avatarColor}
                    currentPresetKey={currentAvatarUrl?.startsWith('cfg:') ? currentAvatarUrl.slice(4) : null}
                    onSaved={(newUrl) => { setCurrentAvatarUrl(newUrl); setCustomizerMode(null) }}
                    onCancel={() => setCustomizerMode(null)}
                    onCreateFigure={() => setCustomizerMode('figure')}
                  />
                )}
                {customizerMode === 'figure' && (
                  <FigureCustomizer
                    key="figure"
                    currentAvatarUrl={currentAvatarUrl}
                    onSaved={(newUrl) => { setCurrentAvatarUrl(newUrl); setCustomizerMode(null) }}
                    onCancel={() => setCustomizerMode(null)}
                    onBack={() => setCustomizerMode('color')}
                  />
                )}
              </AnimatePresence>

              {/* Bottom row */}
              <div className="grid grid-cols-2 gap-4">
                {/* Dates card */}
                <div className="bg-surface rounded-xl border border-line p-5 space-y-5">
                  {/* Birthday */}
                  <div className="flex items-start gap-3">
                    <div className="h-9 w-9 flex items-center justify-center rounded-xl bg-pink-500/15 flex-shrink-0">
                      <Cake className="h-4 w-4 text-pink-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-ink">Birthday</p>
                      {editMode ? (
                        <DatePickerField
                          value={form.birthday}
                          onChange={v => setForm(f => ({ ...f, birthday: v }))}
                          placeholder="Add birthday"
                        />
                      ) : (
                        <p className="text-xs text-faint mt-0.5">
                          {user.birthday
                            ? new Date(user.birthday + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
                            : 'Not set'}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-line" />

                  {/* Work anniversary */}
                  <div className="flex items-start gap-3">
                    <div className="h-9 w-9 flex items-center justify-center rounded-xl bg-sky-500/15 flex-shrink-0">
                      <CalendarCheck className="h-4 w-4 text-sky-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-ink">Work anniversary</p>
                      {editMode ? (
                        <DatePickerField
                          value={form.work_anniversary}
                          onChange={v => setForm(f => ({ ...f, work_anniversary: v }))}
                          placeholder="Add anniversary"
                        />
                      ) : (
                        <p className="text-xs text-faint mt-0.5">
                          {user.work_anniversary
                            ? new Date(user.work_anniversary + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
                            : 'Not set'}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Dept + company */}
                <div className="bg-surface rounded-xl border border-line p-5 space-y-5">
                  <div className="flex items-start gap-3">
                    <Building2 className="h-5 w-5 text-faint mt-0.5 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-ink">Department</p>
                      {editMode ? (
                        <input value={form.department} onChange={set('department')} placeholder="e.g. Operations"
                          className="text-xs text-muted bg-elevated border border-line rounded-lg outline-none w-full mt-1 px-2.5 py-1.5 focus:border-accent transition-colors placeholder:text-faint" />
                      ) : (
                        <p className="text-xs text-faint mt-0.5">{user.department || 'Not set'}</p>
                      )}
                    </div>
                  </div>
                  {company && (
                    <>
                      <div className="border-t border-line" />
                      <div className="flex items-start gap-3">
                        <Briefcase className="h-5 w-5 text-faint mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-ink">{company.name}</p>
                          <p className="text-xs text-faint mt-0.5">{company.industry}</p>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Management tools */}
              {isManager && (
                <div className="bg-surface rounded-xl border border-line overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-line">
                    <p className="text-xs font-bold text-faint uppercase tracking-wider">Management tools</p>
                  </div>
                  <div className="divide-y divide-line">
                    <ManagementTool
                      icon={Eye}
                      iconBg="bg-accent/15"
                      iconColor="text-accent"
                      label="Preview Worker View"
                      sub="See exactly what your workers see"
                      onClick={() => router.push('/my-tasks?preview=true')}
                    />
                    <ManagementTool
                      icon={BarChart3}
                      iconBg="bg-purple-500/15"
                      iconColor="text-purple-400"
                      label="Reports"
                      sub="View team performance and activity analytics"
                      onClick={() => router.push('/reports')}
                    />
                    {level >= 3 && (
                      <ManagementTool
                        icon={TrendingUp}
                        iconBg="bg-sky-500/15"
                        iconColor="text-sky-400"
                        label="Finance Overview"
                        sub="Revenue, expenses, and financial health"
                        onClick={() => router.push('/finance')}
                      />
                    )}
                    <ManagementTool
                      icon={DollarSign}
                      iconBg="bg-amber-500/15"
                      iconColor="text-amber-400"
                      label="Salary Management"
                      sub="Manage payroll and employee compensation"
                      onClick={() => router.push('/salary')}
                    />
                    {isOwner && (
                      <ManagementTool
                        icon={Users}
                        iconBg="bg-emerald-500/15"
                        iconColor="text-emerald-400"
                        label="Manage Team"
                        sub="Add members, assign positions, manage access"
                        onClick={() => router.push('/team')}
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ───── WORKING STATUS ───── */}
          {activeTab === 'status' && (
            <div className="max-w-2xl space-y-5">
              <h2 className="text-2xl font-bold text-ink">Working status</h2>

              {/* Your status form */}
              <div className="bg-surface rounded-xl border border-line p-6 space-y-5">
                <p className="text-xs font-bold text-faint uppercase tracking-wider">Your status</p>
                <div className="grid grid-cols-2 gap-x-8 gap-y-3">
                  {WORK_STATUSES.map(s => (
                    <label key={s.id} className="flex items-center gap-3 cursor-pointer group" onClick={() => setWorkStatus(s.id)}>
                      <div className={cn(
                        'h-4 w-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors',
                        workStatus === s.id ? 'border-accent bg-accent' : 'border-line group-hover:border-accent/50'
                      )}>
                        {workStatus === s.id && <div className="h-1.5 w-1.5 rounded-full bg-white" />}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={cn('h-2 w-2 rounded-full flex-shrink-0', s.color)} />
                        <span className="text-sm text-ink">{s.label}</span>
                      </div>
                    </label>
                  ))}
                </div>
                <div className="pt-4 border-t border-line space-y-3">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input type="checkbox" checked={disableNotifOOO} onChange={e => setDisableNotifOOO(e.target.checked)} className="h-4 w-4 rounded border-line accent-accent" />
                    <span className="text-sm text-muted">Disable email and mobile notifications while not in the office</span>
                  </label>
                  <div>
                    <p className="text-sm font-semibold text-ink mb-2">Activity indication</p>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input type="checkbox" checked={hideOnline} onChange={e => setHideOnline(e.target.checked)} className="h-4 w-4 rounded border-line accent-accent" />
                      <span className="text-sm text-muted">Hide my online indicator from teammates</span>
                    </label>
                  </div>
                </div>
                <div className="flex items-center gap-3 pt-1">
                  <button onClick={handleStatusSave} disabled={statusSaving}
                    className="flex items-center gap-2 px-5 py-2 rounded-lg bg-accent text-white text-sm font-semibold hover:bg-accent-hover disabled:opacity-60 transition-colors">
                    {statusSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}Save status
                  </button>
                  {statusMsg && (
                    <span className={cn('text-sm', statusMsg.ok ? 'text-success' : 'text-danger')}>{statusMsg.text}</span>
                  )}
                </div>
              </div>

              {/* Team status — managers only */}
              {isManager && teamMembers.length > 0 && (
                <div className="bg-surface rounded-xl border border-line overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-line flex items-center justify-between">
                    <p className="text-xs font-bold text-faint uppercase tracking-wider">Team status</p>
                    <span className="text-xs text-faint">{teamMembers.length} members</span>
                  </div>
                  <div className="divide-y divide-line">
                    {teamMembers.map(member => (
                      <div key={member.id} className="flex items-center gap-3 px-5 py-3">
                        <div className={cn(
                          'h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0',
                          avatarColors[member.full_name.charCodeAt(0) % avatarColors.length]
                        )}>
                          {getInitials(member.full_name)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-ink truncate">{member.full_name}</p>
                          <p className="text-xs text-faint">{roleLabels[member.role] ?? member.role}</p>
                        </div>
                        {member.hide_online ? (
                          <span className="text-xs text-faint italic">Hidden</span>
                        ) : (
                          <StatusDot status={member.work_status} />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ───── NOTIFICATIONS ───── */}
          {activeTab === 'notifications' && (
            <div className="max-w-2xl space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-ink">Notifications</h2>
                {notifSaving && <Loader2 className="h-4 w-4 animate-spin text-faint" />}
              </div>

              {/* Desktop push */}
              <div className="bg-elevated/40 rounded-xl border border-line p-4 flex items-center gap-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-elevated border border-line flex-shrink-0">
                  <Monitor className="h-5 w-5 text-faint" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-ink">Desktop notifications</p>
                  <p className="text-xs text-faint">Receive browser push notifications on this device</p>
                </div>
                <button
                  onClick={() => typeof Notification !== 'undefined' && Notification.requestPermission()}
                  className="flex-shrink-0 px-4 py-1.5 rounded-lg bg-accent text-white text-sm font-semibold hover:bg-accent-hover transition-colors"
                >
                  Enable
                </button>
              </div>

              {/* In-app notification list */}
              <div className="bg-surface rounded-xl border border-line overflow-hidden">
                <div className="px-5 py-3.5 border-b border-line">
                  <p className="text-sm font-semibold text-ink">In-app notifications</p>
                  <p className="text-xs text-faint mt-0.5">Choose which events send you a notification</p>
                </div>
                {visibleNotifs.map((item, i) => {
                  const Icon = item.icon
                  return (
                    <div
                      key={item.key}
                      className={cn(
                        'flex items-center gap-4 px-5 py-3.5',
                        i < visibleNotifs.length - 1 && 'border-b border-line'
                      )}
                    >
                      <div className={cn('flex h-8 w-8 items-center justify-center rounded-lg flex-shrink-0', item.iconBg)}>
                        <Icon className={cn('h-4 w-4', item.iconColor)} />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-ink">{item.label}</p>
                          {item.managerOnly && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-accent/10 text-accent">Manager</span>
                          )}
                        </div>
                        <p className="text-xs text-faint">{item.sub}</p>
                      </div>
                      <Toggle
                        checked={notifPrefs[item.key] ?? true}
                        onChange={val => handleNotifToggle(item.key, val)}
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* ───── LANGUAGE & REGION ───── */}
          {activeTab === 'language' && (
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold text-ink mb-2">Language & region</h2>
              <p className="text-sm text-faint">More language options coming soon.</p>
            </div>
          )}

          {/* ───── PASSWORD ───── */}
          {activeTab === 'password' && (
            <div className="max-w-md space-y-5">
              <h2 className="text-2xl font-bold text-ink">Password</h2>
              <div className="bg-surface rounded-xl border border-line p-6 space-y-5">

                {/* Current password */}
                <div>
                  <label className="text-sm font-medium text-ink">Current password</label>
                  <input
                    type="password"
                    value={pwCurrent}
                    onChange={e => { setPwCurrent(e.target.value); setPwMsg(null) }}
                    placeholder="Enter current password"
                    autoComplete="new-password"
                    className="mt-1.5 w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-sm text-ink placeholder:text-faint outline-none focus:border-accent transition-colors"
                  />
                  <div className="mt-2">
                    {resetSent ? (
                      <p className="text-xs text-success flex items-center gap-1.5">
                        <Check className="h-3.5 w-3.5" />Reset link sent — check your email
                      </p>
                    ) : (
                      <>
                        <p className="text-xs text-faint">Forgot your password?</p>
                        <button
                          onClick={handleResetPassword}
                          disabled={resetSending}
                          className="text-xs text-accent hover:text-accent/80 transition-colors font-medium disabled:opacity-60"
                        >
                          {resetSending ? 'Sending…' : 'Reset password via email'}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="border-t border-line" />

                {/* New password — only active once current password is filled */}
                <div>
                  <label className={cn('text-sm font-medium transition-colors', pwCurrent ? 'text-ink' : 'text-faint')}>
                    New password
                  </label>
                  <input
                    type="password"
                    value={pwNew}
                    onChange={e => { setPwNew(e.target.value); setPwMsg(null) }}
                    placeholder="Enter new password"
                    disabled={!pwCurrent}
                    className="mt-1.5 w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-sm text-ink placeholder:text-faint outline-none focus:border-accent transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className={cn('text-sm font-medium transition-colors', pwCurrent ? 'text-ink' : 'text-faint')}>
                    Confirm new password
                  </label>
                  <input
                    type="password"
                    value={pwConfirm}
                    onChange={e => { setPwConfirm(e.target.value); setPwMsg(null) }}
                    placeholder="Confirm new password"
                    disabled={!pwCurrent}
                    className="mt-1.5 w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-sm text-ink placeholder:text-faint outline-none focus:border-accent transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  />
                </div>

                {pwMsg && (
                  <div className={cn('flex items-center gap-2 text-sm', pwMsg.ok ? 'text-success' : 'text-danger')}>
                    {pwMsg.ok ? <Check className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
                    {pwMsg.text}
                  </div>
                )}

                <button
                  onClick={handlePasswordSave}
                  disabled={pwSaving || !pwCurrent || !pwNew || !pwConfirm}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-accent text-white text-sm font-semibold hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  {pwSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save
                </button>
              </div>
            </div>
          )}

          {/* ───── SESSION HISTORY ───── */}
          {activeTab === 'sessions' && (
            <div className="max-w-2xl space-y-5">
              <div>
                <h2 className="text-2xl font-bold text-ink">Session history</h2>
                <p className="text-sm text-faint mt-1">
                  {sessions.length === 0
                    ? 'No sessions recorded yet — navigate around and refresh.'
                    : `${sessions.length} active session${sessions.length !== 1 ? 's' : ''}`}
                </p>
              </div>

              {sessions.length > 0 && (
                <div className="bg-surface rounded-xl border border-line overflow-hidden">
                  {/* Header */}
                  <div className="grid grid-cols-[1fr_auto_auto_auto] gap-4 px-5 py-3 border-b border-line">
                    <span className="text-xs font-bold text-faint uppercase tracking-wider">Device</span>
                    <span className="text-xs font-bold text-faint uppercase tracking-wider">IP</span>
                    <span className="text-xs font-bold text-faint uppercase tracking-wider">Last seen</span>
                    <span />
                  </div>

                  {/* Session rows */}
                  <div className="divide-y divide-line">
                    {sessions.map(s => {
                      const isCurrent  = s.id === currentSessionId
                      const isDeleting = deletingSession === s.id
                      const isMobile   = s.device_name.toLowerCase().includes('android')
                                      || s.device_name.toLowerCase().includes('ios')
                                      || s.device_name.toLowerCase().includes('iphone')
                      const lastSeen   = new Date(s.last_seen)
                      const isToday    = new Date().toDateString() === lastSeen.toDateString()
                      const timeStr    = isToday
                        ? lastSeen.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : lastSeen.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

                      return (
                        <div key={s.id} className={cn(
                          'grid grid-cols-[1fr_auto_auto_auto] gap-4 items-center px-5 py-4 transition-colors',
                          isCurrent && 'bg-accent/5'
                        )}>
                          {/* Device */}
                          <div className="flex items-center gap-3 min-w-0">
                            <div className={cn(
                              'flex h-9 w-9 items-center justify-center rounded-xl flex-shrink-0',
                              isCurrent ? 'bg-accent/15' : 'bg-elevated'
                            )}>
                              {isMobile
                                ? <SmartphoneIcon className={cn('h-4 w-4', isCurrent ? 'text-accent' : 'text-faint')} />
                                : <Laptop className={cn('h-4 w-4', isCurrent ? 'text-accent' : 'text-faint')} />
                              }
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium text-ink truncate">{s.device_name}</p>
                                {isCurrent && (
                                  <span className="flex-shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-accent/15 text-accent">
                                    This device
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-faint">
                                First seen {new Date(s.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                              </p>
                            </div>
                          </div>

                          {/* IP */}
                          <span className="text-xs text-faint font-mono">{s.ip ?? '—'}</span>

                          {/* Last seen */}
                          <div className="text-right">
                            <span className="flex items-center gap-1.5 text-xs">
                              <span className={cn('h-1.5 w-1.5 rounded-full flex-shrink-0', isCurrent ? 'bg-success' : 'bg-faint')} />
                              <span className={isCurrent ? 'text-success font-medium' : 'text-faint'}>
                                {isCurrent ? 'Active now' : timeStr}
                              </span>
                            </span>
                          </div>

                          {/* Log out button */}
                          <button
                            onClick={() => handleDeleteSession(s.id)}
                            disabled={isDeleting}
                            className="flex-shrink-0 px-3 py-1.5 rounded-lg border border-line text-xs text-muted hover:text-danger hover:border-danger/40 disabled:opacity-40 transition-colors"
                          >
                            {isDeleting ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Log out'}
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Sign out others / all */}
              <div className="flex items-center gap-5 pt-1">
                {sessions.length > 1 && (
                  <button
                    onClick={handleSignOutOthers}
                    disabled={signingOut}
                    className="text-sm text-muted hover:text-danger transition-colors disabled:opacity-40"
                  >
                    Sign out of other devices
                  </button>
                )}
                <button
                  onClick={handleSignOutAll}
                  disabled={signingOut}
                  className="text-sm text-danger hover:underline disabled:opacity-40"
                >
                  Sign out of all devices
                </button>
              </div>
            </div>
          )}

        </main>
      </div>
    </div>
  )
}
