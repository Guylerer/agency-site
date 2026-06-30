'use server'

import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase-server'

export async function generateChecklistSteps(title: string, description: string): Promise<string[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: pastTasks } = await supabase
    .from('tasks')
    .select('title, description, task_items')
    .eq('manager_id', user.id)
    .not('task_items', 'is', null)
    .order('created_at', { ascending: false })
    .limit(15)

  const relevantHistory = (pastTasks ?? []).filter(
    t => Array.isArray(t.task_items) && (t.task_items as { title: string }[]).length > 0
  )

  const historyBlock = relevantHistory.length > 0
    ? `Here are some past checklists this manager has created. Use them to match their style and level of detail:\n\n${
        relevantHistory.map(t =>
          `Task: "${t.title}"${t.description ? `\nContext: ${t.description}` : ''}\nSteps:\n${
            (t.task_items as { title: string }[]).map((item, i) => `${i + 1}. ${item.title}`).join('\n')
          }`
        ).join('\n\n')
      }\n\n`
    : ''

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 1024,
    messages: [{
      role: 'user',
      content: `You are helping a workplace manager create a checklist for a task they are assigning to a worker.

${historyBlock}Now generate steps for this new task:
Title: "${title}"${description ? `\nDescription: ${description}` : ''}

Rules:
- Return ONLY a valid JSON array of step strings, nothing else before or after
- 5 to 10 steps, each short and actionable (under 10 words)
- Match the style and detail level of the manager's past checklists if available
- Steps should be practical and ordered logically

Example output: ["Inspect equipment before starting", "Fill out the safety form", "Check materials are stocked"]`,
    }],
  })

  const content = message.content[0]
  if (content.type !== 'text') throw new Error('Unexpected AI response type')

  try {
    let raw = content.text.trim()
    raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
    const match = raw.match(/\[[\s\S]*\]/)
    if (!match) throw new Error('No array found')
    const steps = JSON.parse(match[0]) as string[]
    if (!Array.isArray(steps)) throw new Error('Not an array')
    return steps.filter(s => typeof s === 'string' && s.trim()).map(s => s.trim())
  } catch {
    throw new Error('AI returned an unexpected format — please try again')
  }
}

export interface AgentResult {
  auto_confirm?: boolean
  intent:
    | 'answer' | 'multi'
    | 'create_task' | 'update_task' | 'approve_task' | 'reject_task'
    | 'create_event' | 'update_event' | 'add_event_attendee'
    | 'create_project' | 'add_project_member'
    | 'create_note'
    | 'create_calendar_note'
    | 'invite_member'
    | 'navigate'
    | 'log_hours'
    | 'approve_hours'
  message?: string
  follow_ups?: string[]
  actions?: AgentResult[]
  task?: {
    title: string
    description: string
    steps: string[]
    urgent: boolean
    assignee_id?: string | null
    assignee_name?: string | null
    project_id?: string | null
    project_name?: string | null
  }
  event?: {
    title: string
    date: string
    start_time?: string | null
    end_time?: string | null
    all_day: boolean
    description?: string
    color: string
  }
  task_update?: {
    task_id: string
    task_title: string
    change: 'complete' | 'urgent' | 'in_progress'
  }
  project?: {
    name: string
    description: string
    color: string
  }
  note?: {
    title: string
    content: string
  }
  calendar_note?: {
    date: string
    title: string
    content: string
  }
  approve?: {
    task_id: string
    task_title: string
  }
  reject?: {
    task_id: string
    task_title: string
    reason: string
  }
  event_update?: {
    event_id: string
    event_title: string
    changes: { title?: string; date?: string; start_time?: string | null; end_time?: string | null; all_day?: boolean; color?: string }
  }
  event_attendee?: {
    event_id: string
    event_title: string
    member_id: string
    member_name: string
  }
  project_member?: {
    project_id: string
    project_name: string
    user_id: string
    user_name: string
  }
  invite?: {
    full_name: string
    email: string
    role: string
    department: string
    phone: string
  }
  nav_path?: string
  log_hours?: {
    date: string
    hours: number
    description?: string
  }
  approve_hours?: {
    worker_id: string   // exact user id, or 'all' to approve everyone's pending entries
    worker_name: string
  }
}

export interface AgentAttachment {
  name: string
  mimeType: string
  base64: string
  text?: string // pre-extracted text for text/* files
}

