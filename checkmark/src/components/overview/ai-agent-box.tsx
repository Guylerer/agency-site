'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { type AgentResult } from '@/app/actions/ai'
import { approveTask, rejectTask, updateTaskStatus } from '@/app/actions/tasks'
import { createCalendarEvent, updateCalendarEvent } from '@/app/actions/events'
import { createProject, addProjectMember } from '@/app/actions/projects'
import { createNote } from '@/app/actions/notes'
import { createCalendarNote } from '@/app/actions/calendar-notes'
import { inviteTeamMember } from '@/app/actions/team'
import { AddTaskModal } from '@/components/modals/add-task-modal'
import { Markdown } from '@/components/ui/markdown'
import { Logo } from '@/components/ui/logo'
import {
  ArrowUp, ListChecks, X, Trash2, Plus, Paperclip,
  Mic, Headphones, File, Check, CalendarDays,
  FolderPlus, StickyNote, UserPlus, ThumbsUp,
  ThumbsDown, Pencil, ExternalLink, Loader2,
} from 'lucide-react'
import { cn } from '@/lib/utils'

/* ─────────────────────── constants ─────────────────────── */
const SEP         = '\n---JSON---\n'
const STORAGE_KEY = 'checki-history'
const MAX_SAVED   = 40

/* ─────────────────────── types ─────────────────────── */
interface TeamMember {
  id: string; full_name: string; role: string; department: string; position?: string | null
}
interface Position {
  id: string; name: string; color: string; access_level: number; order_index: number
}
interface AiAgentBoxProps {
  companyId: string
  currentUserId: string
  teamMembers: TeamMember[]
  positions: Position[]
}
interface ChatMessage {
  role: 'user' | 'assistant'
  text: string
  result?: AgentResult
  confirmed?: boolean          // single-intent confirmed
  confirmedActions?: boolean[] // per-action confirmed for multi intent
}

/* ─────────────────────── voice waveform ─────────────────────── */
function VoiceWaveform() {
  const bars = [3, 5, 8, 5, 3, 6, 9, 6, 3, 5, 7, 5, 3]
  return (
    <div className="flex items-center justify-center gap-[2px] h-5 w-10">
      {bars.map((h, i) => (
        <span key={i} className="rounded-full bg-red-400 animate-voice-bar"
          style={{ width: 2, height: h, animationDelay: `${i * 60}ms` }} />
      ))}
    </div>
  )
}

/* ─────────────────────── action card ─────────────────────── */
interface ActionCardProps {
  result: AgentResult
  confirmed: boolean
  onConfirm: () => void
  onOpenTaskModal: () => void
  loading: boolean
}

