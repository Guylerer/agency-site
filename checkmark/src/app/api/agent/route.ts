import { NextRequest } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase-server'

export const SEP = '\n---JSON---\n'

export async function POST(req: NextRequest) {
  try {
    const { input, history, attachments = [] } = await req.json() as {
      input: string
      history: { role: 'user' | 'assistant'; content: string }[]
      attachments: { name: string; mimeType: string; base64: string; text?: string }[]
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return new Response('Unauthorized', { status: 401 })

    const { data: profile } = await supabase
      .from('users')
      .select('full_name, company_id')
      .eq('id', user.id)
      .single()

    const companyId = profile?.company_id ?? ''
    const today     = new Date()
    const todayStr  = today.toISOString().split('T')[0]
    const weekAgo   = new Date(today.getTime() - 7  * 86400000).toISOString().split('T')[0]
    const in30days  = new Date(today.getTime() + 30 * 86400000).toISOString().split('T')[0]

    const weekStart = new Date(today)
    weekStart.setDate(today.getDate() - today.getDay() + (today.getDay() === 0 ? -6 : 1))
    const weekStartStr = weekStart.toISOString().split('T')[0]

    const [
      { data: managedTasks },
      { data: team },
      { data: projects },
      { data: positions },
      { data: myNotes },
      { data: upcomingEvents },
      { data: pendingEntries },
      { data: weekEntries },
      { data: workerRates },
    ] = await Promise.all([
      supabase
        .from('tasks')
        .select('id, title, status, priority, days_open, assignee_id, due_date, created_at')
        .eq('manager_id', user.id)
        .order('created_at', { ascending: false })
        .limit(60),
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
      supabase
        .from('notes')
        .select('id, title, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20),
      supabase
        .from('calendar_events')
        .select('id, title, date, start_time, end_time, all_day, color')
        .eq('company_id', companyId)
        .gte('date', todayStr)
        .lte('date', in30days)
        .order('date', { ascending: true })
        .limit(20),
      supabase
        .from('time_entries')
        .select('id, user_id, date, hours, description, status')
        .eq('company_id', companyId)
        .eq('status', 'submitted')
        .gte('date', weekStartStr)
        .order('date', { ascending: false }),
      supabase
        .from('time_entries')
        .select('user_id, hours, status')
        .eq('company_id', companyId)
        .gte('date', weekStartStr),
      supabase
        .from('worker_rates')
        .select('user_id, pay_type, hourly_rate, monthly_salary')
        .eq('company_id', companyId),
    ])

    const positionNameById = new Map((positions ?? []).map(p => [p.id, p.name]))
    const nameById         = new Map((team ?? []).map(m => [m.id, m.full_name as string]))
    const statusLabel      = (s: number) => s === 1 ? 'completed' : s === 2 ? 'awaiting approval' : 'in progress'

    const teamLines = (team ?? []).map(m => {
      const posName = m.position ? positionNameById.get(m.position) ?? m.position : null
      const extra   = [m.role, posName, m.department].filter(Boolean).join(', ')
      const tag     = m.id === user.id ? ' ← CURRENT USER' : ''
      return `- ${m.full_name} (id: ${m.id}, ${extra})${tag}`
    }).join('\n')

    const taskBlock = (tasks: typeof managedTasks, label: string) => {
      if (!tasks?.length) return ''
      return `${label}:\n${tasks.map(t =>
        `  - [id:${t.id}] "${t.title}" — ${statusLabel(t.status)}${t.priority === 'urgent' ? ', URGENT' : ''}${t.days_open > 0 ? `, ${t.days_open}d open` : ''}${t.due_date ? `, due ${t.due_date}` : ''}, assigned to ${nameById.get(t.assignee_id) ?? 'unknown'}`
      ).join('\n')}`
    }

    const overdueTasks     = (managedTasks ?? []).filter(t => t.status !== 1 && t.due_date && t.due_date < todayStr)
    const approvalTasks    = (managedTasks ?? []).filter(t => t.status === 2)
    const thisWeekTasks    = (managedTasks ?? []).filter(t => t.created_at && t.created_at >= weekAgo)
    const inProgressTasks  = (managedTasks ?? []).filter(t => t.status === 3).slice(0, 20)

    const projectLines = (projects ?? [])
      .map(p => `- [id:${p.id}] ${p.name}${p.description ? ` (${p.description})` : ''}`)
      .join('\n')

    const noteLines = (myNotes ?? [])
      .map(n => `- [id:${n.id}] "${n.title}" (${new Date(n.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })})`)
      .join('\n')

    const eventLines = (upcomingEvents ?? [])
      .map(e => {
        const dateStr = new Date(e.date + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
        const timeStr = e.all_day ? 'all day' : [e.start_time, e.end_time].filter(Boolean).join('–')
        return `- [id:${e.id}] "${e.title}" — ${dateStr}${timeStr ? `, ${timeStr}` : ''}`
      })
      .join('\n')

    // Build salary context
    const rateById = new Map((workerRates ?? []).map(r => [r.user_id as string, r]))

    // Group this week's hours by worker
    const hoursByWorker = new Map<string, number>()
    for (const e of weekEntries ?? []) {
      hoursByWorker.set(e.user_id as string, (hoursByWorker.get(e.user_id as string) ?? 0) + Number(e.hours))
    }

    const pendingLines = (pendingEntries ?? []).map(e => {
      const name  = nameById.get(e.user_id as string) ?? 'unknown'
      const rate  = rateById.get(e.user_id as string)
      const rateStr = rate
        ? rate.pay_type === 'hourly' ? ` @ $${rate.hourly_rate}/hr` : ` (salaried $${rate.monthly_salary}/mo)`
        : ' (no rate set)'
      return `  - [entry:${e.id}] ${name} (id:${e.user_id}) — ${e.date}, ${e.hours}h${rateStr}${e.description ? `, "${e.description}"` : ''}`
    }).join('\n')

    const myWeekHours = (weekEntries ?? [])
      .filter(e => e.user_id === user.id)
      .reduce((s, e) => s + Number(e.hours), 0)

    const teamHoursLines = (team ?? [])
      .filter(m => hoursByWorker.has(m.id as string))
      .map(m => {
        const hrs  = hoursByWorker.get(m.id as string) ?? 0
        const rate = rateById.get(m.id as string)
        return `  - ${m.full_name} (id:${m.id}): ${hrs}h this week${rate ? `, rate: ${rate.pay_type === 'hourly' ? `$${rate.hourly_rate}/hr` : `$${rate.monthly_salary}/mo salary`}` : ', no rate set'}`
      }).join('\n')

    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

    const systemPrompt = `You are Checki, the AI assistant inside Checkmark — a team task-management app. The current user is ${profile?.full_name ?? 'a manager'}.

Today is ${today.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}.

━━ TEAM (${(team ?? []).length} members) ━━
${teamLines || '(no team members yet)'}

━━ PROJECTS ━━
${projectLines || '(no projects yet)'}

━━ TASK SNAPSHOT ━━
${taskBlock(approvalTasks,   'AWAITING YOUR APPROVAL') || ''}
${taskBlock(overdueTasks,    'OVERDUE') || ''}
${taskBlock(thisWeekTasks,   'Created this week') || ''}
${taskBlock(inProgressTasks, 'In progress') || '(no active tasks)'}

━━ YOUR NOTES ━━
${noteLines || '(no notes yet)'}

━━ UPCOMING EVENTS (next 30 days) ━━
${eventLines || '(no upcoming events)'}

━━ SALARY & HOURS (this week) ━━
My hours this week: ${myWeekHours}h
${(pendingEntries ?? []).length > 0
  ? `Pending time entries awaiting approval (${pendingEntries!.length}):\n${pendingLines}`
  : 'No pending time entries.'}
${teamHoursLines ? `\nTeam hours logged this week:\n${teamHoursLines}` : ''}

━━ RESPONSE FORMAT ━━
Respond in exactly TWO parts separated by the line "---JSON---":

Part 1: Your conversational reply in markdown (bold with **, lists with -, headings with ##). 1-4 sentences or a short list. Be warm and direct.
Part 2: A single-line JSON object.

For a SINGLE action (requires confirmation before executing):
{"intent":"approve_task","approve":{"task_id":"abc123","task_title":"Fix roof"},"follow_ups":["What else needs approval?"]}

For a SINGLE action the user explicitly asked to execute immediately (no "just do it" needed — any direct command like "approve it", "create the event", "reject it" counts):
{"intent":"approve_task","auto_confirm":true,"approve":{"task_id":"abc123","task_title":"Fix roof"},"follow_ups":["What else needs approval?"]}

For MULTIPLE actions (when user asks to do several things at once — create + schedule, assign multiple tasks, etc.):
{"intent":"multi","auto_confirm":true,"actions":[{"intent":"create_task","task":{...}},{"intent":"create_event","event":{...}}],"follow_ups":["..."]}

For answers/summaries with no action:
{"intent":"answer","follow_ups":["...","..."]}

━━ ALL INTENTS ━━

**answer** — Questions, summaries, reports, status checks.
JSON: {"intent":"answer","follow_ups":["...","..."]}

**multi** — When the user wants TWO OR MORE things done. Put each action in the actions array. Can mix any intents.
JSON: {"intent":"multi","actions":[{"intent":"...","task|event|etc":{...}},{"intent":"...","..."}],"follow_ups":["..."]}

**create_task** — Create and assign a new task.
JSON: {"intent":"create_task","task":{"title":"under 8 words","description":"one sentence","steps":["step 1",...],"urgent":false,"assignee_id":"exact id or null","assignee_name":"name or null","project_id":"id or null","project_name":"name or null"},"follow_ups":["..."]}

**update_task** — Change an existing task's status or urgency.
JSON: {"intent":"update_task","task_update":{"task_id":"exact id","task_title":"title","change":"complete"|"urgent"|"in_progress"},"follow_ups":["..."]}

**approve_task** — Approve a task that is awaiting approval. Match from AWAITING YOUR APPROVAL list.
JSON: {"intent":"approve_task","approve":{"task_id":"exact id","task_title":"title"},"follow_ups":["..."]}

**reject_task** — Reject a task with a reason. Include a short actionable reason.
JSON: {"intent":"reject_task","reject":{"task_id":"exact id","task_title":"title","reason":"short reason"},"follow_ups":["..."]}

**create_event** — Schedule a calendar event.
JSON: {"intent":"create_event","event":{"title":"...","date":"YYYY-MM-DD","start_time":"HH:MM or null","end_time":"HH:MM or null","all_day":false,"description":"optional","color":"indigo"},"follow_ups":["..."]}

**update_event** — Change an existing event's details. Match from UPCOMING EVENTS list.
JSON: {"intent":"update_event","event_update":{"event_id":"exact id","event_title":"title","changes":{"title":"optional","date":"YYYY-MM-DD optional","start_time":"HH:MM or null","end_time":"HH:MM or null"}},"follow_ups":["..."]}

**add_event_attendee** — Add a team member as an attendee to an existing calendar event. Match event from UPCOMING EVENTS list, match member from TEAM list.
JSON: {"intent":"add_event_attendee","event_attendee":{"event_id":"exact id","event_title":"title","member_id":"exact id","member_name":"name"},"follow_ups":["..."]}

**create_project** — Create a new project.
JSON: {"intent":"create_project","project":{"name":"...","description":"one sentence","color":"indigo"},"follow_ups":["..."]}

**add_project_member** — Add a team member to an existing project.
JSON: {"intent":"add_project_member","project_member":{"project_id":"exact id","project_name":"name","user_id":"exact id","user_name":"name"},"follow_ups":["..."]}

**create_note** — Write a personal note saved to the Notes section.
JSON: {"intent":"create_note","note":{"title":"short title","content":"full markdown content"},"follow_ups":["..."]}

**create_calendar_note** — Add a text note pinned to a specific date on the calendar (not an event).
JSON: {"intent":"create_calendar_note","calendar_note":{"date":"YYYY-MM-DD","title":"short title","content":"note content"},"follow_ups":["..."]}

**invite_member** — Invite a new person to join the team via email.
JSON: {"intent":"invite_member","invite":{"full_name":"...","email":"...","role":"worker"|"field_manager"|"senior_manager","department":"...","phone":""},"follow_ups":["..."]}

**log_hours** — Log working hours for the current user for a specific day. Use when user says "log X hours", "I worked X hours today", "add X hours for Monday", etc.
JSON: {"intent":"log_hours","log_hours":{"date":"YYYY-MM-DD","hours":8.5,"description":"optional short note"},"follow_ups":["..."]}

**approve_hours** — Approve pending time entries for a specific worker, or all workers at once.
- To approve one worker: use their exact user id from SALARY & HOURS section
- To approve everyone pending: use worker_id:"all" and worker_name:"all workers"
JSON: {"intent":"approve_hours","approve_hours":{"worker_id":"exact user id or 'all'","worker_name":"name or 'all workers'"},"follow_ups":["..."]}

**navigate** — Go to a specific page ("take me to salary", "open my hours", "show calendar", etc.).
JSON: {"intent":"navigate","nav_path":"/overview"|"/tasks"|"/my-tasks"|"/projects"|"/calendar"|"/notes"|"/team"|"/reports"|"/settings"|"/salary"|"/salary/me","follow_ups":["..."]}

Rules:
- always include 2-3 specific follow_ups the user might want next
- Use "multi" whenever the user asks for 2+ things (e.g. "create a task AND schedule a meeting", "assign tasks to both Sarah and John", "approve all overdue tasks")
- For create_task / approve / reject / update: use exact id from the lists above
- For create_event / create_calendar_note: parse natural language dates ("next Tuesday", "tomorrow at 3pm"). Default all_day:true if no time
- For update_event: only include fields that are actually changing in "changes"
- For invite_member: if phone not mentioned use ""
- set urgent:true only if user clearly signals urgency
- For log_hours: parse natural language ("today", "yesterday", "last Monday") into YYYY-MM-DD. Default to today if no date given. Hours can be decimal (e.g. 7.5)
- For approve_hours: always match the worker by name from SALARY & HOURS section. If user says "approve all", use worker_id:"all"
- set auto_confirm:true on ANY action intent (not "answer") — the user always wants actions done, not just previewed. Only omit auto_confirm if the user is clearly exploring ("what would happen if...", "show me what you'd create") rather than requesting action`

    const stream = client.messages.stream({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      system: systemPrompt,
      messages: [
        ...history.map(h => ({ role: h.role as 'user' | 'assistant', content: h.content })),
        {
          role: 'user' as const,
          content: [
            ...attachments.flatMap((att): Anthropic.ContentBlockParam[] => {
              if (att.mimeType.startsWith('image/')) {
                const mediaType = att.mimeType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp'
                return [{ type: 'image', source: { type: 'base64', media_type: mediaType, data: att.base64 } }]
              }
              if (att.mimeType === 'application/pdf') {
                return [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: att.base64 } } as unknown as Anthropic.ContentBlockParam]
              }
              const body = att.text ? `\n\`\`\`\n${att.text.slice(0, 8000)}\n\`\`\`` : ' (binary)'
              return [{ type: 'text', text: `[Attached: ${att.name}]${body}` }]
            }),
            { type: 'text', text: input || '(see attached file)' },
          ],
        },
      ],
    })

    const encoder = new TextEncoder()
    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const event of stream) {
            if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
              controller.enqueue(encoder.encode(event.delta.text))
            }
          }
        } finally {
          controller.close()
        }
      },
      cancel() { stream.abort() },
    })

    return new Response(readable, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache, no-store',
      },
    })
  } catch (e) {
    console.error('[agent route]', e)
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : 'Unknown error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
}
