'use client'

import { useEffect, useState } from 'react'
import { Bell, BellOff, X } from 'lucide-react'

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)))
}

type PermState = 'unknown' | 'granted' | 'denied' | 'unsupported'

export function PushSubscribe() {
  const [permState, setPermState] = useState<PermState>('unknown')
  const [dismissed, setDismissed]  = useState(false)
  const [loading, setLoading]      = useState(false)

  useEffect(() => {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      setPermState('unsupported')
      return
    }
    setPermState(Notification.permission as PermState)
    if (Notification.permission === 'granted') registerSW()
  }, [])

  async function registerSW() {
    if (!('serviceWorker' in navigator)) return
    try {
      const reg = await navigator.serviceWorker.register('/sw.js')
      await navigator.serviceWorker.ready

      const existing = await reg.pushManager.getSubscription()
      if (existing) {
        // Already subscribed — make sure it's saved server-side
        await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(existing),
        })
      }
    } catch {
      // SW registration failed silently
    }
  }

  async function subscribe() {
    setLoading(true)
    try {
      const permission = await Notification.requestPermission()
      setPermState(permission as PermState)
      if (permission !== 'granted') { setLoading(false); return }

      const reg = await navigator.serviceWorker.register('/sw.js')
      await navigator.serviceWorker.ready

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
      })

      await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub),
      })
    } catch {
      // ignore
    }
    setLoading(false)
  }

  async function unsubscribe() {
    setLoading(true)
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js')
      if (!reg) { setLoading(false); return }
      const sub = await reg.pushManager.getSubscription()
      if (sub) {
        await fetch('/api/push/subscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        })
        await sub.unsubscribe()
      }
      setPermState('unknown')
    } catch {
      // ignore
    }
    setLoading(false)
  }

  // Don't show banner if already granted, denied, unsupported, or dismissed
  if (permState === 'unsupported' || permState === 'denied' || dismissed) return null
  if (permState === 'granted') return null

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-full max-w-sm px-4">
      <div className="bg-surface rounded-2xl shadow-2xl ring-1 ring-line p-4 flex items-start gap-3">
        <div className="h-9 w-9 rounded-xl bg-accent/15 flex items-center justify-center flex-shrink-0 mt-0.5">
          <Bell className="h-4.5 w-4.5 text-accent" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-ink">Enable notifications</p>
          <p className="text-xs text-faint mt-0.5">Get alerts for due tasks, overdue items, and new assignments.</p>
          <div className="flex gap-2 mt-3">
            <button
              onClick={subscribe}
              disabled={loading}
              className="px-3 h-7 rounded-lg bg-accent text-white text-xs font-semibold hover:bg-accent-hover transition-colors disabled:opacity-60"
            >
              {loading ? 'Enabling…' : 'Enable'}
            </button>
            <button
              onClick={() => setDismissed(true)}
              className="px-3 h-7 rounded-lg bg-elevated text-muted text-xs font-medium hover:text-ink transition-colors"
            >
              Not now
            </button>
          </div>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="h-6 w-6 flex items-center justify-center rounded-lg text-faint hover:text-ink hover:bg-elevated transition-colors flex-shrink-0"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}

// Small settings toggle for TopBar or settings page
export function NotificationToggle() {
  const [permState, setPermState] = useState<PermState>('unknown')
  const [loading, setLoading]     = useState(false)

  useEffect(() => {
    if (!('Notification' in window)) { setPermState('unsupported'); return }
    setPermState(Notification.permission as PermState)
  }, [])

  if (permState === 'unsupported') return null

  const isOn = permState === 'granted'

  const toggle = async () => {
    if (isOn) {
      setLoading(true)
      const reg = await navigator.serviceWorker.getRegistration('/sw.js')
      const sub = await reg?.pushManager.getSubscription()
      if (sub) {
        await fetch('/api/push/subscribe', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) })
        await sub.unsubscribe()
      }
      setPermState('unknown')
      setLoading(false)
    } else {
      setLoading(true)
      const permission = await Notification.requestPermission()
      setPermState(permission as PermState)
      if (permission === 'granted') {
        const reg = await navigator.serviceWorker.register('/sw.js')
        await navigator.serviceWorker.ready
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
        })
        await fetch('/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sub) })
      }
      setLoading(false)
    }
  }

  return (
    <button
      onClick={toggle}
      disabled={loading || permState === 'denied'}
      title={permState === 'denied' ? 'Notifications blocked in browser settings' : isOn ? 'Disable notifications' : 'Enable notifications'}
      className="h-8 w-8 flex items-center justify-center rounded-xl text-faint hover:text-ink hover:bg-elevated transition-colors disabled:opacity-40"
    >
      {isOn ? <Bell className="h-4 w-4 text-accent" /> : <BellOff className="h-4 w-4" />}
    </button>
  )
}
