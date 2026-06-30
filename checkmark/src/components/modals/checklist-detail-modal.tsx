'use client'

import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { createClient } from '@/lib/supabase-browser'
import { Button } from '@/components/ui/button'
import { X, ListChecks, Plus, Trash2, GripVertical, AlertTriangle, Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ChecklistItem {
  id: string
  title: string
  description?: string
  order_index: number
}

interface Checklist {
  id: string
  name: string
  description: string | null
  type: string
  department: string
  items: ChecklistItem[]
}

interface TeamMember {
  id: string
  full_name: string
  role: string
  department: string
}

interface ChecklistDetailModalProps {
  checklist: Checklist
  teamMembers?: TeamMember[]
  onClose: () => void
  onUpdate: () => void
  onEdit?: () => void
}

const typeColors: Record<string, string> = {
  daily:     'bg-sky-500/10 text-sky-300',
  weekly:    'bg-accent/10 text-accent',
  monthly:   'bg-purple-50 text-purple-700',
  quarterly: 'bg-rose-50 text-rose-700',
}

export function ChecklistDetailModal({ checklist, teamMembers = [], onClose, onUpdate, onEdit }: ChecklistDetailModalProps) {
  const [mounted, setMounted] = useState(false)
  const [items, setItems] = useState<ChecklistItem[]>([])
  const [loadingItems, setLoadingItems] = useState(true)
  const [newItem, setNewItem] = useState('')
  const [addingItem, setAddingItem] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deletingChecklist, setDeletingChecklist] = useState(false)
  const [hasChanges, setHasChanges] = useState(false)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const startEdit = (item: ChecklistItem) => {
    setEditingId(item.id)
    setEditTitle(item.title)
    setEditDesc(item.description ?? '')
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditTitle('')
    setEditDesc('')
  }

  const saveEdit = async (id: string) => {
    if (!editTitle.trim()) return
    setSavingEdit(true)
    const supabase = createClient()
    const { error: err } = await supabase
      .from('checklist_items')
      .update({ title: editTitle.trim(), description: editDesc.trim() || null })
      .eq('id', id)
    if (!err) {
      setItems(prev => prev.map(i => i.id === id
        ? { ...i, title: editTitle.trim(), description: editDesc.trim() || undefined }
        : i
      ))
      setHasChanges(true)
      cancelEdit()
    }
    setSavingEdit(false)
  }

  const handleClose = () => {
    if (hasChanges) onUpdate()
    else onClose()
  }

  useEffect(() => { setMounted(true) }, [])

  // Always fetch fresh items from Supabase on open
  useEffect(() => {
    const fetchItems = async () => {
      setLoadingItems(true)
      const supabase = createClient()
      const { data } = await supabase
        .from('checklist_items')
        .select('id, title, description, order_index')
        .eq('checklist_id', checklist.id)
        .order('order_index', { ascending: true })
      setItems(data ?? [])
      setLoadingItems(false)
    }
    fetchItems()
  }, [checklist.id])

  const handleAddItem = async () => {
    const title = newItem.trim()
    if (!title) return
    setAddingItem(true)
    setError('')
    const supabase = createClient()
    const { data, error: err } = await supabase
      .from('checklist_items')
      .insert({ checklist_id: checklist.id, title, order_index: items.length })
      .select('id, title, order_index')
      .single()
    if (err) { setError(err.message); setAddingItem(false); return }
    setItems(prev => [...prev, data])
    setNewItem('')
    setAddingItem(false)
    setHasChanges(true)
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  const handleDeleteItem = async (id: string) => {
    setDeletingId(id)
    const supabase = createClient()
    const { error: err } = await supabase.from('checklist_items').delete().eq('id', id)
    if (err) { setError(err.message); setDeletingId(null); return }
    setItems(prev => prev.filter(i => i.id !== id))
    setDeletingId(null)
    setHasChanges(true)
  }

  const handleDeleteChecklist = async () => {
    setDeletingChecklist(true)
    const supabase = createClient()
    await supabase.from('checklists').delete().eq('id', checklist.id)
    onUpdate()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleAddItem()
    if (e.key === 'Escape') { setNewItem(''); inputRef.current?.blur() }
  }

  if (!mounted) return null

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={handleClose} />

      <div
        className="relative w-full sm:max-w-lg bg-surface rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        style={{ maxHeight: 'calc(100vh - 48px)' }}
      >
        {/* Header */}
        <div className="flex-shrink-0 px-6 py-4 border-b border-line-soft">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 flex-shrink-0 mt-0.5">
                <ListChecks className="h-5 w-5 text-accent" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-ink leading-snug">{checklist.name}</h2>
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  <span className={cn('text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize', typeColors[checklist.type])}>
                    {checklist.type}
                  </span>
                  <span className="text-xs text-faint">{checklist.department}</span>
                  {checklist.description && (
                    <span className="text-xs text-faint block mt-0.5 leading-relaxed">{checklist.description}</span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              {onEdit && (
                <button
                  onClick={onEdit}
                  className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-accent/10 text-faint hover:text-accent transition-colors"
                  title="Edit checklist"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              )}
              <button onClick={handleClose} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-elevated transition-colors">
                <X className="h-4 w-4 text-muted" />
              </button>
            </div>
          </div>

          {/* Item count */}
          <div className="mt-3 flex items-center justify-between">
            <p className="text-xs text-muted">
              <span className="font-semibold text-ink">{items.length}</span> item{items.length !== 1 ? 's' : ''} in this checklist
            </p>
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="flex items-center gap-1 text-xs text-danger hover:text-danger transition-colors"
            >
              <Trash2 className="h-3 w-3" /> Delete checklist
            </button>
          </div>
        </div>

        {/* Items list */}
        <div className="overflow-y-auto flex-1">
          {loadingItems ? (
            <div className="flex items-center justify-center py-10">
              <span className="h-5 w-5 border-2 border-line border-t-accent rounded-full animate-spin" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center px-6">
              <p className="text-sm text-muted">No items yet</p>
              <p className="text-xs text-faint mt-1">Add items below to build your checklist</p>
            </div>
          ) : (
            <div className="divide-y divide-line-soft">
              {items.map((item, index) => (
                <div key={item.id}>
                  {editingId === item.id ? (
                    /* ── Edit mode ── */
                    <div className="px-6 py-3 bg-elevated border-l-2 border-accent">
                      <input
                        autoFocus
                        value={editTitle}
                        onChange={e => setEditTitle(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') saveEdit(item.id); if (e.key === 'Escape') cancelEdit() }}
                        className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all bg-surface"
                        placeholder="Item title"
                      />
                      <textarea
                        value={editDesc}
                        onChange={e => setEditDesc(e.target.value)}
                        rows={2}
                        className="w-full mt-2 rounded-lg border border-line px-3 py-2 text-sm text-muted outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all resize-none bg-surface"
                        placeholder="Description (optional)"
                      />
                      <div className="flex gap-2 mt-2">
                        <button
                          onClick={() => saveEdit(item.id)}
                          disabled={savingEdit}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent text-white text-xs font-semibold hover:bg-accent-hover disabled:opacity-60 transition-colors"
                        >
                          {savingEdit ? <span className="h-3 w-3 border border-white/40 border-t-white rounded-full animate-spin" /> : null}
                          Save
                        </button>
                        <button
                          onClick={cancelEdit}
                          className="px-3 py-1.5 rounded-lg bg-surface border border-line text-muted text-xs font-medium hover:bg-elevated transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* ── Normal row ── */
                    <div className="flex items-center gap-3 px-6 py-3.5 hover:bg-elevated transition-colors group">
                      <button
                        onClick={() => startEdit(item)}
                        className="text-faint hover:text-accent/70 transition-colors flex-shrink-0 cursor-pointer"
                        title="Edit item"
                      >
                        <GripVertical className="h-4 w-4" />
                      </button>
                      <span className="text-xs text-faint w-5 text-right flex-shrink-0">{index + 1}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-ink">{item.title}</p>
                        {item.description && (
                          <p className="text-xs text-faint mt-0.5 truncate">{item.description}</p>
                        )}
                      </div>
                      <button
                        onClick={() => handleDeleteItem(item.id)}
                        disabled={deletingId === item.id}
                        className="opacity-0 group-hover:opacity-100 flex h-7 w-7 items-center justify-center rounded-lg hover:bg-danger/10 hover:text-danger text-faint transition-all flex-shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add item input */}
        <div className="flex-shrink-0 px-6 py-4 border-t border-line-soft">
          {error && (
            <div className="rounded-xl bg-danger/10 border border-danger/25 px-4 py-2.5 mb-3">
              <p className="text-sm text-danger">{error}</p>
            </div>
          )}
          <div className="flex gap-2">
            <input
              ref={inputRef}
              type="text"
              value={newItem}
              onChange={e => setNewItem(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Add a checklist item... (Enter to add)"
              className="flex-1 rounded-xl border border-line px-4 py-2.5 text-sm text-ink placeholder:text-faint outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-all"
            />
            <Button
              loading={addingItem}
              onClick={handleAddItem}
              className="px-4 py-2.5 flex-shrink-0"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-xs text-faint mt-2">Press Enter to quickly add multiple items</p>
        </div>
      </div>

      {/* Delete confirmation overlay */}
      {showDeleteConfirm && (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-4">
          <div className="bg-surface rounded-2xl shadow-2xl p-6 w-full max-w-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-danger/15">
                <AlertTriangle className="h-5 w-5 text-danger" />
              </div>
              <div>
                <p className="text-sm font-bold text-ink">Delete checklist?</p>
                <p className="text-xs text-muted mt-0.5">This will remove all {items.length} items too.</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium text-muted bg-elevated hover:bg-elevated transition-colors"
              >
                Cancel
              </button>
              <Button
                loading={deletingChecklist}
                onClick={handleDeleteChecklist}
                className="flex-1 bg-[#E5484D] hover:bg-[#DC3D43]"
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  )
}
