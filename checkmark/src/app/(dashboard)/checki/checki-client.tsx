'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useRouter, useSearchParams } from 'next/navigation'
import { type AgentResult, type AgentAttachment } from '@/app/actions/ai'
import { markTaskDone, approveTask, rejectTask, updateTaskStatus } from '@/app/actions/tasks'
import { createProject, addProjectMember } from '@/app/actions/projects'
import { createCalendarEvent, updateCalendarEvent, addEventAttendee } from '@/app/actions/events'
import { createNote } from '@/app/actions/notes'
import { createCalendarNote } from '@/app/actions/calendar-notes'
import { inviteTeamMember } from '@/app/actions/team'
import { logTimeEntry, approveAllPendingForWorker, approveAllPending } from '@/app/actions/salary'
import { AddTaskModal } from '@/components/modals/add-task-modal'
import { Markdown } from '@/components/ui/markdown'
import { Logo } from '@/components/ui/logo'
import { TopBar } from '@/components/layout/top-bar'
import { cn } from '@/lib/utils'
import {
  ArrowUp, Plus, X, Trash2, Mic, Volume2, VolumeX, File, FileText,
  CalendarDays, ListChecks, Zap, FolderPlus, StickyNote, CalendarPlus,
  ThumbsUp, ThumbsDown, Users, UserPlus, Pencil, Loader2, Paperclip,
  MessageSquarePlus, ChevronLeft, MoreHorizontal, Check, Copy, SquarePen,
} from 'lucide-react'

const SEP = '\n---JSON---\n'
const CONVOS_INDEX = 'checki-convos-v2'
const convoKey     = (id: string) => `checki-convo-v2-${id}`

// ── Types ──────────────────────────────────────────────────
export interface ConvoMeta {
  id: string
  title: string
  preview: string
  updatedAt: string
  pinned?: boolean
  pinnedAt?: string
  group?: string | null
}

interface StoredMessage {
  role: 'user' | 'assistant'
  content: string
  result?: AgentResult
}

interface TeamMember { id: string; full_name: string; role: string; department: string; position?: string | null }
interface Position   { id: string; name: string; color: string; access_level: number; order_index: number }

interface Props {
  companyId: string
  currentUserId: string
  teamMembers: TeamMember[]
  positions: Position[]
}

const QUICK_ACTIONS = [
  "What's overdue?",
  'Team workload',
  'Create a task',
  'Schedule an event',
  'Write a note',
]

// ── Helpers ────────────────────────────────────────────────
function newId() { return Math.random().toString(36).slice(2, 10) }

function groupConvos(convos: ConvoMeta[]) {
  const now   = new Date()
  const today = now.toDateString()
  const yest  = new Date(now.getTime() - 86400000).toDateString()
  const week  = new Date(now.getTime() - 7 * 86400000)

  const groups: { label: string; items: ConvoMeta[] }[] = [
    { label: 'Today',      items: [] },
    { label: 'Yesterday',  items: [] },
    { label: 'Last 7 days', items: [] },
    { label: 'Older',      items: [] },
  ]

  for (const c of [...convos].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))) {
    const d = new Date(c.updatedAt).toDateString()
    if (d === today)               groups[0].items.push(c)
    else if (d === yest)           groups[1].items.push(c)
    else if (new Date(c.updatedAt) > week) groups[2].items.push(c)
    else                           groups[3].items.push(c)
  }
  return groups.filter(g => g.items.length > 0)
}

function saveIndex(convos: ConvoMeta[]) {
  try {
    localStorage.setItem(CONVOS_INDEX, JSON.stringify(convos))
    window.dispatchEvent(new CustomEvent('checki-convos-updated'))
  } catch { /* quota */ }
}
function loadIndex(): ConvoMeta[] {
  try { return JSON.parse(localStorage.getItem(CONVOS_INDEX) ?? '[]') } catch { return [] }
}
function saveMessages(id: string, msgs: StoredMessage[]) {
  try { localStorage.setItem(convoKey(id), JSON.stringify(msgs.slice(-80))) } catch { /* quota */ }
}
function loadMessages(id: string): StoredMessage[] {
  try { return JSON.parse(localStorage.getItem(convoKey(id)) ?? '[]') } catch { return [] }
}

