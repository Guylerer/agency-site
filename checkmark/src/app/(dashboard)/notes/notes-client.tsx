'use client'

import { useState, useTransition, useRef, useEffect } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'
import { Plus, Trash2, Sparkles, FileText, Check, RotateCcw, X, Search, Lock, Unlock } from 'lucide-react'
import { PinModal } from '@/components/modals/pin-modal'
import { createNote, updateNote, deleteNote, convertNoteToChecklist, lockNote, unlockNote } from '@/app/actions/notes'
import type { Note, ChecklistItem } from '@/app/actions/notes'
import { TopBar } from '@/components/layout/top-bar'
import { OriginButton } from '@/components/ui/origin-button'

interface Props {
  initialNotes: Note[]
  notesReady: boolean
}

const CARD_COLORS = [
  { bar: 'bg-violet-400', ring: 'ring-violet-400/30', hover: 'hover:ring-violet-400/60' },
  { bar: 'bg-amber-400',  ring: 'ring-amber-400/30',  hover: 'hover:ring-amber-400/60' },
  { bar: 'bg-accent',     ring: 'ring-accent/30',     hover: 'hover:ring-accent/60' },
  { bar: 'bg-emerald-400',ring: 'ring-emerald-400/30',hover: 'hover:ring-emerald-400/60' },
  { bar: 'bg-pink-400',   ring: 'ring-pink-400/30',   hover: 'hover:ring-pink-400/60' },
]

// Stable color assigned by note id so it doesn't shift on re-order
function noteColor(id: string) {
  let hash = 0
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  return CARD_COLORS[hash % CARD_COLORS.length]
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })
}

const SQL_SNIPPET = `create table notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  company_id uuid not null,
  title text not null default '',
  content text not null default '',
  checklist jsonb default null,
  is_checklist boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table notes enable row level security;
create policy "notes_own" on notes for all using (user_id = auth.uid());`


