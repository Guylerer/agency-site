'use server'

import { createClient } from '@/lib/supabase-server'
import Anthropic from '@anthropic-ai/sdk'
import { revalidatePath } from 'next/cache'

export interface ChecklistItem {
  text: string
  checked: boolean
}

export interface Note {
  id: string
  title: string
  content: string
  checklist: ChecklistItem[] | null
  is_checklist: boolean
  is_locked: boolean
  lock_pin: string | null
  created_at: string
  updated_at: string
}

export async function createNote(title: string, content: string): Promise<Note> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: profile } = await supabase
    .from('users')
    .select('company_id')
    .eq('id', user.id)
    .single()

  const { data, error } = await supabase
    .from('notes')
    .insert({
      user_id: user.id,
      company_id: profile?.company_id,
      title: title.trim() || 'Untitled',
      content: content.trim(),
    })
    .select()
    .single()

  if (error) throw new Error(error.message)
  revalidatePath('/preview')
  return data as Note
}

export async function updateNote(
  id: string,
  fields: Partial<Pick<Note, 'title' | 'content' | 'checklist' | 'is_checklist'>>
): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('notes')
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath('/preview')
}

export async function deleteNote(id: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase.from('notes').delete().eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath('/preview')
}

export async function lockNote(id: string, pin: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('notes')
    .update({ is_locked: true, lock_pin: pin, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function unlockNote(id: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('notes')
    .update({ is_locked: false, lock_pin: null, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function convertNoteToChecklist(id: string, content: string): Promise<ChecklistItem[]> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 512,
    messages: [{
      role: 'user',
      content: `Convert this note into a checklist of actionable items. Return ONLY a JSON array of strings, nothing else.

Note:
${content}

Rules:
- Each item should be a clear, actionable task
- Keep items short (under 10 words each)
- 3 to 10 items
- Extract the key actions or things to remember

Example: ["Call supplier about inventory", "Send weekly report to team", "Review budget spreadsheet"]`,
    }],
  })

  const raw_resp = message.content[0]
  if (raw_resp.type !== 'text') throw new Error('Unexpected AI response')

  let raw = raw_resp.text.trim()
  raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  const match = raw.match(/\[[\s\S]*\]/)
  if (!match) throw new Error('Could not parse checklist from AI response')

  const items: string[] = JSON.parse(match[0])
  const checklist: ChecklistItem[] = items
    .filter(t => typeof t === 'string' && t.trim())
    .map(t => ({ text: t.trim(), checked: false }))

  const supabase = await createClient()
  await supabase
    .from('notes')
    .update({ checklist, is_checklist: true, updated_at: new Date().toISOString() })
    .eq('id', id)

  revalidatePath('/preview')
  return checklist
}
