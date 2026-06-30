'use client'

import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { addProjectMember, removeProjectMember } from '@/app/actions/projects'
import { X, Users, UserPlus, Trash2 } from 'lucide-react'
import { cn, getInitials } from '@/lib/utils'

interface Member { id: string; full_name: string; role: string }

interface Props {
  projectId: string
  projectName: string
  members: Member[]        // current project members
  allTeam: Member[]        // all company team members
  canManage: boolean
  onClose: () => void
  onSuccess: () => void
}

export function ProjectMembersModal({ projectId, projectName, members, allTeam, canManage, onClose, onSuccess }: Props) {
  const [mounted, setMounted] = useState(false)
  const [tab, setTab] = useState<'members' | 'add'>('members')
  const [loading, setLoading] = useState<string | null>(null)
  const [error, setError] = useState('')

  useEffect(() => { setMounted(true) }, [])

  const memberIds = new Set(members.map(m => m.id))
  const nonMembers = allTeam.filter(m => !memberIds.has(m.id))

  const handleAdd = async (userId: string) => {
    setLoading(userId); setError('')
    try { await addProjectMember(projectId, userId); onSuccess() }
    catch (e: unknown) { setError(e instanceof Error ? e.message : 'Failed') }
    finally { setLoading(null) }
  }

  const handleRemove = async (userId: string) => {
    setLoading(userId); setError('')
    try { await removeProjectMember(projectId, userId); onSuccess() }
    catch (e: unknown) { setError(e instanceof Error ? e.message : 'Failed') }
    finally { setLoading(null) }
  }

  if (!mounted) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className="relative w-full max-w-sm bg-surface border border-line rounded-2xl shadow-2xl animate-slide-up overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 h-14 border-b border-line-soft">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-accent" />
            <div>
              <h2 className="text-sm font-semibold text-ink leading-tight">Team</h2>
              <p className="text-xs text-faint leading-tight">{projectName}</p>
            </div>
          </div>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-lg text-faint hover:text-ink hover:bg-elevated transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>

        {canManage && (
          <div className="flex border-b border-line-soft">
            {(['members', 'add'] as const).map(t => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={cn(
                  'flex-1 py-2.5 text-xs font-semibold transition-colors',
                  tab === t ? 'text-ink border-b-2 border-accent' : 'text-faint hover:text-muted'
                )}
              >
                {t === 'members' ? `Members (${members.length})` : 'Add members'}
              </button>
            ))}
          </div>
        )}

        <div className="max-h-80 overflow-y-auto scrollbar-none">
          {tab === 'members' ? (
            members.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Users className="h-8 w-8 text-faint mb-2" />
                <p className="text-sm text-muted">No members yet</p>
              </div>
            ) : (
              <div className="p-3 space-y-1">
                {members.map(m => (
                  <div key={m.id} className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-elevated transition-colors">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-elevated text-muted text-[10px] font-bold flex-shrink-0">
                      {getInitials(m.full_name)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-ink truncate">{m.full_name}</p>
                      <p className="text-xs text-faint capitalize">{m.role.replace('_', ' ')}</p>
                    </div>
                    {canManage && (
                      <button
                        onClick={() => handleRemove(m.id)}
                        disabled={loading === m.id}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-faint hover:text-danger hover:bg-danger/10 disabled:opacity-40 transition-colors flex-shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )
          ) : (
            nonMembers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <UserPlus className="h-8 w-8 text-faint mb-2" />
                <p className="text-sm text-muted">Everyone is already a member</p>
              </div>
            ) : (
              <div className="p-3 space-y-1">
                {nonMembers.map(m => (
                  <div key={m.id} className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-elevated transition-colors">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-elevated text-muted text-[10px] font-bold flex-shrink-0">
                      {getInitials(m.full_name)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-ink truncate">{m.full_name}</p>
                      <p className="text-xs text-faint capitalize">{m.role.replace('_', ' ')}</p>
                    </div>
                    <button
                      onClick={() => handleAdd(m.id)}
                      disabled={loading === m.id}
                      className="flex items-center gap-1 px-2.5 h-7 rounded-lg bg-accent/15 text-accent text-xs font-medium hover:bg-accent/25 disabled:opacity-40 transition-colors flex-shrink-0"
                    >
                      <UserPlus className="h-3 w-3" /> Add
                    </button>
                  </div>
                ))}
              </div>
            )
          )}
        </div>

        {error && <p className="text-xs text-danger px-5 pb-3">{error}</p>}
      </div>
    </div>,
    document.body
  )
}
