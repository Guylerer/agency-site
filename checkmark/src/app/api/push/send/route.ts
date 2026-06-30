import { NextRequest, NextResponse } from 'next/server'
import webpush from 'web-push'
import { createClient } from '@supabase/supabase-js'

webpush.setVapidDetails(
  process.env.VAPID_EMAIL!,
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!,
)

// Called by Vercel cron daily at 8am, or manually for instant assignment notifications
export async function POST(req: NextRequest) {
  // Protect cron endpoint
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  )

  const today = new Date()
  const todayStr = today.toISOString().split('T')[0]
  const in3Days = new Date(today); in3Days.setDate(today.getDate() + 3)
  const in3DaysStr = in3Days.toISOString().split('T')[0]

  // Get all subscriptions
  const { data: subs } = await supabase.from('push_subscriptions').select('*')
  if (!subs?.length) return NextResponse.json({ sent: 0 })

  let sent = 0

  for (const sub of subs) {
    // Tasks due today
    const { data: dueTodayTasks } = await supabase
      .from('tasks')
      .select('title')
      .eq('assignee_id', sub.user_id)
      .eq('due_date', todayStr)
      .neq('status', 1)

    // Overdue tasks
    const { data: overdueTasks } = await supabase
      .from('tasks')
      .select('title')
      .eq('assignee_id', sub.user_id)
      .lt('due_date', todayStr)
      .neq('status', 1)

    // Due soon (1–3 days)
    const { data: upcomingTasks } = await supabase
      .from('tasks')
      .select('title, due_date')
      .eq('assignee_id', sub.user_id)
      .gt('due_date', todayStr)
      .lte('due_date', in3DaysStr)
      .neq('status', 1)

    const pushSub = {
      endpoint: sub.endpoint,
      keys: { p256dh: sub.p256dh, auth: sub.auth },
    }

    const notifications: { title: string; body: string; tag: string }[] = []

    if (overdueTasks?.length) {
      notifications.push({
        title: `⚠️ ${overdueTasks.length} overdue task${overdueTasks.length > 1 ? 's' : ''}`,
        body: overdueTasks.slice(0, 3).map(t => t.title).join(', '),
        tag: 'overdue',
      })
    }

    if (dueTodayTasks?.length) {
      notifications.push({
        title: `📋 ${dueTodayTasks.length} task${dueTodayTasks.length > 1 ? 's' : ''} due today`,
        body: dueTodayTasks.slice(0, 3).map(t => t.title).join(', '),
        tag: 'due-today',
      })
    }

    if (upcomingTasks?.length) {
      for (const task of upcomingTasks.slice(0, 2)) {
        const dueDate = new Date(task.due_date + 'T00:00:00')
        const diffDays = Math.round((dueDate.getTime() - today.getTime()) / 86400000)
        notifications.push({
          title: `📅 Due in ${diffDays} day${diffDays > 1 ? 's' : ''}`,
          body: task.title,
          tag: `upcoming-${task.due_date}`,
        })
      }
    }

    for (const n of notifications) {
      try {
        await webpush.sendNotification(pushSub, JSON.stringify({ ...n, url: '/calendar' }))
        sent++
      } catch (err: any) {
        // Subscription expired — remove it
        if (err.statusCode === 410) {
          await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
        }
      }
    }
  }

  return NextResponse.json({ sent })
}
