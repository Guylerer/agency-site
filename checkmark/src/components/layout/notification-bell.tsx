'use client'

import { useState, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { createClient } from '@/lib/supabase-browser'
import { markAllNotificationsRead, markNotificationRead } from '@/app/actions/notifications'
import { Bell, X, CheckCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Logo } from '@/components/ui/logo'

interface Notification {
  id: string
  title: string
  body: string
  read: boolean
  task_id: string | null
  created_at: string
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1)  return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  return `${d}d ago`
}

function isToday(iso: string) {
  return new Date(iso).toDateString() === new Date().toDateString()
}


export function NotificationBell() {
  const [open, setOpen]                   = useState(false)
  const [mounted, setMounted]             = useState(false)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading]             = useState(false)
  const [userId, setUserId]               = useState<string | null>(null)

  const unreadCount = notifications.length

  useEffect(() => { setMounted(true) }, [])

  const fetchNotifications = useCallback(async () => {
    setLoading(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoading(false); return }

    if (!userId) setUserId(user.id)

    const { data } = await supabase
      .from('notifications')
      .select('id, title, body, read, task_id, created_at')
      .eq('user_id', user.id)
      .eq('read', false)
      .order('created_at', { ascending: false })
      .limit(30)

    setNotifications(data ?? [])
    setLoading(false)
  }, [userId])

  useEffect(() => { fetchNotifications() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!userId) return
    const supabase = createClient()
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      }, () => { fetchNotifications() })
      .subscribe()
    return () => { channel.unsubscribe() }
  }, [userId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Lock scroll while drawer open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden'
      fetchNotifications()
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleMarkAll = async () => {
    setNotifications([])
    await markAllNotificationsRead()
  }

  const handleMarkOne = async (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id))
    await markNotificationRead(id)
  }

  const todayNotifs = notifications.filter(n => isToday(n.created_at))
  const earlierNotifs = notifications.filter(n => !isToday(n.created_at))

  const renderGroup = (label: string, list: Notification[]) => {
    if (list.length === 0) return null
    return (
      <div>
        <p className="px-1 pt-3 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-faint/70">{label}</p>
        <div className="flex flex-col gap-2">
          {list.map(n => (
            <div
              key={n.id}
              onClick={() => handleMarkOne(n.id)}
              className="flex gap-3 p-3.5 rounded-2xl border border-accent/20 bg-surface/90 backdrop-blur-sm shadow-md hover:shadow-lg hover:scale-[1.02] transition-all duration-150 ease-out cursor-pointer"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-xl flex-shrink-0 mt-0.5 border bg-accent/10 border-accent/20">
                <Logo size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-ink leading-snug">{n.title}</p>
                  <div className="flex-shrink-0 mt-1 h-2 w-2 rounded-full bg-accent" />
                </div>
                <p className="text-xs text-muted/80 mt-0.5 leading-relaxed">{n.body}</p>
                <p className="text-[10px] text-faint mt-1.5">{timeAgo(n.created_at)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <>
      {/* Bell button */}
      <button
        onClick={() => setOpen(true)}
        className="relative flex items-center justify-center h-9 w-9 rounded-xl text-muted hover:text-ink hover:bg-surface border border-transparent hover:border-line hover:scale-[1.08] transition-all duration-200 ease-out"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[9px] font-bold text-white ring-2 ring-canvas">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Drawer */}
      {mounted && open && createPortal(
        <div className="fixed inset-0 z-[100]">
          {/* Subtle backdrop — see-through enough to show the page */}
          <div className="absolute inset-0 bg-black/20 backdrop-blur-[2px] animate-fade-in" onClick={() => setOpen(false)} />

          {/* Floating panel — no background, just cards */}
          <div className="absolute right-0 top-0 h-full w-[320px] flex flex-col animate-slide-in">
            {/* Floating header card */}
            <div className="mx-3 mt-3 flex items-center justify-between px-4 py-3 rounded-2xl bg-surface/95 backdrop-blur-sm border border-line shadow-lg flex-shrink-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-ink">Notifications</h2>
                {unreadCount > 0 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-accent/15 text-accent whitespace-nowrap">
                    {unreadCount} new
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAll}
                    className="flex items-center gap-1 text-[11px] font-medium text-accent hover:text-accent-hover px-2 py-1 rounded-lg hover:bg-accent/10 transition-colors"
                  >
                    <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                  </button>
                )}
                <button onClick={() => setOpen(false)} className="flex h-8 w-8 items-center justify-center rounded-lg text-faint hover:text-ink hover:bg-elevated/80 transition-colors">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Floating cards list */}
            <div className="flex-1 overflow-y-auto px-3 pb-3 pt-1 scrollbar-none">
              {loading ? (
                <div className="flex items-center justify-center py-16">
                  <div className="h-5 w-5 border-2 border-line border-t-accent rounded-full animate-spin" />
                </div>
              ) : notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface/90 backdrop-blur-sm border border-line mb-3 shadow-sm">
                    <Bell className="h-6 w-6 text-faint" />
                  </div>
                  <p className="text-sm font-medium text-ink">You&apos;re all caught up</p>
                  <p className="text-xs text-faint mt-1">No notifications yet</p>
                </div>
              ) : (
                <>
                  {renderGroup('Today', todayNotifs)}
                  {renderGroup('Earlier', earlierNotifs)}
                </>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