// ── Avatar ─────────────────────────────────────────────────
function CheckiAvatar({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const dim = size === 'sm' ? 22 : size === 'lg' ? 40 : 28
  const id  = `cr-${size}`
  return (
    <svg width={dim} height={dim} viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" className="flex-shrink-0">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%"   stopColor="#6366f1" />
          <stop offset="50%"  stopColor="#ec4899" />
          <stop offset="100%" stopColor="#6366f1" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="26" height="26" rx="8" fill="#18181b" />
      <path d="M7 14.5 L12 19.5 L21 9" stroke={`url(#${id})`} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  )
}

function VoiceWaveform() {
  const bars = [3, 8, 5, 12, 7, 14, 4, 10, 6, 13]
  return (
    <div className="flex items-center gap-[2.5px] h-5">
      {bars.map((h, i) => (
        <div key={i} className="w-[3px] rounded-full bg-danger"
          style={{ height: `${h}px`, animation: `waveBar ${0.5 + (i % 4) * 0.12}s ease-in-out ${i * 55}ms infinite alternate` }} />
      ))}
    </div>
  )
}

// ── Main component ─────────────────────────────────────────
export function CheckiClient({ companyId, currentUserId, teamMembers, positions }: Props) {
  const router       = useRouter()
  const searchParams = useSearchParams()

  // conversation list
  const [convos, setConvos]           = useState<ConvoMeta[]>([])
  const [activeId, setActiveId]       = useState<string | null>(null)
  const [messages, setMessages]       = useState<StoredMessage[]>([])
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [renaming, setRenaming]       = useState<string | null>(null)
  const [renameVal, setRenameVal]     = useState('')

  // chat state
  const [input, setInput]         = useState('')
  const [loading, setLoading]     = useState(false)
  const [streaming, setStreaming] = useState('')
  const [error, setError]         = useState('')
  const [copied, setCopied]       = useState(false)
  const [voiceOn, setVoiceOn]     = useState(false)
  const [listening, setListening] = useState(false)
  const [pendingFiles, setPendingFiles] = useState<{ name: string; mimeType: string; base64: string; text?: string; dataUrl: string }[]>([])

  // modal drafts
  const [draft, setDraft]                   = useState<AgentResult['task'] | null>(null)
  const [draftEvent, setDraftEvent]         = useState<AgentResult['event'] | null>(null)
  const [draftProject, setDraftProject]     = useState<AgentResult['project'] | null>(null)
  const [draftNote, setDraftNote]           = useState<AgentResult['note'] | null>(null)
  const [draftCalNote, setDraftCalNote]     = useState<AgentResult['calendar_note'] | null>(null)
  const [draftApprove, setDraftApprove]     = useState<AgentResult['approve'] | null>(null)
  const [draftReject, setDraftReject]       = useState<AgentResult['reject'] | null>(null)
  const [draftEvUpdate, setDraftEvUpdate]       = useState<AgentResult['event_update'] | null>(null)
  const [draftEvAttendee, setDraftEvAttendee]   = useState<AgentResult['event_attendee'] | null>(null)
  const [draftProjMem, setDraftProjMem]         = useState<AgentResult['project_member'] | null>(null)
  const [draftInvite, setDraftInvite]       = useState<AgentResult['invite'] | null>(null)

  const scrollRef      = useRef<HTMLDivElement>(null)
  const textareaRef    = useRef<HTMLTextAreaElement>(null)
  const fileInputRef   = useRef<HTMLInputElement>(null)
  const attachMenuRef  = useRef<HTMLDivElement>(null)
  const [showAttachMenu, setShowAttachMenu] = useState(false)
  const abortRef       = useRef<AbortController | null>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null)

  // Load index and handle one-shot params (q, new) on mount only
  useEffect(() => {
    const idx    = loadIndex()
    setConvos(idx)
    const q      = searchParams.get('q')
    const isNew  = searchParams.get('new') === '1'

    if (isNew) {
      startNewConversation()
      window.history.replaceState({}, '', '/checki')
    } else if (q) {
      let files: typeof pendingFiles = []
      try {
        const raw = sessionStorage.getItem('checki-pending-files')
        if (raw) { files = JSON.parse(raw); sessionStorage.removeItem('checki-pending-files') }
      } catch { /* ok */ }
      if (files.length > 0) setPendingFiles(files)
      startNewConversation(q)
      window.history.replaceState({}, '', '/checki')
    }
    // id param is handled by the reactive effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // React to ?id= param changes — handles both page load and sidebar clicks
  const paramId = searchParams.get('id')
  useEffect(() => {
    if (paramId) {
      const idx = loadIndex()
      setConvos(idx)
      const exists = idx.find(c => c.id === paramId)
      if (exists) openConversation(paramId, idx)
    } else {
      // Navigated to /checki with no id — reset to empty state
      setMessages([])
      setStreaming('')
      setActiveId(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramId])

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages, streaming])

  useEffect(() => {
    if (!showAttachMenu) return
    const handle = (e: MouseEvent) => {
      if (!attachMenuRef.current?.contains(e.target as Node)) setShowAttachMenu(false)
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [showAttachMenu])

  // TTS
  const speak = useCallback((text: string) => {
    if (!voiceOn || !window.speechSynthesis) return
    window.speechSynthesis.cancel()
    const utt    = new SpeechSynthesisUtterance(text)
    const voices = window.speechSynthesis.getVoices()
    const names  = ['Google UK English Female', 'Google US English', 'Samantha', 'Karen']
    const best   = names.reduce<SpeechSynthesisVoice | null>(
      (f, n) => f ?? voices.find(v => v.name === n) ?? null, null
    ) ?? voices.find(v => v.lang.startsWith('en')) ?? null
    if (best) utt.voice = best
    utt.rate = 0.92; utt.pitch = 1.05
    window.speechSynthesis.speak(utt)
  }, [voiceOn])

  useEffect(() => { if (!voiceOn) window.speechSynthesis?.cancel() }, [voiceOn])

  // ── Conversation management ──
  const openConversation = (id: string, idx?: ConvoMeta[]) => {
    setActiveId(id)
    setMessages(loadMessages(id))
    setError('')
    setStreaming('')
    setInput('')
    const list = idx ?? convos
    if (!list.find(c => c.id === id)) return
  }

  const startNewConversation = (firstMessage?: string) => {
    const id = newId()
    setActiveId(id)
    setMessages([])
    setError('')
    setStreaming('')
    if (firstMessage) {
      // Will be submitted after state settles
      setTimeout(() => submitMessage(id, [], firstMessage), 50)
    } else {
      setTimeout(() => textareaRef.current?.focus(), 50)
    }
  }

  const deleteConversation = (id: string) => {
    const next = convos.filter(c => c.id !== id)
    setConvos(next)
    saveIndex(next)
    localStorage.removeItem(convoKey(id))
    if (activeId === id) {
      if (next.length > 0) openConversation(next[0].id, next)
      else { setActiveId(null); setMessages([]) }
    }
  }

  const renameConversation = (id: string, title: string) => {
    const next = convos.map(c => c.id === id ? { ...c, title } : c)
    setConvos(next)
    saveIndex(next)
    setRenaming(null)
  }

  // ── File handling ──
  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return
    for (const file of Array.from(files)) {
      if (file.size > 20 * 1024 * 1024) { setError(`${file.name} is too large (max 20 MB)`); continue }
      const isText = file.type.startsWith('text/')
      const dataUrl: string = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result as string); fr.readAsDataURL(file) })
      const base64 = dataUrl.split(',')[1]
      const text: string | undefined = isText ? await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result as string); fr.readAsText(file) }) : undefined
      setPendingFiles(p => [...p, { name: file.name, mimeType: file.type || 'application/octet-stream', base64, text, dataUrl }])
    }
  }

  // ── Voice ──
  const toggleListen = () => {
    if (listening) { recognitionRef.current?.stop(); recognitionRef.current = null; setListening(false); return }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition
    if (!SR) { setError('Speech recognition not supported'); return }
    const rec = new SR(); rec.lang = 'en-US'; rec.continuous = true; rec.interimResults = false
    recognitionRef.current = rec
    rec.onstart  = () => setListening(true)
    rec.onend    = () => { if (recognitionRef.current === rec) { try { rec.start() } catch { setListening(false) } } }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (e: any) => {
      const t = e.results[e.results.length - 1]
      if (!t.isFinal) return
      setInput(p => p ? p + ' ' + t[0].transcript : t[0].transcript)
    }
    rec.start()
  }

  // ── Auto-execute an action without user confirmation ──
  const autoExecute = useCallback(async (r: AgentResult): Promise<void> => {
    switch (r.intent) {
      case 'approve_task':
        if (r.approve) await approveTask(r.approve.task_id)
        break
      case 'reject_task':
        if (r.reject) await rejectTask(r.reject.task_id, r.reject.reason)
        break
      case 'update_task':
        if (r.task_update) {
          if (r.task_update.change === 'complete')    await markTaskDone(r.task_update.task_id)
          else if (r.task_update.change === 'urgent') await updateTaskStatus(r.task_update.task_id, { priority: 'urgent' })
          else                                         await updateTaskStatus(r.task_update.task_id, { status: 3 })
        }
        break
      case 'create_event':
        if (r.event) {
          const res = await createCalendarEvent({ ...r.event, start_time: r.event.start_time ?? undefined, end_time: r.event.end_time ?? undefined, attendee_ids: [] })
          if (res.error) throw new Error(res.error)
        }
        break
      case 'update_event':
        if (r.event_update) await updateCalendarEvent(r.event_update.event_id, r.event_update.changes)
        break
      case 'add_event_attendee':
        if (r.event_attendee) await addEventAttendee(r.event_attendee.event_id, r.event_attendee.member_id)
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
        if (r.invite) await inviteTeamMember({ full_name: r.invite.full_name, email: r.invite.email, roles: [r.invite.role], department: r.invite.department, phone: r.invite.phone ?? '' })
        break
      case 'navigate':
        if (r.nav_path) router.push(r.nav_path)
        break
      case 'log_hours':
        if (r.log_hours) {
          const res = await logTimeEntry({ date: r.log_hours.date, hours: r.log_hours.hours, description: r.log_hours.description })
          if (res.error) throw new Error(res.error)
        }
        break
      case 'approve_hours':
        if (r.approve_hours) {
          if (r.approve_hours.worker_id === 'all') {
            const res = await approveAllPending()
            if (res.error) throw new Error(res.error)
          } else {
            const res = await approveAllPendingForWorker(r.approve_hours.worker_id)
            if (res.error) throw new Error(res.error)
          }
        }
        break
      // create_task always needs the modal — handled separately
    }
  }, [router])

  // ── Core submit ──
  const submitMessage = async (convId: string, prevMessages: StoredMessage[], text: string) => {
    const q = text.trim()
    if (!q && pendingFiles.length === 0) return

    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl

    const attachments: AgentAttachment[] = pendingFiles.map(f => ({ name: f.name, mimeType: f.mimeType, base64: f.base64, text: f.text }))
    const userMsg: StoredMessage = { role: 'user', content: q || `[${pendingFiles.map(f => f.name).join(', ')}]` }
    const updated = [...prevMessages, userMsg]
    setMessages(updated)
    setInput('')
    setPendingFiles([])
    setLoading(true)
    setStreaming('')
    setError('')
    if (textareaRef.current) textareaRef.current.style.height = 'auto'

    try {
      const historyForApi = prevMessages.map(m => ({
        role: m.role,
        content: m.role === 'assistant' && m.result ? JSON.stringify(m.result) : m.content,
      }))

      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: q || '(see attached file)', history: historyForApi, attachments }),
        signal: ctrl.signal,
      })
      if (!res.ok) throw new Error(`Error ${res.status}`)

      const reader  = res.body!.getReader()
      const decoder = new TextDecoder()
      let fullText  = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        fullText += decoder.decode(value, { stream: true })
        const sepIdx = fullText.indexOf(SEP)
        setStreaming(sepIdx >= 0 ? fullText.slice(0, sepIdx) : fullText)
      }

      const sepIdx      = fullText.indexOf(SEP)
      const messageText = (sepIdx >= 0 ? fullText.slice(0, sepIdx) : fullText).trim()
      const jsonText    = sepIdx >= 0 ? fullText.slice(sepIdx + SEP.length).trim() : null

      let result: AgentResult = { intent: 'answer', message: messageText }
      if (jsonText) { try { result = { ...JSON.parse(jsonText) as AgentResult, message: messageText } } catch { /* use plain */ } }

      const assistantMsg: StoredMessage = { role: 'assistant', content: messageText, result }
      const finalMessages = [...updated, assistantMsg]
      setMessages(finalMessages)
      saveMessages(convId, finalMessages)

      // Update or create conversation meta — always read fresh from storage to avoid stale-closure overwrites
      const freshConvos = loadIndex()
      const isNew    = !freshConvos.find(c => c.id === convId)
      const title    = isNew ? (q.slice(0, 50) || 'New conversation') : (freshConvos.find(c => c.id === convId)?.title ?? q.slice(0, 50))
      const preview  = messageText.replace(/\*\*/g, '').slice(0, 80)
      const meta: ConvoMeta = { id: convId, title, preview, updatedAt: new Date().toISOString() }
      const nextConvos = isNew ? [meta, ...freshConvos] : freshConvos.map(c => c.id === convId ? meta : c)
      setConvos(nextConvos)
      saveIndex(nextConvos)
      setActiveId(convId)

      // Handle side-effects
      if (result.auto_confirm && result.intent !== 'answer') {
        // Execute immediately — no confirmation card needed
        const actionsToRun = result.intent === 'multi' ? (result.actions ?? []) : [result]
        for (const action of actionsToRun) {
          if (action.intent === 'create_task') {
            setDraft(action.task!)  // create_task still needs the modal to set steps/assignee
          } else {
            await autoExecute(action)
          }
        }
        router.refresh()
      } else {
        // Show confirmation cards/modals
        if (result.intent === 'create_event'         && result.event)          setDraftEvent(result.event)
        if (result.intent === 'create_project'        && result.project)        setDraftProject(result.project)
        if (result.intent === 'create_note'           && result.note)           setDraftNote(result.note)
        if (result.intent === 'create_calendar_note'  && result.calendar_note)  setDraftCalNote(result.calendar_note)
        if (result.intent === 'approve_task'          && result.approve)        setDraftApprove(result.approve)
        if (result.intent === 'reject_task'           && result.reject)         setDraftReject(result.reject)
        if (result.intent === 'update_event'          && result.event_update)   setDraftEvUpdate(result.event_update)
        if (result.intent === 'add_project_member'    && result.project_member) setDraftProjMem(result.project_member)
        if (result.intent === 'invite_member'         && result.invite)         setDraftInvite(result.invite)
        if (result.intent === 'navigate'              && result.nav_path)       router.push(result.nav_path)
      }

      speak(messageText)
    } catch (e: unknown) {
      if ((e as Error).name === 'AbortError') return
      setError(e instanceof Error ? e.message : 'Something went wrong')
    } finally {
      setLoading(false)
      setStreaming('')
    }
  }

  const submit = () => {
    if (!input.trim() && pendingFiles.length === 0) return
    const id = activeId ?? newId()
    if (!activeId) setActiveId(id)
    submitMessage(id, messages, input)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit() }
  }

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value)
    const el = e.target; el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`
  }

  const copyLast = () => {
    const last = [...messages].reverse().find(m => m.role === 'assistant')
    if (!last) return
    navigator.clipboard.writeText(last.content)
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }

  const isEmpty = messages.length === 0 && !loading
  const hasConversation = !isEmpty || !!streaming

  // Rotating placeholder
  const PLACEHOLDERS = [
    'What tasks are overdue right now?',
    'Summarize my team\'s workload…',
    'Create a task for the marketing team',
    'Who has the most open tasks?',
    'Schedule a team meeting for Friday',
    'What did we complete this week?',
    'Mark the design review as urgent',
    'Create a new project for Q3 launch',
  ]
  const [placeholderIdx, setPlaceholderIdx] = useState(0)
  const [placeholderVisible, setPlaceholderVisible] = useState(true)
  useEffect(() => {
    if (hasConversation) return
    const iv = setInterval(() => {
      setPlaceholderVisible(false)
      setTimeout(() => { setPlaceholderIdx(i => (i + 1) % PLACEHOLDERS.length); setPlaceholderVisible(true) }, 400)
    }, 3000)
    return () => clearInterval(iv)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasConversation])

  // ── Render ─────────────────────────────────────────────
  return (
    <>
      <TopBar title="Checki" />
      <div className="flex h-[calc(100vh-4rem)] overflow-hidden">

        {/* ── In-page sidebar (mobile only — desktop uses main sidebar) ── */}
        <aside className={cn(
          'flex-shrink-0 flex flex-col border-r border-line bg-surface transition-all duration-200 overflow-hidden lg:hidden',
          sidebarOpen ? 'w-60' : 'w-0'
        )}>
          {/* New chat button */}
          <div className="flex items-center gap-2 px-3 py-3 border-b border-line flex-shrink-0">
            <button
              onClick={() => startNewConversation()}
              className="flex-1 flex items-center gap-2 px-3 py-2 rounded-lg bg-accent text-white text-sm font-semibold hover:bg-accent-hover transition-colors"
            >
              <MessageSquarePlus className="h-4 w-4" />
              New chat
            </button>
            <button onClick={() => setSidebarOpen(false)} className="flex h-8 w-8 items-center justify-center rounded-lg text-faint hover:text-ink hover:bg-elevated transition-colors">
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>

          {/* Conversation list */}
          <div className="flex-1 overflow-y-auto scrollbar-none py-2">
            {convos.length === 0 ? (
              <p className="text-xs text-faint px-4 py-6 text-center">No conversations yet</p>
            ) : (
              groupConvos(convos).map(group => (
                <div key={group.label}>
                  <p className="text-[10px] font-bold text-faint uppercase tracking-wider px-4 pt-3 pb-1">{group.label}</p>
                  {group.items.map(c => (
                    <div key={c.id}
                      className={cn('group relative flex items-start gap-2 px-3 py-2 mx-1 rounded-lg cursor-pointer transition-colors',
                        activeId === c.id ? 'bg-accent/15' : 'hover:bg-elevated/60'
                      )}
                      onClick={() => openConversation(c.id)}
                    >
                      {renaming === c.id ? (
                        <input
                          autoFocus
                          value={renameVal}
                          onChange={e => setRenameVal(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') renameConversation(c.id, renameVal); if (e.key === 'Escape') setRenaming(null) }}
                          onBlur={() => renameConversation(c.id, renameVal || c.title)}
                          className="flex-1 text-xs bg-transparent outline-none border-b border-accent text-ink"
                          onClick={e => e.stopPropagation()}
                        />
                      ) : (
                        <div className="flex-1 min-w-0">
                          <p className={cn('text-xs font-medium truncate', activeId === c.id ? 'text-accent' : 'text-ink')}>{c.title}</p>
                          <p className="text-[10px] text-faint truncate mt-0.5">{c.preview}</p>
                        </div>
                      )}
                      <div className="flex-shrink-0 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={e => { e.stopPropagation(); setRenaming(c.id); setRenameVal(c.title) }}
                          className="h-5 w-5 flex items-center justify-center rounded text-faint hover:text-ink">
                          <Pencil className="h-2.5 w-2.5" />
                        </button>
                        <button onClick={e => { e.stopPropagation(); deleteConversation(c.id) }}
                          className="h-5 w-5 flex items-center justify-center rounded text-faint hover:text-danger">
                          <Trash2 className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>
        </aside>

        {/* ── Main area ── */}
        <div className={cn(
          'flex-1 flex flex-col bg-canvas overflow-hidden transition-all duration-500',
          hasConversation ? 'justify-start p-4' : 'items-center justify-center p-6'
        )}>
          <div className={cn(
            'w-full mx-auto transition-all duration-500',
            hasConversation ? 'max-w-3xl h-full flex flex-col' : 'max-w-2xl'
          )}>

            {/* ── Animated border box ── */}
            <div className={cn('relative isolate', hasConversation && 'flex-1 flex flex-col min-h-0')}>
              {/* Glow layers */}
              <div className="absolute inset-[-4px] rounded-2xl checki-border-spin blur-xl opacity-30 -z-10" />
              <div className="absolute inset-[-1px] rounded-2xl checki-border-spin blur-sm opacity-40 -z-10" />
              {/* Spinning border */}
              <div className={cn('relative z-0 rounded-2xl p-[1.5px] checki-border-spin', hasConversation && 'flex-1 flex flex-col min-h-0')}>
                {/* Inner surface */}
                <div
                  className={cn('card-spotlight rounded-[14px] bg-surface', hasConversation ? 'flex-1 flex flex-col min-h-0' : '')}
                  onMouseMove={e => {
                    const r = e.currentTarget.getBoundingClientRect()
                    e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - r.left}px`)
                    e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - r.top}px`)
                  }}
                  style={{ '--spotlight-color': 'rgba(139, 92, 246, 0.06)' } as React.CSSProperties}
                >
                  {/* Header */}
                  <div className="flex items-center gap-2 px-4 py-3 border-b border-line/50 flex-shrink-0">
                    {!sidebarOpen && (
                      <button onClick={() => setSidebarOpen(true)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-faint hover:text-ink hover:bg-elevated transition-colors lg:hidden">
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    )}
                    <Logo size={20} />
                    <span className="text-sm font-bold bg-gradient-to-r from-[#f97316] via-[#ec4899] to-[#8b5cf6] bg-clip-text text-transparent">Checki</span>
                    <span className="text-xs text-faint hidden sm:block">· your AI assistant</span>
                    <div className="ml-auto flex items-center gap-1">
                      {hasConversation && (
                        <button onClick={copyLast}
                          className={cn('flex items-center gap-1.5 text-xs px-2 h-7 rounded-lg transition-colors',
                            copied ? 'text-emerald-400 bg-emerald-500/10' : 'text-faint hover:text-ink hover:bg-elevated')}>
                          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
                        </button>
                      )}
                      {hasConversation && (
                        <button onClick={() => startNewConversation()} title="New chat"
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-faint hover:text-ink hover:bg-elevated transition-colors">
                          <MessageSquarePlus className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Messages (conversation state) */}
                  {hasConversation && (
                    <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-none min-h-0">
                      <div className="px-5 py-5 space-y-6">
                        {messages.map((msg, i) => (
                          <div key={i} className={cn('flex gap-3', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                            {msg.role === 'assistant' && <div className="mt-0.5 flex-shrink-0"><Logo size={20} /></div>}
                            <div className={cn('flex-1 min-w-0 max-w-[85%]', msg.role === 'user' && 'flex flex-col items-end')}>
                              {msg.role === 'user' ? (
                                <div className="rounded-2xl rounded-tr-sm px-4 py-2.5" style={{ background: 'rgba(139,92,246,0.14)', border: '1px solid rgba(139,92,246,0.22)' }}>
                                  <p className="text-sm text-ink">{msg.content}</p>
                                </div>
                              ) : (
                                <div className="space-y-3">
                                  <Markdown text={msg.content} />
                                  <MessageCards result={msg.result}
                                    onDraftTask={t => setDraft(t)} onDraftEvent={e => setDraftEvent(e)}
                                    onDraftProject={p => setDraftProject(p)} onDraftNote={n => setDraftNote(n)}
                                    onDraftCalNote={n => setDraftCalNote(n)} onDraftApprove={a => setDraftApprove(a)}
                                    onDraftReject={r => setDraftReject(r)} onDraftEvUpdate={u => setDraftEvUpdate(u)}
                                    onDraftEvAttendee={a => setDraftEvAttendee(a)}
                                    onDraftProjMem={m => setDraftProjMem(m)} onDraftInvite={inv => setDraftInvite(inv)}
                                  />
                                  {msg.result?.follow_ups && msg.result.follow_ups.length > 0 && i === messages.length - 1 && !loading && (
                                    <div className="flex flex-wrap gap-2 pt-1">
                                      {msg.result.follow_ups.map((fu, fi) => (
                                        <button key={fi} onClick={() => { setInput(fu); setTimeout(submit, 0) }} disabled={loading}
                                          className="text-xs px-3 py-1.5 rounded-xl border border-line text-muted hover:text-ink hover:bg-elevated transition-colors disabled:opacity-40">
                                          {fu}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                            {msg.role === 'user' && <div className="w-[22px] flex-shrink-0" />}
                          </div>
                        ))}
                        {loading && (
                          <div className="flex gap-3">
                            <div className="mt-0.5 flex-shrink-0"><Logo size={20} /></div>
                            <div className="flex-1 min-w-0">
                              {streaming ? <Markdown text={streaming} />
                                : <div className="flex items-center gap-1.5 py-2">
                                    <span className="dot-bounce h-2 w-2 rounded-full bg-muted" style={{ animationDelay: '0ms' }} />
                                    <span className="dot-bounce h-2 w-2 rounded-full bg-muted" style={{ animationDelay: '160ms' }} />
                                    <span className="dot-bounce h-2 w-2 rounded-full bg-muted" style={{ animationDelay: '320ms' }} />
                                  </div>}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Attached files */}
                  {pendingFiles.length > 0 && (
                    <div className="px-4 pb-1 flex flex-wrap gap-1.5 flex-shrink-0">
                      {pendingFiles.map((f, i) => (
                        <div key={i} className="flex items-center gap-1.5 bg-elevated border border-line rounded-lg px-2 py-1">
                          {f.mimeType.startsWith('image/')
                            ? <img src={f.dataUrl} alt="" className="h-4 w-4 rounded object-cover" />
                            : <FileText className="h-3.5 w-3.5 text-amber-400" />}
                          <span className="text-xs text-muted max-w-[100px] truncate">{f.name}</span>
                          <button onClick={() => setPendingFiles(p => p.filter((_, j) => j !== i))}><X className="h-3 w-3 text-faint hover:text-ink" /></button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Error */}
                  {error && (
                    <div className="flex items-center gap-2 text-xs text-danger px-4 pb-1 flex-shrink-0">
                      <span>{error}</span><button onClick={() => setError('')}><X className="h-3 w-3" /></button>
                    </div>
                  )}

                  {/* Input */}
                  <div className={cn('px-4 flex-shrink-0', hasConversation ? 'pt-2 pb-3 border-t border-line/40' : 'pt-2 pb-3')}>
                    <div className="relative">
                      <textarea ref={textareaRef} value={input} onChange={handleInput} onKeyDown={handleKeyDown}
                        placeholder={hasConversation ? 'Continue the conversation…' : ''}
                        rows={hasConversation ? 2 : 3}
                        className="w-full bg-transparent resize-none text-sm text-ink placeholder:text-faint outline-none leading-relaxed"
                        style={{ minHeight: hasConversation ? 52 : 90 }} />
                      {!hasConversation && !input && (
                        <span className="pointer-events-none absolute left-0 top-0 text-sm text-faint leading-relaxed transition-opacity duration-400"
                          style={{ opacity: placeholderVisible ? 1 : 0 }}>
                          {PLACEHOLDERS[placeholderIdx]}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-1">
                      <div className="flex items-center gap-1">
                        <div className="relative" ref={attachMenuRef}>
                          <button onClick={() => setShowAttachMenu(p => !p)} aria-label="Attach file"
                            className={cn('h-8 w-8 flex items-center justify-center rounded-lg transition-all cursor-pointer',
                              showAttachMenu ? 'text-accent bg-accent/10' : 'text-muted hover:text-ink hover:bg-elevated')}>
                            <motion.div
                              animate={{ rotate: showAttachMenu ? 45 : 0 }}
                              transition={{ type: 'spring', stiffness: 300, damping: 20, duration: 0.3 }}
                            >
                              <Plus className="h-4 w-4" />
                            </motion.div>
                          </button>
                          <AnimatePresence>
                            {showAttachMenu && (
                              <motion.div
                                initial={{ opacity: 0, y: 6, filter: 'blur(6px)' }}
                                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                                exit={{ opacity: 0, y: 6, filter: 'blur(6px)' }}
                                transition={{ type: 'spring', stiffness: 300, damping: 20, duration: 0.3 }}
                                className="absolute bottom-10 left-0 z-50 rounded-xl bg-surface border border-line shadow-xl py-1.5 min-w-[160px]"
                              >
                                <motion.button
                                  initial={{ opacity: 0, x: -10 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: 0.05 }}
                                  onClick={() => { fileInputRef.current?.click(); setShowAttachMenu(false) }}
                                  className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-ink hover:bg-elevated/60 transition-colors">
                                  <Paperclip className="h-4 w-4 text-faint" /> Attach a file
                                </motion.button>
                              </motion.div>
                            )}
                          </AnimatePresence>
                          <input ref={fileInputRef} type="file" multiple className="hidden" onChange={e => handleFiles(e.target.files)} />
                        </div>
                        <button onClick={() => setVoiceOn(v => !v)}
                          className={cn('h-8 w-8 flex items-center justify-center rounded-lg transition-all cursor-pointer',
                            voiceOn ? 'text-violet-400 bg-violet-500/15' : 'text-muted hover:text-ink hover:bg-elevated')}>
                          <Volume2 className="h-4 w-4" />
                        </button>
                        <button onClick={toggleListen} disabled={loading}
                          className={cn('flex items-center justify-center rounded-lg transition-all cursor-pointer disabled:opacity-40',
                            listening ? 'h-8 px-2 bg-danger/10 border border-danger/30 text-danger' : 'h-8 w-8 text-muted hover:text-ink hover:bg-elevated')}>
                          {listening ? <VoiceWaveform /> : <Mic className="h-4 w-4" />}
                        </button>
                      </div>
                      <button onClick={submit} disabled={loading || (!input.trim() && pendingFiles.length === 0)}
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-40 transition-all cursor-pointer">
                        {loading
                          ? <Loader2 className="h-4 w-4 text-accent-ink animate-spin" />
                          : <ArrowUp className="h-4 w-4 text-accent-ink" strokeWidth={2.5} />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick chips (empty state only) */}
            {!hasConversation && (
              <div className="flex gap-2 pt-5 overflow-x-auto scrollbar-none">
                {QUICK_ACTIONS.map(a => (
                  <button key={a} onClick={() => {
                    if (a === 'Create a task') { setInput('Create a task to '); textareaRef.current?.focus() }
                    else if (a === 'Schedule an event') { setInput('Schedule '); textareaRef.current?.focus() }
                    else if (a === 'Write a note') { setInput('Write a note about '); textareaRef.current?.focus() }
                    else { setInput(a); setTimeout(submit, 0) }
                  }}
                    className="flex-shrink-0 text-xs font-medium px-3 py-1.5 rounded-xl border border-line text-muted hover:text-ink hover:bg-elevated transition-all">
                    {a}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Modals ── */}
      {draftEvent && (
        <CM icon={<CalendarDays className="h-4 w-4 text-accent" />} title="Save event"
          body={<><p className="font-semibold text-sm text-ink">{draftEvent.title}</p><p className="text-xs text-muted">{new Date(draftEvent.date + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}{!draftEvent.all_day && draftEvent.start_time ? ` · ${draftEvent.start_time}${draftEvent.end_time ? `–${draftEvent.end_time}` : ''}` : ' · All day'}</p></>}
          confirmLabel="Save to calendar" confirmClass="bg-accent hover:bg-accent-hover"
          onCancel={() => setDraftEvent(null)}
          onConfirm={async () => { const r = await createCalendarEvent({ title: draftEvent.title, description: draftEvent.description, date: draftEvent.date, start_time: draftEvent.start_time ?? undefined, end_time: draftEvent.end_time ?? undefined, all_day: draftEvent.all_day, color: draftEvent.color ?? 'indigo', attendee_ids: [] }); if (r.error) throw new Error(r.error); setDraftEvent(null); router.refresh() }}
        />
      )}
      {draftProject && (
        <CM icon={<FolderPlus className="h-4 w-4 text-emerald-400" />} title="Create project"
          body={<><p className="font-semibold text-sm text-ink">{draftProject.name}</p>{draftProject.description && <p className="text-xs text-muted">{draftProject.description}</p>}</>}
          confirmLabel="Create project" confirmClass="bg-emerald-500 hover:bg-emerald-600"
          onCancel={() => setDraftProject(null)}
          onConfirm={async () => { await createProject({ name: draftProject.name, description: draftProject.description, color: draftProject.color ?? 'indigo', memberIds: [] }); setDraftProject(null); router.push('/projects'); router.refresh() }}
        />
      )}
      {draftNote && (
        <CM icon={<StickyNote className="h-4 w-4 text-amber-400" />} title="Save note"
          body={<><p className="font-semibold text-sm text-ink">{draftNote.title}</p><p className="text-xs text-muted line-clamp-4 whitespace-pre-wrap">{draftNote.content}</p></>}
          confirmLabel="Save note" confirmClass="bg-amber-500 hover:bg-amber-600"
          onCancel={() => setDraftNote(null)}
          onConfirm={async () => { await createNote(draftNote.title, draftNote.content); setDraftNote(null); router.push('/notes'); router.refresh() }}
        />
      )}
      {draftCalNote && (
        <CM icon={<CalendarPlus className="h-4 w-4 text-sky-400" />} title="Add calendar note"
          body={<><p className="font-semibold text-sm text-ink">{draftCalNote.title}</p><p className="text-xs text-muted">{new Date(draftCalNote.date + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p><p className="text-xs text-muted mt-1 line-clamp-3">{draftCalNote.content}</p></>}
          confirmLabel="Add to calendar" confirmClass="bg-sky-500 hover:bg-sky-600"
          onCancel={() => setDraftCalNote(null)}
          onConfirm={async () => { await createCalendarNote(draftCalNote.date, draftCalNote.title, draftCalNote.content); setDraftCalNote(null); router.push('/calendar'); router.refresh() }}
        />
      )}
      {draftApprove && (
        <CM icon={<ThumbsUp className="h-4 w-4 text-success" />} title="Approve task"
          body={<p className="text-sm text-muted">&ldquo;{draftApprove.task_title}&rdquo;</p>}
          confirmLabel="Approve" confirmClass="bg-success hover:opacity-90"
          onCancel={() => setDraftApprove(null)}
          onConfirm={async () => { await approveTask(draftApprove.task_id); setDraftApprove(null); router.refresh() }}
        />
      )}
      {draftReject && (
        <CM icon={<ThumbsDown className="h-4 w-4 text-danger" />} title="Reject task"
          body={<><p className="text-sm text-muted">&ldquo;{draftReject.task_title}&rdquo;</p><p className="text-xs text-faint">Reason: {draftReject.reason}</p></>}
          confirmLabel="Reject" confirmClass="bg-danger hover:opacity-90"
          onCancel={() => setDraftReject(null)}
          onConfirm={async () => { await rejectTask(draftReject.task_id, draftReject.reason); setDraftReject(null); router.refresh() }}
        />
      )}
      {draftEvUpdate && (
        <CM icon={<Pencil className="h-4 w-4 text-accent" />} title={`Update "${draftEvUpdate.event_title}"`}
          body={<ul className="text-xs text-muted space-y-0.5">{Object.entries(draftEvUpdate.changes).map(([k, v]) => <li key={k}><span className="font-medium text-ink capitalize">{k.replace('_', ' ')}</span>: {String(v)}</li>)}</ul>}
          confirmLabel="Apply" confirmClass="bg-accent hover:bg-accent-hover"
          onCancel={() => setDraftEvUpdate(null)}
          onConfirm={async () => { await updateCalendarEvent(draftEvUpdate.event_id, draftEvUpdate.changes); setDraftEvUpdate(null); router.refresh() }}
        />
      )}
      {draftEvAttendee && (
        <CM icon={<CalendarDays className="h-4 w-4 text-sky-400" />} title={`Add to "${draftEvAttendee.event_title}"`}
          body={<p className="text-sm text-muted">Add <span className="font-medium text-ink">{draftEvAttendee.member_name}</span> as an attendee to this event.</p>}
          confirmLabel="Add attendee" confirmClass="bg-sky-500 hover:bg-sky-600"
          onCancel={() => setDraftEvAttendee(null)}
          onConfirm={async () => { await addEventAttendee(draftEvAttendee.event_id, draftEvAttendee.member_id); setDraftEvAttendee(null); router.refresh() }}
        />
      )}
      {draftProjMem && (
        <CM icon={<Users className="h-4 w-4 text-violet-400" />} title="Add to project"
          body={<p className="text-sm text-muted">Add <span className="font-medium text-ink">{draftProjMem.user_name}</span> to <span className="font-medium text-ink">{draftProjMem.project_name}</span></p>}
          confirmLabel="Add member" confirmClass="bg-violet-500 hover:bg-violet-600"
          onCancel={() => setDraftProjMem(null)}
          onConfirm={async () => { await addProjectMember(draftProjMem.project_id, draftProjMem.user_id); setDraftProjMem(null); router.refresh() }}
        />
      )}
      {draftInvite && (
        <CM icon={<UserPlus className="h-4 w-4 text-emerald-400" />} title={`Invite ${draftInvite.full_name}`}
          body={<><p className="text-sm text-muted">{draftInvite.email}</p><p className="text-xs text-faint capitalize">{draftInvite.role}{draftInvite.department ? ` · ${draftInvite.department}` : ''}</p></>}
          confirmLabel="Send invite" confirmClass="bg-emerald-500 hover:bg-emerald-600"
          onCancel={() => setDraftInvite(null)}
          onConfirm={async () => { await inviteTeamMember({ full_name: draftInvite.full_name, email: draftInvite.email, roles: [draftInvite.role], department: draftInvite.department, phone: draftInvite.phone ?? '' }); setDraftInvite(null); router.push('/team'); router.refresh() }}
        />
      )}

      {draft && (
        <AddTaskModal companyId={companyId} currentUserId={currentUserId} teamMembers={teamMembers} positions={positions}
          initialTitle={draft.title} initialDescription={draft.description} initialItems={draft.steps}
          initialUrgent={draft.urgent} initialAssigneeId={draft.assignee_id ?? undefined} projectId={draft.project_id ?? undefined}
          onClose={() => setDraft(null)} onSuccess={() => { setDraft(null); router.refresh() }}
        />
      )}
    </>
  )
}

// ── Inline action cards ────────────────────────────────────
function MessageCards({ result, onDraftTask, onDraftEvent, onDraftProject, onDraftNote, onDraftCalNote, onDraftApprove, onDraftReject, onDraftEvUpdate, onDraftEvAttendee, onDraftProjMem, onDraftInvite }: {
  result?: AgentResult
  onDraftTask:        (t: NonNullable<AgentResult['task']>) => void
  onDraftEvent:       (e: NonNullable<AgentResult['event']>) => void
  onDraftProject:     (p: NonNullable<AgentResult['project']>) => void
  onDraftNote:        (n: NonNullable<AgentResult['note']>) => void
  onDraftCalNote:     (n: NonNullable<AgentResult['calendar_note']>) => void
  onDraftApprove:     (a: NonNullable<AgentResult['approve']>) => void
  onDraftReject:      (r: NonNullable<AgentResult['reject']>) => void
  onDraftEvUpdate:    (u: NonNullable<AgentResult['event_update']>) => void
  onDraftEvAttendee:  (a: NonNullable<AgentResult['event_attendee']>) => void
  onDraftProjMem:     (m: NonNullable<AgentResult['project_member']>) => void
  onDraftInvite:      (i: NonNullable<AgentResult['invite']>) => void
}) {
  if (!result) return null
  // If auto_confirm was set, the action already executed — no cards needed (except create_task which needs modal)
  if (result.auto_confirm && result.intent !== 'answer') {
    const needsCard = result.intent === 'multi'
      ? (result.actions ?? []).some(a => a.intent === 'create_task')
      : result.intent === 'create_task'
    if (!needsCard) return null
  }
  const actions = result.intent === 'multi' && result.actions?.length ? result.actions : [result]
  return (
    <div className="space-y-2">
      {actions.map((result, idx) => <div key={idx}>
      {result.intent === 'create_task' && result.task && (
        <ActionCard icon={<ListChecks className="h-4 w-4 text-accent" />} title={result.task.title}
          sub={result.task.assignee_name ? `→ ${result.task.assignee_name}` : undefined}
          badge={result.task.urgent ? <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-danger/15 text-danger">Urgent</span> : undefined}
          body={result.task.steps?.slice(0, 5).map((s, i) => <p key={i} className="text-xs text-faint flex gap-2"><span>·</span>{s}</p>)}
          label="Review & create →" color="bg-accent hover:bg-accent-hover" onClick={() => onDraftTask(result.task!)} />
      )}
      {result.intent === 'create_event' && result.event && (
        <ActionCard icon={<CalendarDays className="h-4 w-4 text-accent" />} title={result.event.title}
          sub={new Date(result.event.date + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + (!result.event.all_day && result.event.start_time ? ` · ${result.event.start_time}` : '')}
          label="Confirm & save →" color="bg-accent hover:bg-accent-hover" onClick={() => onDraftEvent(result.event!)} />
      )}
      {result.intent === 'create_project' && result.project && (
        <ActionCard icon={<FolderPlus className="h-4 w-4 text-emerald-400" />} title={result.project.name}
          sub={result.project.description} label="Create project →" color="bg-emerald-500 hover:bg-emerald-600" onClick={() => onDraftProject(result.project!)} />
      )}
      {result.intent === 'create_note' && result.note && (
        <ActionCard icon={<StickyNote className="h-4 w-4 text-amber-400" />} title={result.note.title}
          sub={result.note.content.slice(0, 80)} label="Save note →" color="bg-amber-500 hover:bg-amber-600" onClick={() => onDraftNote(result.note!)} />
      )}
      {result.intent === 'create_calendar_note' && result.calendar_note && (
        <ActionCard icon={<CalendarPlus className="h-4 w-4 text-sky-400" />} title={result.calendar_note.title}
          sub={new Date(result.calendar_note.date + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
          label="Add to calendar →" color="bg-sky-500 hover:bg-sky-600" onClick={() => onDraftCalNote(result.calendar_note!)} />
      )}
      {result.intent === 'approve_task' && result.approve && (
        <ActionCard icon={<ThumbsUp className="h-4 w-4 text-success" />} title={`Approve "${result.approve.task_title}"`}
          label="Confirm approval →" color="bg-success hover:opacity-90" onClick={() => onDraftApprove(result.approve!)} />
      )}
      {result.intent === 'reject_task' && result.reject && (
        <ActionCard icon={<ThumbsDown className="h-4 w-4 text-danger" />} title={`Reject "${result.reject.task_title}"`}
          sub={`Reason: ${result.reject.reason}`} label="Confirm rejection →" color="bg-danger hover:opacity-90" onClick={() => onDraftReject(result.reject!)} />
      )}
      {result.intent === 'update_event' && result.event_update && (
        <ActionCard icon={<Pencil className="h-4 w-4 text-accent" />} title={`Update "${result.event_update.event_title}"`}
          sub={Object.entries(result.event_update.changes).map(([k, v]) => `${k}: ${v}`).join(' · ')}
          label="Apply changes →" color="bg-accent hover:bg-accent-hover" onClick={() => onDraftEvUpdate(result.event_update!)} />
      )}
      {result.intent === 'add_event_attendee' && result.event_attendee && (
        <ActionCard icon={<CalendarDays className="h-4 w-4 text-sky-400" />}
          title={`Add ${result.event_attendee.member_name} to "${result.event_attendee.event_title}"`}
          label="Add attendee →" color="bg-sky-500 hover:bg-sky-600" onClick={() => onDraftEvAttendee(result.event_attendee!)} />
      )}
      {result.intent === 'add_project_member' && result.project_member && (
        <ActionCard icon={<Users className="h-4 w-4 text-violet-400" />}
          title={`Add ${result.project_member.user_name} to ${result.project_member.project_name}`}
          label="Confirm →" color="bg-violet-500 hover:bg-violet-600" onClick={() => onDraftProjMem(result.project_member!)} />
      )}
      {result.intent === 'invite_member' && result.invite && (
        <ActionCard icon={<UserPlus className="h-4 w-4 text-emerald-400" />} title={`Invite ${result.invite.full_name}`}
          sub={`${result.invite.email} · ${result.invite.role}`} label="Send invite →" color="bg-emerald-500 hover:bg-emerald-600" onClick={() => onDraftInvite(result.invite!)} />
      )}
      {result.intent === 'update_task' && result.task_update && (
        <ActionCard icon={<Zap className="h-4 w-4 text-warning" />}
          title={`${result.task_update.change === 'complete' ? 'Complete' : result.task_update.change === 'urgent' ? 'Mark urgent' : 'Update'} "${result.task_update.task_title}"`}
          label="Apply →" color="bg-warning hover:opacity-90" onClick={() => {}} />
      )}
      </div>)}
    </div>
  )
}

function ActionCard({ icon, title, sub, badge, body, label, color, onClick }: {
  icon: React.ReactNode; title: string; sub?: string; badge?: React.ReactNode
  body?: React.ReactNode[]; label: string; color: string; onClick: () => void
}) {
  return (
    <div className="rounded-xl border border-line bg-elevated/60 p-3 space-y-2">
      <div className="flex items-start gap-2">
        <div className="mt-0.5 flex-shrink-0">{icon}</div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-ink">{title}</p>
          {sub && <p className="text-xs text-muted mt-0.5">{sub}</p>}
        </div>
        {badge}
      </div>
      {body && body.length > 0 && <div className="pl-6 space-y-0.5">{body}</div>}
      <button onClick={onClick}
        className={cn('w-full py-2 rounded-lg text-white text-xs font-semibold transition-colors', color)}>
        {label}
      </button>
    </div>
  )
}

// ── Shared confirm modal ───────────────────────────────────
function CM({ icon, title, body, confirmLabel, confirmClass, onCancel, onConfirm }: {
  icon: React.ReactNode; title: string; body: React.ReactNode
  confirmLabel: string; confirmClass: string; onCancel: () => void; onConfirm: () => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const [err, setErr]   = useState('')
  const run = async () => { setBusy(true); setErr(''); try { await onConfirm() } catch (e) { setErr(e instanceof Error ? e.message : 'Error') } finally { setBusy(false) } }
  return (
    <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-4" onClick={onCancel}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      <div className="relative w-full max-w-sm bg-surface rounded-2xl shadow-2xl p-5 space-y-4" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-2">{icon}<h3 className="text-sm font-bold text-ink">{title}</h3></div>
        <div className="rounded-xl bg-elevated border border-line p-3 space-y-1">{body}</div>
        {err && <p className="text-xs text-danger">{err}</p>}
        <div className="flex gap-2">
          <button onClick={onCancel} className="flex-1 py-2 rounded-xl text-sm font-medium text-muted bg-elevated border border-line hover:text-ink transition-colors">Cancel</button>
          <button onClick={run} disabled={busy} className={cn('flex-1 py-2 rounded-xl text-white text-sm font-semibold disabled:opacity-60 transition-colors', confirmClass)}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin mx-auto" /> : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
