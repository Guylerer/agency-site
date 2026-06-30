'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  Plus, Pin, PinOff, Pencil, Trash2, MoreHorizontal,
  FolderPlus, Check, ArrowUpDown, Folder, X,
} from 'lucide-react'

export interface ConvoMeta {
  id: string
  title: string
  preview: string
  updatedAt: string
  pinned?: boolean
  pinnedAt?: string
  group?: string | null
}

const CONVOS_INDEX = 'checki-convos-v2'
const convoKey = (id: string) => `checki-convo-v2-${id}`

function loadIndex(): ConvoMeta[] {
  try { return JSON.parse(localStorage.getItem(CONVOS_INDEX) ?? '[]') } catch { return [] }
}
function saveIndex(convos: ConvoMeta[]) {
  try {
    localStorage.setItem(CONVOS_INDEX, JSON.stringify(convos))
    window.dispatchEvent(new CustomEvent('checki-convos-updated'))
  } catch { /* quota */ }
}

// ── Sub-components defined at module level so HMR works correctly ──

interface ItemProps {
  c: ConvoMeta
  active: boolean
  renaming: boolean
  renameVal: string
  renameRef: React.RefObject<HTMLInputElement | null>
  onRenameChange: (v: string) => void
  onRenameCommit: () => void
  onRenameCancel: () => void
  onNavigate: () => void
  onContextMenu: (e: React.MouseEvent) => void
  onMenuOpen: (e: React.MouseEvent) => void
}

