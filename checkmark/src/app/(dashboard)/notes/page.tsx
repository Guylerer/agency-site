import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import { NotesClient } from './notes-client'
import type { Note } from '@/app/actions/notes'

export default async function NotesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  let notes: Note[] = []
  let notesReady = true

  try {
    const { data, error } = await supabase
      .from('notes')
      .select('id, title, content, checklist, is_checklist, is_locked, lock_pin, created_at, updated_at')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })

    if (error?.code === '42P01') {
      notesReady = false
    } else if (!error) {
      notes = (data ?? []) as Note[]
    }
  } catch {
    notesReady = false
  }

  return <NotesClient initialNotes={notes} notesReady={notesReady} />
}