// ── Edit modal ──────────────────────────────────────────────────────────────
function NoteModal({
  note, onClose, onSave, onDelete,
}: {
  note: Note
  onClose: () => void
  onSave: (id: string, fields: Partial<Note>) => void
  onDelete: (id: string) => void
}) {
  const [title, setTitle]         = useState(note.title === 'Untitled' ? '' : note.title)
  const [content, setContent]     = useState(note.content)
  const [isChecklist, setIsChecklist] = useState(note.is_checklist)
  const [checklist, setChecklist] = useState<ChecklistItem[]>(note.checklist ?? [])
  const [isLocked, setIsLocked]   = useState(note.is_locked)
  const [showPinModal, setShowPinModal] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [isPending, startTransition] = useTransition()
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const titleRef  = useRef<HTMLInputElement>(null)
  const color     = noteColor(note.id)

  useEffect(() => { setTimeout(() => titleRef.current?.focus(), 50) }, [])

  // Close on Escape
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [onClose])

  const scheduleSave = (fields: Parameters<typeof onSave>[1]) => {
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      startTransition(() => { updateNote(note.id, fields) })
      onSave(note.id, fields)
    }, 600)
  }

  const handleTitleChange = (v: string) => {
    setTitle(v)
    scheduleSave({ title: v || 'Untitled', content, checklist: isChecklist ? checklist : null, is_checklist: isChecklist })
  }

  const handleContentChange = (v: string) => {
    setContent(v)
    scheduleSave({ title: title || 'Untitled', content: v, checklist: isChecklist ? checklist : null, is_checklist: isChecklist })
  }

  const handleChecklistToggle = (idx: number) => {
    const updated = checklist.map((item, i) => i === idx ? { ...item, checked: !item.checked } : item)
    setChecklist(updated)
    startTransition(() => updateNote(note.id, { checklist: updated }))
    onSave(note.id, { checklist: updated })
  }

  const handleConvertToChecklist = async () => {
    if (!content.trim()) return
    setAiLoading(true)
    try {
      const items = await convertNoteToChecklist(note.id, content)
      setChecklist(items)
      setIsChecklist(true)
      onSave(note.id, { is_checklist: true, checklist: items })
    } catch {
      alert('AI failed — try again')
    } finally {
      setAiLoading(false)
    }
  }

  const handleRevertToText = () => {
    startTransition(() => updateNote(note.id, { is_checklist: false, checklist: null }))
    setIsChecklist(false)
    setChecklist([])
    onSave(note.id, { is_checklist: false, checklist: null })
  }

  const handleLockSubmit = (pin: string) => {
    startTransition(() => lockNote(note.id, pin))
    setIsLocked(true)
    setShowPinModal(false)
    onSave(note.id, { is_locked: true, lock_pin: pin })
    onClose()
  }

  const handleUnlock = () => {
    startTransition(() => unlockNote(note.id))
    setIsLocked(false)
    onSave(note.id, { is_locked: false, lock_pin: null })
  }

  const handleDelete = () => {
    if (!confirm('Delete this note?')) return
    onDelete(note.id)
    onClose()
  }

  const portal = createPortal(
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 sm:p-8">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-xl bg-surface rounded-3xl shadow-2xl flex flex-col overflow-hidden" style={{ maxHeight: 'calc(100vh - 64px)' }}>

        {/* Colored top bar */}
        <div className={cn('h-1 w-full flex-shrink-0', color.bar)} />

        {/* Header */}
        <div className="flex items-center gap-3 px-6 py-4 border-b border-line-soft flex-shrink-0">
          <div className="flex-1 min-w-0">
            <input
              ref={titleRef}
              value={title}
              onChange={e => handleTitleChange(e.target.value)}
              placeholder="Note title…"
              className="w-full text-lg font-bold text-ink bg-transparent border-none outline-none placeholder:text-faint"
            />
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            {isPending && <span className="text-[10px] text-faint mr-1">Saving…</span>}
            <button onClick={handleDelete} className="h-8 w-8 flex items-center justify-center rounded-xl text-faint hover:text-danger hover:bg-danger/10 transition-colors">
              <Trash2 className="h-4 w-4" />
            </button>
            <button onClick={onClose} className="h-8 w-8 flex items-center justify-center rounded-xl text-faint hover:text-ink hover:bg-elevated transition-colors">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {isChecklist && checklist.length > 0 ? (
            <div className="space-y-3">
              {checklist.map((item, idx) => (
                <label key={idx} className="flex items-start gap-3 cursor-pointer group">
                  <button
                    onClick={() => handleChecklistToggle(idx)}
                    className={cn(
                      'mt-0.5 h-5 w-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-colors',
                      item.checked ? 'bg-emerald-500 border-emerald-500' : 'border-line group-hover:border-accent'
                    )}
                  >
                    {item.checked && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
                  </button>
                  <span className={cn('text-sm leading-relaxed', item.checked ? 'line-through text-faint' : 'text-ink')}>
                    {item.text}
                  </span>
                </label>
              ))}
              <p className="text-xs text-faint pt-2 pl-8">
                {checklist.filter(i => i.checked).length} / {checklist.length} done
              </p>
            </div>
          ) : (
            <textarea
              value={content}
              onChange={e => handleContentChange(e.target.value)}
              placeholder="Write anything…"
              className="w-full min-h-52 text-sm text-ink bg-transparent border-none outline-none resize-none placeholder:text-faint leading-relaxed"
            />
          )}
        </div>

        {/* Footer toolbar */}
        <div className="flex items-center gap-2 px-6 py-3 border-t border-line-soft flex-shrink-0">
          <span className="text-xs text-faint">{formatDate(note.updated_at)}</span>
          <div className="flex-1" />

          {/* Lock / unlock */}
          {isLocked ? (
            <button
              onClick={handleUnlock}
              className="flex items-center gap-1.5 px-3 h-8 rounded-xl bg-amber-500/15 text-amber-400 text-xs font-semibold hover:bg-amber-500/25 transition-colors"
            >
              <Unlock className="h-3.5 w-3.5" /> Remove lock
            </button>
          ) : (
            <button
              onClick={() => setShowPinModal(true)}
              className="flex items-center gap-1.5 px-3 h-8 rounded-xl bg-elevated text-muted text-xs font-medium hover:text-ink hover:bg-elevated/80 transition-colors"
            >
              <Lock className="h-3.5 w-3.5" /> Lock note
            </button>
          )}

          {!isChecklist ? (
            <button
              onClick={handleConvertToChecklist}
              disabled={aiLoading || !content.trim()}
              className="flex items-center gap-1.5 px-3 h-8 rounded-xl bg-violet-500/15 text-violet-400 text-xs font-semibold hover:bg-violet-500/25 disabled:opacity-40 transition-colors"
            >
              {aiLoading ? (
                <span className="flex gap-0.5 px-1">
                  {[0,1,2].map(i => <span key={i} className="h-1 w-1 rounded-full bg-violet-400 animate-pulse" style={{ animationDelay: `${i*0.15}s` }} />)}
                </span>
              ) : <Sparkles className="h-3.5 w-3.5" />}
              {aiLoading ? 'Converting…' : 'Make checklist with AI'}
            </button>
          ) : (
            <button onClick={handleRevertToText} className="flex items-center gap-1.5 px-3 h-8 rounded-xl bg-elevated text-muted text-xs font-medium hover:text-ink transition-colors">
              <RotateCcw className="h-3 w-3" /> Back to text
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  )

  return (
    <>
      {portal}
      {showPinModal && (
        <PinModal
          mode="set"
          onSubmit={(pin) => handleLockSubmit(pin)}
          onClose={() => setShowPinModal(false)}
        />
      )}
    </>
  )
}

// ── Note card ───────────────────────────────────────────────────────────────
function NoteCard({ note, colorIdx, onClick }: { note: Note; colorIdx: number; onClick: () => void }) {
  const color = noteColor(note.id)
  const preview = note.content.trim().slice(0, 180)
  const checklistPreview = note.checklist?.slice(0, 4) ?? []
  const locked = note.is_locked

  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full text-left bg-surface rounded-2xl ring-1 overflow-hidden transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.98] flex flex-col h-44',
        color.ring, color.hover
      )}
    >
      {/* Colored top strip */}
      <div className={cn('h-1 w-full flex-shrink-0', color.bar)} />

      <div className="flex flex-col flex-1 px-4 pt-3 pb-4 min-h-0 relative">

        {/* Lock overlay */}
        {locked && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface/80 backdrop-blur-[3px] z-10">
            <div className="h-10 w-10 rounded-full bg-elevated flex items-center justify-center">
              <Lock className="h-4 w-4 text-faint" />
            </div>
            <p className="text-xs text-faint font-medium">PIN protected</p>
          </div>
        )}

        {/* Title */}
        <p className={cn('text-sm font-bold text-ink leading-snug mb-2 truncate flex-shrink-0', locked && 'blur-[2px]')}>
          {note.title || 'Untitled'}
        </p>

        {/* Content preview */}
        <div className={cn('flex-1 overflow-hidden', locked && 'blur-sm select-none')}>
          {note.is_checklist && checklistPreview.length > 0 ? (
            <div className="space-y-1.5">
              {checklistPreview.map((item, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className={cn(
                    'h-3.5 w-3.5 rounded flex items-center justify-center flex-shrink-0 border',
                    item.checked ? 'bg-emerald-500 border-emerald-500' : 'border-line'
                  )}>
                    {item.checked && <Check className="h-2 w-2 text-white" strokeWidth={3} />}
                  </div>
                  <span className={cn('text-xs leading-snug truncate', item.checked ? 'line-through text-faint' : 'text-muted')}>
                    {item.text}
                  </span>
                </div>
              ))}
            </div>
          ) : preview ? (
            <p className="text-xs text-muted leading-relaxed line-clamp-4 whitespace-pre-wrap">{preview}</p>
          ) : (
            <p className="text-xs text-faint italic">Empty note</p>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between mt-2 flex-shrink-0">
          <span className="text-[10px] text-faint">{formatDate(note.updated_at)}</span>
          <div className="flex items-center gap-1.5">
            {locked && <Lock className="h-3 w-3 text-faint" />}
            {note.is_checklist && !locked && (
              <span className="text-[10px] font-semibold text-violet-400 bg-violet-400/10 px-1.5 py-0.5 rounded-full">
                Checklist
              </span>
            )}
          </div>
        </div>
      </div>
    </button>
  )
}

