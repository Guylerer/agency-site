'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { saveAttachmentRecord, deleteAttachment, type Attachment } from '@/app/actions/attachments'
import { UploadCloud, File, FileText, Image, Mic, Video, Trash2, Download, Loader2, X } from 'lucide-react'
import { cn } from '@/lib/utils'

interface AttachmentZoneProps {
  taskId?: string
  eventId?: string
  projectId?: string
  companyId: string
}

function fileIcon(type: string | null | undefined) {
  if (!type) return <File className="h-4 w-4 text-faint" />
  if (type.startsWith('image/'))  return <Image className="h-4 w-4 text-sky-400" />
  if (type.startsWith('audio/'))  return <Mic className="h-4 w-4 text-violet-400" />
  if (type.startsWith('video/'))  return <Video className="h-4 w-4 text-pink-400" />
  if (type === 'application/pdf' || type.includes('document') || type.includes('word'))
    return <FileText className="h-4 w-4 text-amber-400" />
  return <File className="h-4 w-4 text-faint" />
}

function formatSize(bytes: number | null | undefined) {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

interface UploadingFile {
  name: string
  progress: 'uploading' | 'done' | 'error'
  error?: string
}

export function AttachmentZone({ taskId, eventId, projectId, companyId }: AttachmentZoneProps) {
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [uploading, setUploading]     = useState<UploadingFile[]>([])
  const [signedUrls, setSignedUrls]   = useState<Record<string, string>>({})
  const [dragging, setDragging]       = useState(false)
  const [deletingId, setDeletingId]   = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const loadAttachments = useCallback(async () => {
    const supabase = createClient()
    let query = supabase.from('task_attachments').select('*').order('created_at', { ascending: false })
    if (taskId)    query = query.eq('task_id', taskId)
    if (eventId)   query = query.eq('event_id', eventId)
    if (projectId) query = query.eq('project_id', projectId)
    const { data } = await query
    const list = (data ?? []) as Attachment[]
    setAttachments(list)

    // Generate signed URLs for all attachments
    const urls: Record<string, string> = {}
    for (const a of list) {
      const { data: signed } = await supabase.storage
        .from('task-attachments')
        .createSignedUrl(a.file_path, 604800) // 1 week
      if (signed?.signedUrl) urls[a.id] = signed.signedUrl
    }
    setSignedUrls(urls)
  }, [taskId, eventId])

  useEffect(() => { loadAttachments() }, [loadAttachments])

  const uploadFiles = async (files: File[]) => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    for (const file of files) {
      if (file.size > 50 * 1024 * 1024) {
        setUploading(prev => [...prev, { name: file.name, progress: 'error', error: 'File too large (max 50 MB)' }])
        continue
      }

      setUploading(prev => [...prev, { name: file.name, progress: 'uploading' }])

      const ext     = file.name.split('.').pop() ?? ''
      const stem    = file.name.replace(/\.[^/.]+$/, '').replace(/[^a-z0-9]/gi, '_').toLowerCase()
      const folder  = taskId ? `tasks/${taskId}` : projectId ? `projects/${projectId}` : `events/${eventId}`
      const path    = `${folder}/${Date.now()}_${stem}.${ext}`

      const { error: uploadErr } = await supabase.storage
        .from('task-attachments')
        .upload(path, file, { upsert: false })

      if (uploadErr) {
        setUploading(prev => prev.map(u => u.name === file.name ? { ...u, progress: 'error', error: uploadErr.message } : u))
        continue
      }

      const { attachment, error: dbErr } = await saveAttachmentRecord({
        task_id:    taskId,
        event_id:   eventId,
        project_id: projectId,
        file_name:  file.name,
        file_path:  path,
        file_size:  file.size,
        file_type:  file.type,
        company_id: companyId,
      })

      if (dbErr || !attachment) {
        setUploading(prev => prev.map(u => u.name === file.name ? { ...u, progress: 'error', error: dbErr ?? 'Save failed' } : u))
        continue
      }

      // Generate signed URL for new attachment
      const { data: signed } = await supabase.storage.from('task-attachments').createSignedUrl(path, 604800)
      if (signed?.signedUrl) setSignedUrls(prev => ({ ...prev, [attachment.id]: signed.signedUrl }))

      setAttachments(prev => [attachment, ...prev])
      setUploading(prev => prev.map(u => u.name === file.name ? { ...u, progress: 'done' } : u))
      setTimeout(() => setUploading(prev => prev.filter(u => u.name !== file.name)), 1500)
    }
  }

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return
    uploadFiles(Array.from(files))
  }

  const handleDelete = async (a: Attachment) => {
    setDeletingId(a.id)
    await deleteAttachment(a.id, a.file_path)
    setAttachments(prev => prev.filter(x => x.id !== a.id))
    setDeletingId(null)
  }

  return (
    <div className="space-y-3">
      {/* Existing attachments */}
      {attachments.length > 0 && (
        <div className="space-y-1.5">
          {attachments.map(a => {
            const url = signedUrls[a.id]
            const isAudio = a.file_type?.startsWith('audio/')
            const isImage = a.file_type?.startsWith('image/')
            return (
              <div key={a.id} className="group rounded-xl border border-line-soft bg-elevated px-3 py-2.5 space-y-1.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex-shrink-0">{fileIcon(a.file_type)}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{a.file_name}</p>
                    {a.file_size && <p className="text-[11px] text-faint">{formatSize(a.file_size)}</p>}
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {url && (
                      <a
                        href={url}
                        download={a.file_name}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-faint hover:text-ink hover:bg-surface transition-colors"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      onClick={() => handleDelete(a)}
                      disabled={deletingId === a.id}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-faint hover:text-danger hover:bg-danger/10 transition-colors"
                    >
                      {deletingId === a.id
                        ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        : <Trash2 className="h-3.5 w-3.5" />
                      }
                    </button>
                  </div>
                </div>
                {/* Image preview */}
                {isImage && url && (
                  <img src={url} alt={a.file_name} className="w-full max-h-40 object-cover rounded-lg" />
                )}
                {/* Audio player */}
                {isAudio && url && (
                  <audio controls src={url} className="w-full h-8" />
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Uploading progress rows */}
      {uploading.map(u => (
        <div key={u.name} className={cn(
          'flex items-center gap-2.5 rounded-xl border px-3 py-2.5',
          u.progress === 'error' ? 'border-danger/30 bg-danger/5' : 'border-line-soft bg-elevated'
        )}>
          {u.progress === 'uploading' && <Loader2 className="h-4 w-4 text-accent animate-spin flex-shrink-0" />}
          {u.progress === 'done'      && <div className="h-4 w-4 rounded-full bg-emerald-500 flex-shrink-0" />}
          {u.progress === 'error'     && <X className="h-4 w-4 text-danger flex-shrink-0" />}
          <div className="flex-1 min-w-0">
            <p className="text-sm text-ink truncate">{u.name}</p>
            {u.error && <p className="text-[11px] text-danger">{u.error}</p>}
          </div>
          {u.progress === 'error' && (
            <button
              type="button"
              onClick={() => setUploading(prev => prev.filter(x => x.name !== u.name))}
              className="flex h-6 w-6 items-center justify-center rounded-lg text-danger hover:bg-danger/10 transition-colors flex-shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ))}

      {/* Drop zone */}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files) }}
        className={cn(
          'w-full flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed py-6 transition-all',
          dragging ? 'border-accent bg-accent/5' : 'border-line hover:border-accent/50 hover:bg-elevated/50'
        )}
      >
        <UploadCloud className={cn('h-6 w-6 transition-colors', dragging ? 'text-accent' : 'text-faint')} />
        <div className="text-center">
          <p className="text-sm font-medium text-muted">Drop files here or click to browse</p>
          <p className="text-xs text-faint mt-0.5">PDF, images, audio, video, docs — up to 50 MB</p>
        </div>
      </button>

      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        onChange={e => handleFiles(e.target.files)}
      />
    </div>
  )
}