function ActionCard({ result, confirmed, onConfirm, onOpenTaskModal, loading }: ActionCardProps) {
  const { intent } = result

  if (confirmed) {
    return (
      <div className="mt-2 flex items-center gap-2 text-xs text-emerald-400 font-medium">
        <Check className="h-3.5 w-3.5" /> Done
      </div>
    )
  }

  /* create_task */
  if (intent === 'create_task' && result.task) {
    const t = result.task
    return (
      <div className="mt-2 rounded-xl bg-elevated border border-line p-3 space-y-2">
        <div className="flex items-start gap-2">
          <ListChecks className="h-4 w-4 text-accent flex-shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-ink">{t.title}</p>
            {t.description && <p className="text-xs text-muted mt-0.5">{t.description}</p>}
            {t.assignee_name && <p className="text-xs text-faint mt-0.5">→ {t.assignee_name}{t.project_name ? ` · ${t.project_name}` : ''}</p>}
          </div>
          {t.urgent && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-danger/15 text-danger uppercase">Urgent</span>}
        </div>
        {t.steps?.length > 0 && (
          <ul className="space-y-1 ml-6">
            {t.steps.slice(0, 5).map((s, i) => (
              <li key={i} className="text-xs text-muted flex items-center gap-2">
                <span className="h-1 w-1 rounded-full bg-faint flex-shrink-0" />{s}
              </li>
            ))}
          </ul>
        )}
        <button onClick={onOpenTaskModal} disabled={loading}
          className="w-full flex items-center justify-center gap-2 py-2 rounded-lg text-white text-xs font-semibold disabled:opacity-50"
          style={{ background: 'linear-gradient(135deg, #8b5cf6, #ec4899)' }}>
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ListChecks className="h-3.5 w-3.5" />}
          Review &amp; assign
        </button>
      </div>
    )
  }

  /* approve_task */
  if (intent === 'approve_task' && result.approve) {
    return (
      <div className="mt-2 rounded-xl bg-elevated border border-line p-3">
        <p className="text-xs text-muted mb-2">Approve: <span className="text-ink font-medium">{result.approve.task_title}</span></p>
        <button onClick={onConfirm} disabled={loading}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 text-xs font-semibold disabled:opacity-50 transition-colors">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ThumbsUp className="h-3.5 w-3.5" />}
          Confirm approval
        </button>
      </div>
    )
  }

  /* reject_task */
  if (intent === 'reject_task' && result.reject) {
    return (
      <div className="mt-2 rounded-xl bg-elevated border border-line p-3">
        <p className="text-xs text-muted mb-1">Reject: <span className="text-ink font-medium">{result.reject.task_title}</span></p>
        <p className="text-xs text-faint mb-2">Reason: {result.reject.reason}</p>
        <button onClick={onConfirm} disabled={loading}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-danger/15 text-danger hover:bg-danger/25 text-xs font-semibold disabled:opacity-50 transition-colors">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ThumbsDown className="h-3.5 w-3.5" />}
          Confirm rejection
        </button>
      </div>
    )
  }

  /* update_task */
  if (intent === 'update_task' && result.task_update) {
    const u = result.task_update
    const label = u.change === 'complete' ? 'Mark complete' : u.change === 'urgent' ? 'Mark urgent' : 'Set in progress'
    return (
      <div className="mt-2 rounded-xl bg-elevated border border-line p-3">
        <p className="text-xs text-muted mb-2"><span className="text-ink font-medium">{u.task_title}</span> → {label}</p>
        <button onClick={onConfirm} disabled={loading}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-accent/15 text-accent hover:bg-accent/25 text-xs font-semibold disabled:opacity-50 transition-colors">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Pencil className="h-3.5 w-3.5" />}
          {label}
        </button>
      </div>
    )
  }

  /* create_event */
  if (intent === 'create_event' && result.event) {
    const e = result.event
    const timeStr = e.all_day ? 'All day' : [e.start_time, e.end_time].filter(Boolean).join(' – ')
    return (
      <div className="mt-2 rounded-xl bg-elevated border border-line p-3">
        <div className="flex items-start gap-2 mb-2">
          <CalendarDays className="h-4 w-4 text-accent flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-ink">{e.title}</p>
            <p className="text-xs text-faint">{e.date}{timeStr ? ` · ${timeStr}` : ''}</p>
          </div>
        </div>
        <button onClick={onConfirm} disabled={loading}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-accent/15 text-accent hover:bg-accent/25 text-xs font-semibold disabled:opacity-50 transition-colors">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CalendarDays className="h-3.5 w-3.5" />}
          Create event
        </button>
      </div>
    )
  }

  /* update_event */
  if (intent === 'update_event' && result.event_update) {
    const u = result.event_update
    return (
      <div className="mt-2 rounded-xl bg-elevated border border-line p-3">
        <p className="text-xs text-muted mb-2">Update: <span className="text-ink font-medium">{u.event_title}</span></p>
        <button onClick={onConfirm} disabled={loading}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-accent/15 text-accent hover:bg-accent/25 text-xs font-semibold disabled:opacity-50 transition-colors">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Pencil className="h-3.5 w-3.5" />}
          Confirm update
        </button>
      </div>
    )
  }

  /* create_project */
  if (intent === 'create_project' && result.project) {
    return (
      <div className="mt-2 rounded-xl bg-elevated border border-line p-3">
        <div className="flex items-start gap-2 mb-2">
          <FolderPlus className="h-4 w-4 text-accent flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-ink">{result.project.name}</p>
            {result.project.description && <p className="text-xs text-muted">{result.project.description}</p>}
          </div>
        </div>
        <button onClick={onConfirm} disabled={loading}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-accent/15 text-accent hover:bg-accent/25 text-xs font-semibold disabled:opacity-50 transition-colors">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FolderPlus className="h-3.5 w-3.5" />}
          Create project
        </button>
      </div>
    )
  }

  /* add_project_member */
  if (intent === 'add_project_member' && result.project_member) {
    const m = result.project_member
    return (
      <div className="mt-2 rounded-xl bg-elevated border border-line p-3">
        <p className="text-xs text-muted mb-2">Add <span className="text-ink font-medium">{m.user_name}</span> to <span className="text-ink font-medium">{m.project_name}</span></p>
        <button onClick={onConfirm} disabled={loading}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-accent/15 text-accent hover:bg-accent/25 text-xs font-semibold disabled:opacity-50 transition-colors">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
          Add to project
        </button>
      </div>
    )
  }

  /* create_note */
  if (intent === 'create_note' && result.note) {
    return (
      <div className="mt-2 rounded-xl bg-elevated border border-line p-3">
        <div className="flex items-start gap-2 mb-2">
          <StickyNote className="h-4 w-4 text-accent flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-ink">{result.note.title}</p>
            <p className="text-xs text-muted line-clamp-2">{result.note.content}</p>
          </div>
        </div>
        <button onClick={onConfirm} disabled={loading}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-accent/15 text-accent hover:bg-accent/25 text-xs font-semibold disabled:opacity-50 transition-colors">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <StickyNote className="h-3.5 w-3.5" />}
          Save note
        </button>
      </div>
    )
  }

  /* create_calendar_note */
  if (intent === 'create_calendar_note' && result.calendar_note) {
    const n = result.calendar_note
    return (
      <div className="mt-2 rounded-xl bg-elevated border border-line p-3">
        <div className="flex items-start gap-2 mb-2">
          <CalendarDays className="h-4 w-4 text-accent flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-ink">{n.title}</p>
            <p className="text-xs text-faint">{n.date}</p>
          </div>
        </div>
        <button onClick={onConfirm} disabled={loading}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-accent/15 text-accent hover:bg-accent/25 text-xs font-semibold disabled:opacity-50 transition-colors">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CalendarDays className="h-3.5 w-3.5" />}
          Save to calendar
        </button>
      </div>
    )
  }

  /* invite_member */
  if (intent === 'invite_member' && result.invite) {
    const inv = result.invite
    return (
      <div className="mt-2 rounded-xl bg-elevated border border-line p-3">
        <div className="flex items-start gap-2 mb-2">
          <UserPlus className="h-4 w-4 text-accent flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-ink">{inv.full_name}</p>
            <p className="text-xs text-muted">{inv.email} · {inv.role}{inv.department ? ` · ${inv.department}` : ''}</p>
          </div>
        </div>
        <button onClick={onConfirm} disabled={loading}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-accent/15 text-accent hover:bg-accent/25 text-xs font-semibold disabled:opacity-50 transition-colors">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
          Send invite
        </button>
      </div>
    )
  }

  /* navigate */
  if (intent === 'navigate' && result.nav_path) {
    return (
      <div className="mt-2 flex items-center gap-2 text-xs text-accent">
        <ExternalLink className="h-3.5 w-3.5" />
        Navigating to {result.nav_path}…
      </div>
    )
  }

  return null
}

