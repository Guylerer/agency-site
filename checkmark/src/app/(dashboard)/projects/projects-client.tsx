'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { TopBar } from '@/components/layout/top-bar'
import { OriginButton } from '@/components/ui/origin-button'
import { CreateProjectModal } from '@/components/modals/create-project-modal'
import { ProjectMembersModal } from '@/components/modals/project-members-modal'
import { deleteProject } from '@/app/actions/projects'
import { Plus, Folder, Users, ChevronRight, MoreHorizontal, Pencil, Trash2, ListTodo } from 'lucide-react'
import { cn, getInitials } from '@/lib/utils'
import type { Project } from '@/app/actions/projects'

const COLOR_STYLES: Record<string, { bg: string; text: string; bar: string }> = {
  indigo:  { bg: 'bg-indigo-500/10',  text: 'text-indigo-400',  bar: 'bg-indigo-500' },
  violet:  { bg: 'bg-violet-500/10',  text: 'text-violet-400',  bar: 'bg-violet-500' },
  sky:     { bg: 'bg-sky-500/10',     text: 'text-sky-400',     bar: 'bg-sky-500' },
  emerald: { bg: 'bg-emerald-500/10', text: 'text-emerald-400', bar: 'bg-emerald-500' },
  amber:   { bg: 'bg-amber-500/10',   text: 'text-amber-400',   bar: 'bg-amber-500' },
  rose:    { bg: 'bg-rose-500/10',    text: 'text-rose-400',    bar: 'bg-rose-500' },
}

interface TeamMember { id: string; full_name: string; role: string }
interface ProjectWithMeta extends Project {
  members: TeamMember[]
  taskCount: number
  inProgressCount: number
}

interface Props {
  projects: ProjectWithMeta[]
  teamMembers: TeamMember[]
  canCreate: boolean
  currentUserId: string
  currentUserLevel: number
  openCreate?: boolean
}

