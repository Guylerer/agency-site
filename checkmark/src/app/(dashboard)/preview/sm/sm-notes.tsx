'use client'

import { useState, useTransition, useRef, useEffect } from 'react'
import { cn } from '@/lib/utils'
import { Plus, Trash2, Sparkles, FileText, Check, RotateCcw, Save } from 'lucide-react'
import { createNote, updateNote, deleteNote, convertNoteToChecklist } from '@/app/actions/notes'
import type { Note, ChecklistItem } from '@/app/actions/notes'

interface Props {
  initialNotes: Note[]
  notesReady: boolean
}

function formatDate(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })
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

export function SMNotes({ initialNotes, notesReady }: Props) {
  const [notes, setNotes] = useState<Note[]>(initialNotes)
  const [selectedId, setSelectedId] = useState<string | null>(initialNotes[0]?.id ?? null)
  const [isPending, startTransition] = useTransition()
  const [aiLoading, setAiLoading] = useState(false)
  const [saveTimer, setSaveTimer] = useState<NodeJS.Timeout | null>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const contentRef = useRef<HTMLTextAreaElement>(null)

  const selected = notes.find(n => n.id === selectedId) ?? null

  // Auto-save on content change
  const scheduleAutoSave = (id: string, title: string, content: string) => {
    if (saveTimer) clearTimeout(saveTimer)
    const t = setTimeout(() => {
      startTransition(() => updateNote(id, { title, content }))
    }, 800)
    setSaveTimer(t)
  }

  const handleNewNote = () => {
    startTransition(async () => {
      try {
        const note = await createNote('', '')
        setNotes(prev => [note, ...prev])
        setSelectedId(note.id)
        setTimeout(() => titleRef.current?.focus(), 50)
      } catch (e: unknown) {
        alert(e instanceof Error ? e.message : 'Failed to create note')
      }
    })
  }

  const handleSelect = (id: string) => setSelectedId(id)

  const handleTitleChange = (val: string) => {
    if (!selected) return
    setNotes(prev => prev.map(n => n.id === selected.id ? { ...n, title: val, updated_at: new Date().toISOString() } : n))
    scheduleAutoSave(selected.id, val, selected.content)
  }

  const handleContentChange = (val: string) => {
    if (!selected) return
    setNotes(prev => prev.map(n => n.id === selected.id ? { ...n, content: val, updated_at: new Date().toISOString() } : n))
    scheduleAutoSave(selected.id, selected.title, val)
  }

  const handleDelete = (id: string) => {
    if (!confirm('Delete this note?')) return
    startTransition(async () => {
      try {
        await deleteNote(id)
        setNotes(prev => {
          const remaining = prev.filter(n => n.id !== id)
          setSelectedId(remaining[0]?.id ?? null)
          return remaining
        })
      } catch (e: unknown) {
        alert(e instanceof Error ? e.message : 'Failed to delete')
      }
    })
  }

  const handleConvertToChecklist = async () => {
    if (!selected || !selected.content.trim()) return
    setAiLoading(true)
    try {
      const checklist = await convertNoteToChecklist(selected.id, selected.content)
      setNotes(prev => prev.map(n =>
        n.id === selected.id ? { ...n, is_checklist: true, checklist } : n
      ))
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'AI failed — try again')
    } finally {
      setAiLoading(false)
    }
  }

  const handleRevertToText = () => {
    if (!selected) return
    startTransition(async () => {
      await updateNote(selected.id, { is_checklist: false, checklist: null })
      setNotes(prev => prev.map(n =>
        n.id === selected.id ? { ...n, is_checklist: false, checklist: null } : n
      ))
    })
  }

  const handleChecklistToggle = (itemIdx: number) => {
    if (!selected?.checklist) return
    const updated = selected.checklist.map((item, i) =>
      i === itemIdx ? { ...item, checked: !item.checked } : item
    ) as ChecklistItem[]
    setNotes(prev => prev.map(n => n.id === selected.id ? { ...n, checklist: updated } : n))
    startTransition(() => updateNote(selected.id, { checklist: updated }))
  }

  if (!notesReady) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 gap-5">
        <div className="h-14 w-14 rounded-2xl bg-elevated flex items-center justify-center">
          <FileText className="h-6 w-6 text-faint" />
        </div>
        <div className="text-center max-w-sm">
          <h3 className="text-base font-semibold text-ink">Notes table not set up yet</h3>
          <p className="text-sm text-faint mt-1 mb-4">Run this SQL in your Supabase SQL editor to enable notes:</p>
          <pre className="text-left text-[11px] bg-elevated border border-line rounded-xl p-4 text-muted overflow-x-auto whitespace-pre-wrap">
            {SQL_SNIPPET}
          </pre>
          <p className="text-xs text-faint mt-3">After running, refresh the page.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full overflow-hidden pb-16 lg:pb-0">
      {/* Notes list sidebar */}
      <div className="w-56 flex-shrink-0 border-r border-line flex flex-col bg-surface">
        <div className="flex items-center justify-between px-4 h-12 border-b border-line-soft flex-shrink-0">
          <span className="text-sm font-semibold text-ink">Notes</span>
          <button
            onClick={handleNewNote}
            disabled={isPending}
            className="h-7 w-7 rounded-lg flex items-center justify-center text-faint hover:text-ink hover:bg-elevated transition-colors disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {notes.length === 0 ? (
            <div className="flex flex-col items-center py-10 px-4 gap-2">
              <FileText className="h-6 w-6 text-faint" />
              <p className="text-xs text-faint text-center">No notes yet. Click + to create one.</p>
            </div>
          ) : (
            notes.map(note => (
              <button
                key={note.id}
                onClick={() => handleSelect(note.id)}
                className={cn(
                  'w-full text-left px-4 py-3 border-b border-line-soft transition-colors',
                  selectedId === note.id ? 'bg-accent/10' : 'hover:bg-elevated'
                )}
              >
                <p className="text-sm font-medium text-ink truncate">
                  {note.title || 'Untitled'}
                </p>
                <p className="text-xs text-faint mt-0.5 truncate">
                  {note.is_checklist ? '✓ Checklist · ' : ''}{formatDate(note.updated_at)}
                </p>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {selected === null ? (
          <div className="flex flex-col items-center justify-center h-full gap-3">
            <FileText className="h-10 w-10 text-faint" />
            <p className="text-sm text-faint">Select a note or create a new one</p>
            <button
              onClick={handleNewNote}
              className="flex items-center gap-1.5 px-4 h-9 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent-hover transition-colors"
            >
              <Plus className="h-4 w-4" /> New Note
            </button>
          </div>
        ) : (
          <>
            {/* Toolbar */}
            <div className="flex items-center gap-2 px-5 h-12 border-b border-line-soft flex-shrink-0">
              {!selected.is_checklist ? (
                <button
                  onClick={handleConvertToChecklist}
                  disabled={aiLoading || !selected.content.trim()}
                  className="flex items-center gap-1.5 px-3 h-7 rounded-lg bg-violet-500/15 text-violet-400 text-xs font-semibold hover:bg-violet-500/25 disabled:opacity-40 transition-colors"
                >
                  {aiLoading ? (
                    <span className="flex gap-0.5">
                      {[0,1,2].map(i => (
                        <span key={i} className="h-1 w-1 rounded-full bg-violet-400 dot-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                      ))}
                    </span>
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  {aiLoading ? 'Converting…' : 'Make checklist'}
                </button>
              ) : (
                <button
                  onClick={handleRevertToText}
                  className="flex items-center gap-1.5 px-3 h-7 rounded-lg bg-elevated text-muted text-xs font-medium hover:text-ink transition-colors"
                >
                  <RotateCcw className="h-3 w-3" /> Back to text
                </button>
              )}

              <div className="flex-1" />

              <button
                onClick={() => handleDelete(selected.id)}
                className="h-7 w-7 rounded-lg flex items-center justify-center text-faint hover:text-danger hover:bg-danger/10 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              <input
                ref={titleRef}
                value={selected.title}
                onChange={e => handleTitleChange(e.target.value)}
                placeholder="Note title…"
                className="w-full text-lg font-semibold text-ink bg-transparent border-none outline-none placeholder:text-faint"
              />

              {selected.is_checklist && selected.checklist ? (
                <div className="space-y-2 pt-1">
                  {selected.checklist.map((item, idx) => (
                    <label key={idx} className="flex items-start gap-3 cursor-pointer group">
                      <button
                        onClick={() => handleChecklistToggle(idx)}
                        className={cn(
                          'mt-0.5 h-5 w-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-colors',
                          item.checked
                            ? 'bg-success border-success'
                            : 'border-line group-hover:border-accent'
                        )}
                      >
                        {item.checked && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
                      </button>
                      <span className={cn(
                        'text-sm leading-snug',
                        item.checked ? 'line-through text-faint' : 'text-ink'
                      )}>
                        {item.text}
                      </span>
                    </label>
                  ))}
                  <p className="text-xs text-faint pt-2">
                    {selected.checklist.filter(i => i.checked).length} / {selected.checklist.length} done
                  </p>
                </div>
              ) : (
                <textarea
                  ref={contentRef}
                  value={selected.content}
                  onChange={e => handleContentChange(e.target.value)}
                  placeholder="Start writing…"
                  className="w-full min-h-64 text-sm text-ink bg-transparent border-none outline-none resize-none placeholder:text-faint leading-relaxed"
                />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