/* ─────────────────────── main component ─────────────────────── */
export function AiAgentBox({ companyId, currentUserId, teamMembers, positions }: AiAgentBoxProps) {
  const router = useRouter()

  const [messages, setMessages]         = useState<ChatMessage[]>([])
  const [streamingText, setStreamingText] = useState('')
  const [isStreaming, setIsStreaming]   = useState(false)
  const [input, setInput]               = useState('')
  const [error, setError]               = useState('')
  const [draft, setDraft]               = useState<AgentResult['task'] | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  const PLACEHOLDERS = [
    'What tasks are overdue right now?',
    'Summarize my team\'s workload…',
    'Create a task for the marketing team',
    'Who has the most open tasks?',
    'Schedule a team meeting for Friday',
    'Assign a follow-up task to Sarah',
    'Which projects are falling behind?',
    'Draft a note about today\'s standup',
    'Invite a new member to the team',
    'What did we complete this week?',
    'Mark the design review as urgent',
    'Create a new project for Q3 launch',
  ]
  const [placeholderIdx, setPlaceholderIdx] = useState(0)
  const [placeholderVisible, setPlaceholderVisible] = useState(true)

  useEffect(() => {
    if (messages.length > 0) return
    const interval = setInterval(() => {
      setPlaceholderVisible(false)
      setTimeout(() => {
        setPlaceholderIdx(i => (i + 1) % PLACEHOLDERS.length)
        setPlaceholderVisible(true)
      }, 400)
    }, 3000)
    return () => clearInterval(interval)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length])

  const [isListening, setIsListening]       = useState(false)
  const [ttsEnabled, setTtsEnabled]         = useState(false)
  const [attachedFiles, setAttachedFiles]   = useState<File[]>([])
  const [showAttachMenu, setShowAttachMenu] = useState(false)

  const scrollRef     = useRef<HTMLDivElement>(null)
  const textareaRef   = useRef<HTMLTextAreaElement>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null)
  const fileInputRef  = useRef<HTMLInputElement>(null)
  const attachMenuRef = useRef<HTMLDivElement>(null)

  /* ── localStorage ── */
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) setMessages(JSON.parse(saved))
    } catch {}
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-MAX_SAVED)))
    } catch {}
  }, [messages])

  /* ── auto-scroll ── */
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages, streamingText, isStreaming])

  /* ── close attach menu ── */
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (attachMenuRef.current && !attachMenuRef.current.contains(e.target as Node))
        setShowAttachMenu(false)
    }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  /* ── TTS ── */
  const speak = useCallback((text: string) => {
    if (!ttsEnabled || typeof window === 'undefined') return
    window.speechSynthesis.cancel()
    const utt = new SpeechSynthesisUtterance(text.replace(/[*#`]/g, ''))
    utt.rate = 1.1
    window.speechSynthesis.speak(utt)
  }, [ttsEnabled])

  /* ── voice input ── */
  const toggleListening = useCallback(() => {
    if (isListening) { recognitionRef.current?.stop(); setIsListening(false); return }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const win = window as any
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition
    if (!SR) return
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec: any = new SR()
    rec.lang = 'en-US'; rec.continuous = true; rec.interimResults = true
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (e: any) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const t = Array.from(e.results as any[]).map((r: any) => r[0].transcript).join('')
      setInput(t)
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto'
        textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`
      }
    }
    rec.onend = () => setIsListening(false)
    rec.onerror = () => setIsListening(false)
    rec.start()
    recognitionRef.current = rec
    setIsListening(true)
  }, [isListening])

  /* ── streaming submit ── */
  const submit = useCallback(async (text: string) => {
    const q = text.trim()
    if (!q || isStreaming) return
    setMessages(prev => [...prev, { role: 'user', text: q }])
    setInput('')
    setError('')
    setIsStreaming(true)
    setStreamingText('')
    if (textareaRef.current) textareaRef.current.style.height = 'auto'

    try {
      const resp = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: q,
          history: messages.map(m => ({ role: m.role, content: m.text })),
          attachments: [],
        }),
      })
      if (!resp.ok) throw new Error(`Agent error ${resp.status}`)

      const reader = resp.body!.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const sepIdx = buffer.indexOf(SEP)
        setStreamingText(sepIdx === -1 ? buffer : buffer.slice(0, sepIdx))
      }

      const sepIdx = buffer.indexOf(SEP)
      const markdownText = (sepIdx === -1 ? buffer : buffer.slice(0, sepIdx)).trim()
      let result: AgentResult | undefined

      if (sepIdx !== -1) {
        try { result = JSON.parse(buffer.slice(sepIdx + SEP.length).trim()) } catch {}
      }

      setMessages(prev => [...prev, { role: 'assistant', text: markdownText, result }])
      speak(markdownText)

      if (result?.intent === 'navigate' && result.nav_path) {
        setTimeout(() => router.push(result!.nav_path!), 800)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
    } finally {
      setStreamingText('')
      setIsStreaming(false)
    }
  }, [isStreaming, messages, speak, router])

  /* ── execute a single intent ── */
  const executeIntent = async (r: AgentResult) => {
    switch (r.intent) {
      case 'approve_task':
        if (r.approve) await approveTask(r.approve.task_id)
        break
      case 'reject_task':
        if (r.reject) await rejectTask(r.reject.task_id, r.reject.reason)
        break
      case 'update_task':
        if (r.task_update) {
          if (r.task_update.change === 'complete')    await approveTask(r.task_update.task_id)
          else if (r.task_update.change === 'urgent') await updateTaskStatus(r.task_update.task_id, { priority: 'urgent' })
          else                                         await updateTaskStatus(r.task_update.task_id, { status: 3 })
        }
        break
      case 'create_event':
        if (r.event) await createCalendarEvent({
          ...r.event,
          start_time: r.event.start_time ?? undefined,
          end_time: r.event.end_time ?? undefined,
        })
        break
      case 'update_event':
        if (r.event_update) await updateCalendarEvent(r.event_update.event_id, r.event_update.changes)
        break
      case 'create_project':
        if (r.project) await createProject({ ...r.project, memberIds: [] })
        break
      case 'add_project_member':
        if (r.project_member) await addProjectMember(r.project_member.project_id, r.project_member.user_id)
        break
      case 'create_note':
        if (r.note) await createNote(r.note.title, r.note.content)
        break
      case 'create_calendar_note':
        if (r.calendar_note) await createCalendarNote(r.calendar_note.date, r.calendar_note.title, r.calendar_note.content)
        break
      case 'invite_member':
        if (r.invite) await inviteTeamMember({ ...r.invite, roles: [r.invite.role] })
        break
    }
  }

  /* ── confirm action (single or one item of multi) ── */
  const confirmAction = async (msgIdx: number, actionIdx?: number) => {
    const msg = messages[msgIdx]
    if (!msg?.result) return
    const key = actionIdx !== undefined ? `${msgIdx}-${actionIdx}` : `${msgIdx}`
    setActionLoading(key)
    try {
      if (msg.result.intent === 'multi' && msg.result.actions && actionIdx !== undefined) {
        await executeIntent(msg.result.actions[actionIdx])
        setMessages(prev => prev.map((m, i) => {
          if (i !== msgIdx) return m
          const base = m.confirmedActions ?? msg.result!.actions!.map(() => false)
          const next = [...base]
          next[actionIdx] = true
          return { ...m, confirmedActions: next }
        }))
      } else {
        await executeIntent(msg.result)
        setMessages(prev => prev.map((m, i) => i === msgIdx ? { ...m, confirmed: true } : m))
      }
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed')
    } finally {
      setActionLoading(null)
    }
  }

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAttachedFiles(prev => [...prev, ...Array.from(e.target.files ?? [])])
    setShowAttachMenu(false)
    e.target.value = ''
  }

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value); setError('')
    const el = e.target; el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(input) }
  }

  const hasConversation = messages.length > 0

  return (
    <>
      {/* ── Animated RGB border + glow ── */}
      <div className="relative isolate">
        {/* glow layers behind the border box */}
        <div className="absolute inset-[-4px] rounded-2xl checki-border-spin blur-xl opacity-30 -z-10" />
        <div className="absolute inset-[-1px] rounded-2xl checki-border-spin blur-sm opacity-40 -z-10" />
      <div className="relative z-0 rounded-2xl p-[1.5px] checki-border-spin">
        <div className="relative rounded-[14px] overflow-hidden bg-surface flex flex-col">

          {/* ── Header ── */}
          <div className="flex items-center justify-between px-4 pt-3.5 pb-2 flex-shrink-0">
            <div className="flex items-center gap-2">
              <Logo size={18} />
              <span className="text-xs font-bold tracking-wide"
                style={{ background: 'linear-gradient(90deg, #8b5cf6, #ec4899)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                Checki
              </span>
            </div>
            {hasConversation && (
              <button onClick={() => { setMessages([]); setError(''); localStorage.removeItem(STORAGE_KEY) }}
                className="flex items-center gap-1 text-xs text-faint hover:text-ink transition-colors px-2 py-1 rounded-lg hover:bg-elevated/60">
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </button>
            )}
          </div>

          {/* ── Conversation ── */}
          {hasConversation && (
            <div ref={scrollRef} className="px-4 py-1 space-y-4 overflow-y-auto max-h-64 scrollbar-none">
              {messages.map((msg, i) => (
                <div key={i}>
                  {msg.role === 'user' ? (
                    <div className="flex justify-end">
                      <div className="max-w-[82%] rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-sm text-ink"
                        style={{ background: 'rgba(139,92,246,0.14)', border: '1px solid rgba(139,92,246,0.22)' }}>
                        {msg.text}
                      </div>
                    </div>
                  ) : (
                    <div className="flex gap-2.5">
                      <div className="flex-shrink-0 mt-0.5"><Logo size={20} /></div>
                      <div className="flex-1 min-w-0">
                        <Markdown text={msg.text} />
                        {msg.result && msg.result.intent === 'multi' && msg.result.actions ? (
                          <div className="space-y-2 mt-1">
                            {msg.result.actions.map((action, ai) => (
                              <ActionCard
                                key={ai}
                                result={action}
                                confirmed={!!(msg.confirmedActions?.[ai])}
                                loading={actionLoading === `${i}-${ai}`}
                                onConfirm={() => confirmAction(i, ai)}
                                onOpenTaskModal={() => setDraft(action.task!)}
                              />
                            ))}
                          </div>
                        ) : msg.result ? (
                          <ActionCard
                            result={msg.result}
                            confirmed={!!msg.confirmed}
                            loading={actionLoading === `${i}`}
                            onConfirm={() => confirmAction(i)}
                            onOpenTaskModal={() => setDraft(msg.result!.task!)}
                          />
                        ) : null}
                        {/* follow-up chips */}
                        {msg.result?.follow_ups && msg.result.follow_ups.length > 0 && !msg.confirmed && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {msg.result.follow_ups.map(f => (
                              <button key={f} onClick={() => submit(f)}
                                className="text-[11px] px-2.5 py-1 rounded-lg border border-line/60 text-ink hover:text-white hover:border-line hover:bg-elevated/40 transition-colors">
                                {f}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {/* streaming bubble */}
              {isStreaming && (
                <div className="flex gap-2.5">
                  <div className="flex-shrink-0 mt-0.5"><Logo size={20} /></div>
                  <div className="flex-1 min-w-0">
                    {streamingText ? (
                      <div className="relative">
                        <Markdown text={streamingText} />
                        <span className="inline-block w-[2px] h-[14px] bg-ink/60 ml-0.5 animate-pulse align-middle" />
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 py-1">
                        <span className="dot-bounce h-1.5 w-1.5 rounded-full bg-muted" style={{ animationDelay: '0ms' }} />
                        <span className="dot-bounce h-1.5 w-1.5 rounded-full bg-muted" style={{ animationDelay: '160ms' }} />
                        <span className="dot-bounce h-1.5 w-1.5 rounded-full bg-muted" style={{ animationDelay: '320ms' }} />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Attached files ── */}
          {attachedFiles.length > 0 && (
            <div className="px-4 pb-1 flex flex-wrap gap-1.5">
              {attachedFiles.map((f, i) => (
                <div key={i} className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-elevated border border-line text-xs text-muted">
                  <File className="h-3 w-3 text-faint flex-shrink-0" />
                  <span className="max-w-[100px] truncate">{f.name}</span>
                  <button onClick={() => setAttachedFiles(prev => prev.filter((_, j) => j !== i))} className="text-faint hover:text-ink">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* ── Textarea ── */}
          <div className="px-4 pt-2 relative">
            <textarea ref={textareaRef} value={input} onChange={handleInput} onKeyDown={handleKeyDown}
              placeholder={hasConversation ? 'Continue the conversation…' : ''}
              rows={hasConversation ? 2 : 3}
              className="w-full bg-transparent resize-none text-sm text-ink placeholder:text-faint outline-none leading-relaxed"
              style={{ minHeight: hasConversation ? 52 : 80 }} />
            {!hasConversation && !input && (
              <span className="pointer-events-none absolute left-4 top-2 text-sm text-faint leading-relaxed transition-opacity duration-400"
                style={{ opacity: placeholderVisible ? 1 : 0 }}>
                {PLACEHOLDERS[placeholderIdx]}
              </span>
            )}
          </div>

          {/* ── Error ── */}
          {error && (
            <div className="mx-4 mb-2 flex items-center justify-between rounded-xl bg-danger/10 border border-danger/20 px-3 py-2">
              <p className="text-xs text-danger">{error}</p>
              <button onClick={() => setError('')}><X className="h-3.5 w-3.5 text-danger" /></button>
            </div>
          )}

          {/* ── Toolbar ── */}
          <div className="flex items-center justify-between px-3 pb-3.5 pt-1 flex-shrink-0">
            <div className="flex items-center gap-0.5">
              {/* + attach */}
              <div className="relative" ref={attachMenuRef}>
                <button onClick={() => setShowAttachMenu(p => !p)} aria-label="Attach file"
                  className={cn('h-8 w-8 flex items-center justify-center rounded-lg transition-all cursor-pointer',
                    showAttachMenu ? 'text-accent bg-accent/10' : 'text-ink hover:text-white hover:bg-elevated/60')}>
                  <Plus className="h-4 w-4" />
                </button>
                {showAttachMenu && (
                  <div className="absolute bottom-10 left-0 z-50 rounded-xl bg-surface border border-line shadow-xl py-1.5 min-w-[160px]">
                    <button onClick={() => fileInputRef.current?.click()}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-ink hover:bg-elevated/60 transition-colors">
                      <Paperclip className="h-4 w-4 text-faint" /> Attach a file
                    </button>
                  </div>
                )}
                <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFiles} />
              </div>

              {/* headphones */}
              <button onClick={() => setTtsEnabled(p => !p)} aria-label="Toggle voice response"
                className={cn('h-8 w-8 flex items-center justify-center rounded-lg transition-all cursor-pointer',
                  ttsEnabled ? 'text-violet-400 bg-violet-500/15' : 'text-ink hover:text-white hover:bg-elevated/60')}>
                <Headphones className="h-4 w-4" />
              </button>

              {/* mic */}
              <button onClick={toggleListening} aria-label={isListening ? 'Stop listening' : 'Voice input'}
                className={cn('flex items-center justify-center rounded-lg transition-all cursor-pointer',
                  isListening ? 'h-8 w-12 bg-red-500/15 hover:bg-red-500/25' : 'h-8 w-8 text-ink hover:text-white hover:bg-elevated/60')}>
                {isListening ? <VoiceWaveform /> : <Mic className="h-4 w-4" />}
              </button>
            </div>

            {/* send */}
            <button onClick={() => submit(input)} disabled={isStreaming || !input.trim()} aria-label="Send"
              className="flex h-8 w-8 items-center justify-center rounded-xl disabled:opacity-40 transition-all cursor-pointer"
              style={{ backgroundColor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.2)' }}>
              {isStreaming
                ? <Loader2 className="h-4 w-4 text-white animate-spin" />
                : <ArrowUp className="h-4 w-4 text-white" strokeWidth={2.5} />}
            </button>
          </div>
        </div>
      </div>
      </div>

      {/* ── Quick-action chips ── */}
      <div className="flex gap-2 pt-5">
        {["What's overdue?", 'Team workload', 'Create a task', 'Schedule event', 'Summarize day'].map(label => (
          <button key={label} onClick={() => submit(label)} disabled={isStreaming}
            className="flex-shrink-0 text-xs font-medium px-3 py-1.5 rounded-xl border border-line/60 text-ink hover:text-white hover:border-line hover:bg-elevated/40 disabled:opacity-40 transition-all">
            {label}
          </button>
        ))}
      </div>

      {draft && (
        <AddTaskModal companyId={companyId} currentUserId={currentUserId}
          teamMembers={teamMembers} positions={positions}
          initialTitle={draft.title} initialDescription={draft.description}
          initialItems={draft.steps} initialUrgent={draft.urgent}
          onClose={() => setDraft(null)}
          onSuccess={() => { setDraft(null); router.refresh() }} />
      )}
    </>
  )
}