export function ProjectsClient({ projects, teamMembers, canCreate, currentUserId, currentUserLevel, openCreate }: Props) {
  const router = useRouter()
  const [showCreate, setShowCreate] = useState(openCreate ?? false)

  useEffect(() => { if (openCreate) setShowCreate(true) }, [openCreate])
  const [editProject, setEditProject] = useState<ProjectWithMeta | null>(null)
  const [membersProject, setMembersProject] = useState<ProjectWithMeta | null>(null)
  const [menuOpen, setMenuOpen] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this project? Tasks will not be deleted.')) return
    setDeleting(id)
    try { await deleteProject(id); router.refresh() }
    catch { /* ignore */ }
    finally { setDeleting(null) }
  }

  return (
    <div>
      <TopBar
        title="Projects"
        subtitle={`${projects.length} project${projects.length !== 1 ? 's' : ''}`}
        action={canCreate ? (
          <OriginButton
            onClick={() => setShowCreate(true)}
            className="hidden lg:flex px-4 h-9 rounded-xl text-sm font-medium"
          >
            <Plus className="h-4 w-4" /> New Project
          </OriginButton>
        ) : undefined}
      />

      <div className="px-4 py-5 lg:px-6 max-w-6xl mx-auto">
        {projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface border border-line mb-4">
              <Folder className="h-7 w-7 text-faint" />
            </div>
            <p className="text-base font-semibold text-ink mb-1">No projects yet</p>
            <p className="text-sm text-faint mb-5">Create a project to organise tasks by team or initiative</p>
            {canCreate && (
              <OriginButton
                onClick={() => setShowCreate(true)}
                className="px-5 h-10 rounded-xl text-sm font-medium"
              >
                <Plus className="h-4 w-4" /> New Project
              </OriginButton>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map(project => {
              const styles = COLOR_STYLES[project.color] ?? COLOR_STYLES.indigo
              const progress = project.taskCount > 0
                ? Math.round(((project.taskCount - project.inProgressCount) / project.taskCount) * 100)
                : 0
              const canManage = currentUserLevel >= 3 || project.created_by === currentUserId

              return (
                <div
                  key={project.id}
                  className="group relative flex flex-col rounded-2xl bg-surface border border-line overflow-hidden hover:border-line hover:scale-[1.02] transition-all duration-200 ease-out"
                >
                  {/* Color bar */}
                  <div className={cn('h-1 w-full', styles.bar)} />

                  <div className="flex flex-col flex-1 p-5">
                    {/* Header row */}
                    <div className="flex items-start justify-between mb-3">
                      <div className={cn('flex h-10 w-10 items-center justify-center rounded-xl', styles.bg)}>
                        <Folder className={cn('h-5 w-5', styles.text)} />
                      </div>
                      <div className="relative">
                        {canManage && (
                          <button
                            onClick={() => setMenuOpen(menuOpen === project.id ? null : project.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-faint hover:text-ink hover:bg-elevated transition-colors"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        )}
                        {menuOpen === project.id && (
                          <>
                            <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(null)} />
                            <div className="absolute right-0 top-9 z-20 w-36 rounded-xl bg-elevated border border-line shadow-lg overflow-hidden animate-slide-up">
                              <button
                                onClick={() => { setEditProject(project); setMenuOpen(null) }}
                                className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-ink hover:bg-surface transition-colors"
                              >
                                <Pencil className="h-3.5 w-3.5 text-faint" /> Edit
                              </button>
                              <button
                                onClick={() => { handleDelete(project.id); setMenuOpen(null) }}
                                disabled={deleting === project.id}
                                className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-danger hover:bg-danger/10 disabled:opacity-50 transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Delete
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Name + description */}
                    <h3 className="text-base font-semibold text-ink mb-0.5 truncate">{project.name}</h3>
                    {project.description && (
                      <p className="text-xs text-faint line-clamp-2 leading-relaxed mb-3">{project.description}</p>
                    )}

                    {/* Stats */}
                    <div className="flex items-center gap-3 mt-auto mb-4">
                      <div className="flex items-center gap-1.5 text-xs text-faint">
                        <ListTodo className="h-3.5 w-3.5" />
                        {project.taskCount} task{project.taskCount !== 1 ? 's' : ''}
                      </div>
                      <button
                        onClick={() => setMembersProject(project)}
                        className="flex items-center gap-1.5 text-xs text-faint hover:text-ink transition-colors"
                      >
                        <Users className="h-3.5 w-3.5" />
                        {project.members.length} member{project.members.length !== 1 ? 's' : ''}
                      </button>
                    </div>

                    {/* Member avatars */}
                    {project.members.length > 0 && (
                      <div className="flex -space-x-2 mb-4">
                        {project.members.slice(0, 5).map(m => (
                          <span
                            key={m.id}
                            title={m.full_name}
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-elevated border-2 border-surface text-[9px] font-bold text-muted"
                          >
                            {getInitials(m.full_name)}
                          </span>
                        ))}
                        {project.members.length > 5 && (
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-elevated border-2 border-surface text-[9px] font-bold text-faint">
                            +{project.members.length - 5}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Progress bar */}
                    {project.taskCount > 0 && (
                      <div className="mb-4">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs text-faint">Progress</span>
                          <span className="text-xs font-medium text-ink tabular-nums">{progress}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-elevated overflow-hidden">
                          <div className={cn('h-full rounded-full transition-all', styles.bar)} style={{ width: `${progress}%` }} />
                        </div>
                      </div>
                    )}

                    {/* Open button */}
                    <button
                      onClick={() => router.push(`/projects/${project.id}`)}
                      className={cn(
                        'w-full flex items-center justify-center gap-2 h-9 rounded-xl text-sm font-semibold transition-colors',
                        styles.bg, styles.text, 'hover:opacity-80'
                      )}
                    >
                      Open project <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Mobile FAB */}
      {canCreate && (
        <button
          onClick={() => setShowCreate(true)}
          className="lg:hidden fixed bottom-24 right-4 z-20 flex items-center justify-center h-14 w-14 rounded-full bg-accent text-white shadow-xl shadow-accent/30 hover:bg-accent-hover active:scale-95 transition-all"
        >
          <Plus className="h-6 w-6" />
        </button>
      )}

      {showCreate && (
        <CreateProjectModal
          teamMembers={teamMembers}
          onClose={() => setShowCreate(false)}
          onSuccess={() => { setShowCreate(false); router.refresh() }}
        />
      )}

      {editProject && (
        <CreateProjectModal
          teamMembers={teamMembers}
          project={editProject}
          currentMembers={editProject.members}
          onClose={() => setEditProject(null)}
          onSuccess={() => { setEditProject(null); router.refresh() }}
        />
      )}

      {membersProject && (
        <ProjectMembersModal
          projectId={membersProject.id}
          projectName={membersProject.name}
          members={membersProject.members}
          allTeam={teamMembers}
          canManage={currentUserLevel >= 3 || membersProject.created_by === currentUserId}
          onClose={() => setMembersProject(null)}
          onSuccess={() => { setMembersProject(null); router.refresh() }}
        />
      )}
    </div>
  )
}
