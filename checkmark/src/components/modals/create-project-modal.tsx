'use client'

import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { createProject, updateProject, addProjectMember, removeProjectMember, type Project } from '@/app/actions/projects'
import { X, Folder, UserPlus, Trash2 } from 'lucide-react'
import { OriginButton } from '@/components/ui/origin-button'
import { cn, getInitials } from '@/lib/utils'

const COLORS = [
  { id: 'indigo',  label: 'Indigo',  dot: 'bg-indigo-500',  ring: 'ring-indigo-500' },
  { id: 'violet',  label: 'Violet',  dot: 'bg-violet-500',  ring: 'ring-violet-500' },
  { id: 'sky',     label: 'Sky',     dot: 'bg-sky-500',     ring: 'ring-sky-500' },
  { id: 'emerald', label: 'Green',   dot: 'bg-emerald-500', ring: 'ring-emerald-500' },
  { id: 'amber',   label: 'Amber',   dot: 'bg-amber-500',   ring: 'ring-amber-500' },
  { id: 'rose',    label: 'Rose',    dot: 'bg-rose-500',    ring: 'ring-rose-500' },
]

interface TeamMember { id: string; full_name: string; role: string }

interface Props {
  teamMembers: TeamMember[]
  project?: Project
  currentMembers?: TeamMember[]
  onClose: () => void
  onSuccess: () => void
}