// ── Main component ──────────────────────────────────────────────────────────
export function NotesClient({ initialNotes, notesReady }: Props) {
  const [notes, setNotes]           = useState<Note[]>(initialNotes)
  const [openNote, setOpenNote]     = useState<Note | null>(null)
  const [pinTarget, setPinTarget]   = useState<Note | null>(null)
  const [search, setSearch]         = useState('')
  const [isPending, startTransition] = useTransition()
  const [mounted, setMounted]       = useState(false)

  const searchParams = useSearchParams()
  const router = useRouter()

  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      router.replace('/notes')
      handleNewNote()
    }
  }, [])

  const handleNewNote = () => {
    startTransition(async () => {
      try {
        const note = await createNote('', '')
        setNotes(prev => [note, ...prev])
        setOpenNote(note)
      } catch (e: unknown) {
        alert(e instanceof Error ? e.message : 'Failed to create note')
      }
    })
  }

  const handleSave = (id: string, fields: Partial<Pick<Note, 'title' | 'content' | 'checklist' | 'is_checklist'>>) => {
    setNotes(prev => prev.map(n => n.id === id ? { ...n, ...fields, updated_at: new Date().toISOString() } : n))
    // keep openNote in sync
    setOpenNote(prev => prev?.id === id ? { ...prev, ...fields } : prev)
  }

  const handleDelete = (id: string) => {
    startTransition(async () => {
      try {
        await deleteNote(id)
        setNotes(prev => prev.filter(n => n.id !== id))
        setOpenNote(null)
      } catch (e: unknown) {
        alert(e instanceof Error ? e.message : 'Failed to delete')
      }
    })
  }

  const filtered = notes.filter(n => {
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
  })

  if (!notesReady) {
    return (
      <div className="flex flex-col h-full">
        <TopBar title="Notes" />
        <div className="flex flex-col items-center justify-center flex-1 p-8 gap-5">
          <div className="h-14 w-14 rounded-2xl bg-elevated flex items-center justify-center">
            <FileText className="h-6 w-6 text-faint" />
          </div>
          <div className="text-center max-w-sm">
            <h3 className="text-base font-semibold text-ink">Notes not set up yet</h3>
            <p className="text-sm text-faint mt-1 mb-4">Run this SQL in your Supabase SQL editor:</p>
            <pre className="text-left text-[11px] bg-elevated border border-line rounded-xl p-4 text-muted overflow-x-auto whitespace-pre-wrap">{SQL_SNIPPET}</pre>
            <p className="text-xs text-faint mt-3">Refresh after running.</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <TopBar
        title="Notes"
        hideSearch
        action={
          <OriginButton
            onClick={handleNewNote}
            disabled={isPending}
            className="px-4 h-9 rounded-xl text-sm font-semibold"
          >
            <Plus className="h-4 w-4" /> New note
          </OriginButton>
        }
      />

      <div className="flex-1 overflow-y-auto px-4 py-5 lg:px-6 xl:px-8">
        <div className="max-w-5xl mx-auto">

        {/* Search */}
        {notes.length > 0 && (
          <div className="flex justify-center mb-6">
            <div className="relative w-full max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-faint pointer-events-none" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search notes…"
                autoComplete="off"
                className="w-full pl-9 pr-4 py-2 rounded-xl bg-surface border border-line text-sm text-ink placeholder:text-faint outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-all"
              />
            </div>
          </div>
        )}

        {/* Empty state */}
        {notes.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <div className="h-16 w-16 rounded-2xl bg-elevated flex items-center justify-center">
              <FileText className="h-7 w-7 text-faint" />
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold text-ink">No notes yet</p>
              <p className="text-xs text-faint mt-1">Click "New note" to get started</p>
            </div>
            <OriginButton
              onClick={handleNewNote}
              className="px-4 h-9 rounded-xl text-sm font-semibold"
            >
              <Plus className="h-4 w-4" /> New note
            </OriginButton>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-2">
            <Search className="h-8 w-8 text-faint" />
            <p className="text-sm text-faint">No notes match "{search}"</p>
          </div>
        ) : (
          <div className="space-y-8">
            {(() => {
              // Group notes by "Month Year"
              const groups = new Map<string, Note[]>()
              for (const note of filtered) {
                const label = new Date(note.updated_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
                groups.set(label, [...(groups.get(label) ?? []), note])
              }
              return Array.from(groups.entries()).map(([label, groupNotes]) => (
                <div key={label}>
                  <p className="text-xs font-bold text-faint uppercase tracking-widest mb-3 px-1">{label}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {groupNotes.map((note, i) => (
                      <NoteCard
                        key={note.id}
                        note={note}
                        colorIdx={i}
                        onClick={() => note.is_locked ? setPinTarget(note) : setOpenNote(note)}
                      />
                    ))}
                  </div>
                </div>
              ))
            })()}
          </div>
        )}
        </div>
      </div>

      {/* Edit modal */}
      {mounted && openNote && (
        <NoteModal
          note={openNote}
          onClose={() => setOpenNote(null)}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}

      {/* PIN entry for locked notes */}
      {mounted && pinTarget && (
        <PinModal
          mode="enter"
          onSubmit={(pin, setError) => {
            if (pin === pinTarget.lock_pin) {
              setOpenNote(pinTarget)
              setPinTarget(null)
            } else {
              setError('Wrong PIN — try again')
            }
          }}
          onClose={() => setPinTarget(null)}
        />
      )}
    </div>
  )
}