export async function runAgentCommand(
  input: string,
  history: { role: 'user' | 'assistant'; content: string }[] = [],
  attachments: AgentAttachment[] = []
): Promise<AgentResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: profile } = await supabase
    .from('users')
    .select('full_name, company_id')
    .eq('id', user.id)
    .single()

  const companyId = profile?.company_id ?? ''
  const today = new Date()
  const todayStr = today.toISOString().split('T')[0]
  const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

  const [{ data: managedTasks }, { data: team }, { data: projects }, { data: positions }] = await Promise.all([
    supabase
      .from('tasks')
      .select('title, status, priority, days_open, assignee_id, due_date, created_at')
      .eq('manager_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('users')
      .select('id, full_name, role, department, position')
      .eq('company_id', companyId),
    supabase
      .from('projects')
      .select('id, name, description')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false }),
    supabase
      .from('company_positions')
      .select('id, name')
      .eq('company_id', companyId),
  ])

  const positionNameById = new Map((positions ?? []).map(p => [p.id, p.name]))
  const nameById = new Map((team ?? []).map(m => [m.id, m.full_name as string]))
  const statusLabel = (s: number) => s === 1 ? 'completed' : s === 2 ? 'awaiting approval' : 'in progress'

  // Team context with position/department
  const teamLines = (team ?? []).map(m => {
    const posName = m.position ? positionNameById.get(m.position) ?? m.position : null
    const extra = [m.role, posName, m.department].filter(Boolean).join(', ')
    const tag = m.id === user.id ? ' ← CURRENT USER (use for "assign to me" / "assign to myself")' : ''
    return `- ${m.full_name} (id: ${m.id}, ${extra})${tag}`
  }).join('\n')

  // Split tasks into overdue, this week, and older
  const overdueTasks = (managedTasks ?? []).filter(t =>
    t.status !== 1 && t.due_date && t.due_date < todayStr
  )
  const thisWeekTasks = (managedTasks ?? []).filter(t =>
    t.created_at && t.created_at >= weekAgo
  )
  const inProgressTasks = (managedTasks ?? []).filter(t => t.status === 3).slice(0, 20)

  const taskBlock = (tasks: typeof managedTasks, label: string) => {
    if (!tasks?.length) return ''
    const lines = tasks.map(t =>
      `  - "${t.title}" — ${statusLabel(t.status)}${t.priority === 'urgent' ? ', URGENT' : ''}${t.days_open > 0 ? `, ${t.days_open}d open` : ''}${t.due_date ? `, due ${t.due_date}` : ''}, assigned to ${nameById.get(t.assignee_id) ?? 'unknown'}`
    ).join('\n')
    return `${label}:\n${lines}`
  }

  const projectLines = (projects ?? [])
    .map(p => `- ${p.name} (id: ${p.id}${p.description ? `, about: ${p.description}` : ''})`)
    .join('\n')

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 1024,
    system: `You are Checki, the AI assistant inside Checkmark — a team task-management app used by workplace managers. The current user is ${profile?.full_name ?? 'a manager'}.

Today is ${today.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}.

━━ TEAM (${(team ?? []).length} members) ━━
${teamLines || '(no team members yet)'}

━━ PROJECTS ━━
${projectLines || '(no projects yet)'}

━━ TASK SNAPSHOT ━━
${taskBlock(overdueTasks, 'OVERDUE') || ''}
${taskBlock(thisWeekTasks, 'Created this week') || ''}
${taskBlock(inProgressTasks, 'In progress') || '(no active tasks)'}

━━ HOW TO RESPOND ━━
You handle three kinds of requests:

1. ANSWER — questions about the team's work ("what's overdue?", "how is the team doing?", "summarise my week", "team workload", "weekly report"). Answer concisely using the data above. For workload questions, list each team member with their open task count. For weekly reports, include completed tasks, overdue, and upcoming.

2. CREATE_TASK — when they want to create/assign a task. Draft it using their wording, pick the best assignee from the team, and generate 4-8 short actionable steps. The manager will review before anything is saved.

3. CREATE_EVENT — when they want to schedule a meeting, event, or appointment ("schedule a meeting", "add to calendar", "book", "set up a call"). Extract the title, date (use ${todayStr} as today), time, and any other details. The manager will confirm before it's saved.

IMPORTANT for CREATE_TASK: Always identify the assignee — match by name, role, position, or department. If they say "assign to me" use the CURRENT USER id. If ambiguous, set assignee_id to null.

IMPORTANT for CREATE_EVENT: Parse natural language dates/times ("next Tuesday", "tomorrow at 3pm"). Default color is "indigo". If no time mentioned, set all_day to true.

Respond with ONLY valid JSON, no markdown, in this exact shape:
{
  "intent": "answer" | "create_task" | "create_event",
  "message": "short friendly response (1-3 sentences)",
  "task": {
    "title": "under 8 words",
    "description": "one sentence of context",
    "steps": ["step 1", "step 2", ...],
    "urgent": false,
    "assignee_id": "exact id from team list or null",
    "assignee_name": "full name or null",
    "project_id": "exact id from projects list or null",
    "project_name": "project name or null"
  },
  "event": {
    "title": "event title",
    "date": "YYYY-MM-DD",
    "start_time": "HH:MM or null",
    "end_time": "HH:MM or null",
    "all_day": false,
    "description": "optional description",
    "color": "indigo"
  }
}
Include "task" ONLY for create_task. Include "event" ONLY for create_event. Set urgent=true only if they clearly signal urgency.`,
    messages: [
      ...history.map(h => ({ role: h.role as 'user' | 'assistant', content: h.content })),
      {
        role: 'user' as const,
        content: [
          // File blocks first
          ...attachments.flatMap((att): Anthropic.ContentBlockParam[] => {
            if (att.mimeType.startsWith('image/')) {
              const mediaType = att.mimeType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp'
              return [{ type: 'image', source: { type: 'base64', media_type: mediaType, data: att.base64 } }]
            }
            if (att.mimeType === 'application/pdf') {
              return [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: att.base64 } } as unknown as Anthropic.ContentBlockParam]
            }
            // Text / code / csv / json — inline
            const body = att.text ? `\n\`\`\`\n${att.text.slice(0, 8000)}\n\`\`\`` : ' (binary — cannot display)'
            return [{ type: 'text', text: `[Attached: ${att.name}]${body}` }]
          }),
          // User text
          { type: 'text', text: input },
        ],
      },
    ],
  })

  const content = message.content[0]
  if (content.type !== 'text') throw new Error('Unexpected AI response type')

  try {
    let raw = content.text.trim()
    raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
    const match = raw.match(/\{[\s\S]*\}/)
    if (!match) throw new Error('No JSON found')
    const parsed = JSON.parse(match[0]) as AgentResult
    return parsed
  } catch (e) {
    if (e instanceof Error) throw e
    throw new Error('AI returned an unexpected format — please try again')
  }
}