export function CreateProjectModal({ teamMembers, project, currentMembers, onClose, onSuccess }: Props) {
  const [mounted, setMounted] = useState(false)
  const [name, setName] = useState(project?.name ?? '')
  const [description, setDescription] = useState(project?.description ?? '')
  const [color, setColor] = useState(project?.color ?? 'indigo')
  const [memberIds, setMemberIds] = useState<Set<string>>(new Set())
  const [members, setMembers] = useState<TeamMember[]>(currentMembers ?? [])
  const [memberLoading, setMemberLoading] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { setMounted(true) }, [])

  const toggleMember = (id: string) =>
    setMemberIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })

  const memberSet = new Set(members.map(m => m.id))
  const nonMembers = teamMembers.filter(m => !memberSet.has(m.id))

  const handleAddMember = async (member: TeamMember) => {
    if (!project) return
    setMemberLoading(member.id)
    try {
      await addProjectMember(project.id, member.id)
      setMembers(prev => [...prev, member])
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to add member')
    } finally {
      setMemberLoading(null)
    }
  }

  const handleRemoveMember = async (memberId: string) => {
    if (!project) return
    setMemberLoading(memberId)
    try {
      await removeProjectMember(project.id, memberId)
      setMembers(prev => prev.filter(m => m.id !== memberId))
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to remove member')
    } finally {
      setMemberLoading(null)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) { setError('Project name is required'); return }
    setLoading(true); setError('')
    try {
      if (project) {
        await updateProject(project.id, { name, description, color })
      } else {
        await createProject({ name, description, color, memberIds: [...memberIds] })
      }
      onSuccess()
      onClose()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  if (!mounted) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className="relative w-full max-w-md bg-surface border border-line rounded-2xl shadow-2xl animate-slide-up overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 h-14 border-b border-line-soft">
          <div className="flex items-center gap-2">
            <Folder className="h-4 w-4 text-accent" />
            <h2 className="text-sm font-semibold text-ink">{project ? 'Edit project' : 'New project'}</h2>
          </div>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-lg text-faint hover:text-ink hover:bg-elevated transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Name */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-faint block mb-1.5">Project name</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Q3 Operations"
              className="w-full rounded-xl bg-input border border-line px-3 h-10 text-sm text-ink placeholder:text-faint outline-none focus:border-accent/50 transition-colors"
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-faint block mb-1.5">Description <span className="text-faint/50 normal-case font-normal">(optional)</span></label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="What is this project about?"
              rows={2}
              className="w-full rounded-xl bg-input border border-line px-3 py-2.5 text-sm text-ink placeholder:text-faint outline-none focus:border-accent/50 transition-colors resize-none"
            />
          </div>

          {/* Color */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-faint block mb-2">Color</label>
            <div className="flex gap-2">
              {COLORS.map(c => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColor(c.id)}
                  className={cn(
                    'h-7 w-7 rounded-full transition-all ring-2 ring-offset-2 ring-offset-surface',
                    c.dot,
                    color === c.id ? c.ring : 'ring-transparent'
                  )}
                />
              ))}
            </div>
          </div>

          {/* Team members — selector on create, manager on edit */}
          {!project ? (
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-faint block mb-2">Team members</label>
              <div className="max-h-40 overflow-y-auto scrollbar-none space-y-1 rounded-xl bg-input border border-line p-2">
                {teamMembers.map(m => {
                  const on = memberIds.has(m.id)
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleMember(m.id)}
                      className={cn(
                        'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-all hover:scale-[1.02]',
                        on ? 'bg-accent/15' : 'hover:bg-elevated'
                      )}
                    >
                      <span className={cn(
                        'flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold flex-shrink-0',
                        on ? 'bg-accent text-white' : 'bg-elevated text-muted'
                      )}>
                        {getInitials(m.full_name)}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-ink truncate">{m.full_name}</p>
                        <p className="text-xs text-faint capitalize">{m.role.replace('_', ' ')}</p>
                      </div>
                      {on && <span className="h-4 w-4 rounded-full bg-accent flex items-center justify-center flex-shrink-0">
                        <svg className="h-2.5 w-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                      </span>}
                    </button>
                  )
                })}
              </div>
              {memberIds.size > 0 && (
                <p className="text-xs text-faint mt-1">{memberIds.size} member{memberIds.size !== 1 ? 's' : ''} selected</p>
              )}
            </div>
          ) : (
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-faint block mb-2">
                Team members <span className="normal-case font-normal text-faint/60">({members.length})</span>
              </label>
              <div className="max-h-48 overflow-y-auto scrollbar-none space-y-1 rounded-xl bg-input border border-line p-2">
                {/* Current members */}
                {members.map(m => (
                  <div key={m.id} className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-accent/10">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/20 text-accent text-[10px] font-bold flex-shrink-0">
                      {getInitials(m.full_name)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-ink truncate">{m.full_name}</p>
                      <p className="text-xs text-faint capitalize">{m.role.replace('_', ' ')}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(m.id)}
                      disabled={memberLoading === m.id}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-faint hover:text-danger hover:bg-danger/10 disabled:opacity-40 transition-colors flex-shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {/* Divider + non-members */}
                {nonMembers.length > 0 && (
                  <>
                    {members.length > 0 && (
                      <div className="flex items-center gap-2 py-1 px-1">
                        <div className="flex-1 h-px bg-line" />
                        <span className="text-[10px] text-faint uppercase tracking-wider">Add</span>
                        <div className="flex-1 h-px bg-line" />
                      </div>
                    )}
                    {nonMembers.map(m => (
                      <div key={m.id} className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-elevated transition-colors">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-elevated text-muted text-[10px] font-bold flex-shrink-0">
                          {getInitials(m.full_name)}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-ink truncate">{m.full_name}</p>
                          <p className="text-xs text-faint capitalize">{m.role.replace('_', ' ')}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAddMember(m)}
                          disabled={memberLoading === m.id}
                          className="flex items-center gap-1 px-2.5 h-7 rounded-lg bg-accent/15 text-accent text-xs font-medium hover:bg-accent/25 disabled:opacity-40 transition-colors flex-shrink-0"
                        >
                          <UserPlus className="h-3 w-3" /> Add
                        </button>
                      </div>
                    ))}
                  </>
                )}
                {members.length === 0 && nonMembers.length === 0 && (
                  <p className="text-xs text-faint text-center py-3">No team members found</p>
                )}
              </div>
            </div>
          )}

          {error && <p className="text-sm text-danger">{error}</p>}

          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="flex-1 h-10 rounded-xl border border-line text-sm font-medium text-muted hover:text-ink hover:scale-[1.02] transition-all duration-150">
              Cancel
            </button>
            <OriginButton
              type="submit"
              disabled={loading}
              className="flex-1 h-10 rounded-xl text-sm font-semibold"
            >
              {loading ? 'Saving…' : project ? 'Save changes' : 'Create project'}
            </OriginButton>
          </div>
        </form>
      </div>
    </div>,
    document.body
  )
}