function Item({ c, active, renaming, renameVal, renameRef, onRenameChange, onRenameCommit, onRenameCancel, onNavigate, onContextMenu, onMenuOpen }: ItemProps) {
  return (
    <div className="group relative">
      {renaming ? (
        <div className="flex items-center gap-1 px-2 py-1">
          <input
            ref={renameRef}
            value={renameVal}
            onChange={e => onRenameChange(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') onRenameCommit(); if (e.key === 'Escape') onRenameCancel() }}
            onBlur={onRenameCommit}
            className="flex-1 min-w-0 bg-elevated border border-accent/50 rounded px-2 py-0.5 text-xs text-ink outline-none"
          />
          <button onClick={onRenameCancel} className="text-faint hover:text-ink flex-shrink-0">
            <X className="h-3 w-3" />
          </button>
        </div>
      ) : (
        <button
          onClick={onNavigate}
          onContextMenu={onContextMenu}
          className={cn(
            'w-full relative pl-5 pr-6 py-1.5 rounded-lg text-left transition-colors text-[13px]',
            active ? 'bg-accent/10 text-accent' : 'text-muted hover:text-ink hover:bg-elevated/60'
          )}
        >
          <span className="absolute left-2 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-current opacity-40" />
          <span className="block truncate" style={{maxWidth: '130px'}}>{c.title}</span>
          {c.pinned && (
            <span className="absolute right-6 top-1/2 -translate-y-1/2 opacity-50 group-hover:opacity-0 transition-opacity">
              <Pin className="h-2.5 w-2.5 text-faint" />
            </span>
          )}
          <span
            onClick={onMenuOpen}
            className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 h-5 w-5 flex items-center justify-center rounded text-faint hover:text-ink hover:bg-elevated transition-all"
          >
            <MoreHorizontal className="h-3 w-3" />
          </span>
        </button>
      )}
    </div>
  )
}

function SectionLabel({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-between px-2 pt-3 pb-0.5">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-faint">{label}</span>
    </div>
  )
}

// ── Main component ─────────────────────────────────────────────────

export function CheckiSidebarPanel() {
  const router   = useRouter()
  const pathname = usePathname()
  const params   = useSearchParams()
  const activeId = params.get('id')

  const [convos, setConvos]         = useState<ConvoMeta[]>([])
  const [sortBy, setSortBy]         = useState<'recent' | 'alpha'>('recent')
  const [renaming, setRenaming]     = useState<string | null>(null)
  const [renameVal, setRenameVal]   = useState('')
  const [menu, setMenu]             = useState<{ id: string; x: number; y: number } | null>(null)
  const [groupInput, setGroupInput] = useState<{ id: string; val: string } | null>(null)
  const menuRef   = useRef<HTMLDivElement>(null)
  const renameRef = useRef<HTMLInputElement>(null)

  const reload = useCallback(() => setConvos(loadIndex()), [])

  useEffect(() => {
    reload()
    window.addEventListener('checki-convos-updated', reload)
    window.addEventListener('storage', reload)
    return () => {
      window.removeEventListener('checki-convos-updated', reload)
      window.removeEventListener('storage', reload)
    }
  }, [reload])

  useEffect(() => {
    if (!menu) return
    const h = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(null) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [menu])

  useEffect(() => { if (renaming) setTimeout(() => renameRef.current?.focus(), 30) }, [renaming])

  const patch = (id: string, update: Partial<ConvoMeta>) => {
    setConvos(prev => {
      const next = prev.map(c => c.id === id ? { ...c, ...update } : c)
      saveIndex(next)
      return next
    })
  }

  const del = (id: string) => {
    setConvos(prev => {
      const next = prev.filter(c => c.id !== id)
      saveIndex(next)
      try { localStorage.removeItem(convoKey(id)) } catch { /* ok */ }
      return next
    })
    setMenu(null)
    if (activeId === id) router.push('/checki')
  }

  const commitRename = (id: string) => {
    if (renameVal.trim()) patch(id, { title: renameVal.trim() })
    setRenaming(null)
  }

  const togglePin = (id: string, pinned: boolean) => {
    patch(id, { pinned: !pinned, pinnedAt: !pinned ? new Date().toISOString() : undefined })
    setMenu(null)
  }

  const assignGroup = (id: string, group: string) => {
    patch(id, { group: group || null })
    setGroupInput(null)
    setMenu(null)
  }

  const openMenu = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    setMenu({ id, x: rect.left, y: rect.bottom + 4 })
  }

  // ── Derived ───────────────────────────────────────────────
  const pinned   = convos.filter(c => c.pinned).sort((a, b) => (b.pinnedAt ?? '').localeCompare(a.pinnedAt ?? ''))
  const unpinned = convos.filter(c => !c.pinned)
  const sorted   = sortBy === 'alpha'
    ? [...unpinned].sort((a, b) => a.title.localeCompare(b.title))
    : [...unpinned].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  const allGroupNames = [...new Set(convos.map(c => c.group).filter(Boolean) as string[])]
  const groups    = [...new Set(sorted.map(c => c.group).filter(Boolean) as string[])]
  const ungrouped = sorted.filter(c => !c.group)
  const activeMenu = menu ? convos.find(c => c.id === menu.id) : null

  const renderItem = (c: ConvoMeta) => (
    <Item
      key={c.id}
      c={c}
      active={pathname === '/checki' && activeId === c.id}
      renaming={renaming === c.id}
      renameVal={renameVal}
      renameRef={renameRef}
      onRenameChange={setRenameVal}
      onRenameCommit={() => commitRename(c.id)}
      onRenameCancel={() => setRenaming(null)}
      onNavigate={() => router.push(`/checki?id=${c.id}`)}
      onContextMenu={e => openMenu(c.id, e)}
      onMenuOpen={e => openMenu(c.id, e)}
    />
  )

  return (
    <>
      <div className="flex flex-col flex-1 min-h-0">
        {/* Header */}
        <div className="px-3 pt-4 pb-2 flex-shrink-0 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-widest text-faint">Checki</span>
            <button
              onClick={() => setSortBy(s => s === 'recent' ? 'alpha' : 'recent')}
              title={sortBy === 'recent' ? 'Sort A–Z' : 'Sort by recent'}
              className={cn('h-6 w-6 flex items-center justify-center rounded-lg transition-colors',
                sortBy === 'alpha' ? 'text-accent bg-accent/10' : 'text-faint hover:text-ink hover:bg-elevated/60')}
            >
              <ArrowUpDown className="h-3 w-3" />
            </button>
          </div>
          <button
            onClick={() => router.push('/checki')}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-muted hover:text-ink hover:bg-elevated/60 transition-colors"
          >
            <Plus className="h-4 w-4 flex-shrink-0" />
            New chat
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto scrollbar-none px-2 pb-3 space-y-0.5">
          {convos.length === 0 && (
            <p className="text-xs text-faint text-center py-8 px-3">No conversations yet.<br />Start chatting with Checki!</p>
          )}

          {pinned.length > 0 && (
            <>
              <SectionLabel label="Pinned" />
              {pinned.map(renderItem)}
            </>
          )}

          {groups.map(g => (
            <div key={g}>
              <div className="flex items-center gap-1.5 px-2 pt-3 pb-0.5">
                <Folder className="h-3 w-3 text-faint" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-faint truncate">{g}</span>
              </div>
              {sorted.filter(c => c.group === g).map(renderItem)}
            </div>
          ))}

          {ungrouped.length > 0 && (
            <>
              {(pinned.length > 0 || groups.length > 0) && <SectionLabel label="Recents" />}
              {ungrouped.map(renderItem)}
            </>
          )}
        </div>
      </div>

      {/* Context menu */}
      {menu && activeMenu && (
        <div ref={menuRef}
          className="fixed z-[200] rounded-xl border border-line bg-elevated shadow-2xl py-1.5 min-w-[190px]"
          style={{ top: menu.y, left: menu.x }}>

          <button onClick={() => { setRenameVal(activeMenu.title); setRenaming(activeMenu.id); setMenu(null) }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-ink hover:bg-surface/60 transition-colors">
            <Pencil className="h-3.5 w-3.5 text-faint" /> Rename
          </button>

          <button onClick={() => togglePin(activeMenu.id, !!activeMenu.pinned)}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-ink hover:bg-surface/60 transition-colors">
            {activeMenu.pinned
              ? <><PinOff className="h-3.5 w-3.5 text-faint" /> Unpin</>
              : <><Pin className="h-3.5 w-3.5 text-faint" /> Pin</>}
          </button>

          <div className="border-t border-line/50 mt-1 pt-1">
            <p className="text-[10px] uppercase tracking-wider text-faint px-3 py-1">Move to group</p>
            {allGroupNames.map(g => (
              <button key={g} onClick={() => assignGroup(activeMenu.id, activeMenu.group === g ? '' : g)}
                className="w-full flex items-center gap-2.5 px-3 py-1.5 text-sm text-muted hover:text-ink hover:bg-surface/60 transition-colors">
                <Folder className="h-3.5 w-3.5 text-faint flex-shrink-0" />
                <span className="truncate flex-1">{g}</span>
                {activeMenu.group === g && <Check className="h-3 w-3 text-accent flex-shrink-0" />}
              </button>
            ))}
            {groupInput?.id === activeMenu.id ? (
              <div className="flex items-center gap-1 px-3 py-1">
                <input autoFocus value={groupInput.val} placeholder="Group name…"
                  onChange={e => setGroupInput(gi => gi ? { ...gi, val: e.target.value } : gi)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && groupInput.val.trim()) assignGroup(activeMenu.id, groupInput.val.trim())
                    if (e.key === 'Escape') setGroupInput(null)
                  }}
                  className="flex-1 min-w-0 bg-surface border border-accent/50 rounded px-2 py-0.5 text-xs text-ink outline-none" />
                <button onClick={() => { if (groupInput.val.trim()) assignGroup(activeMenu.id, groupInput.val.trim()) }}>
                  <Check className="h-3.5 w-3.5 text-accent" />
                </button>
              </div>
            ) : (
              <button onClick={() => setGroupInput({ id: activeMenu.id, val: '' })}
                className="w-full flex items-center gap-2.5 px-3 py-1.5 text-sm text-muted hover:text-ink hover:bg-surface/60 transition-colors">
                <FolderPlus className="h-3.5 w-3.5 text-faint" /> New group…
              </button>
            )}
          </div>

          <div className="border-t border-line/50 mt-1 pt-1">
            <button onClick={() => del(activeMenu.id)}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-danger hover:bg-danger/10 transition-colors">
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          </div>
        </div>
      )}
    </>
  )
}
