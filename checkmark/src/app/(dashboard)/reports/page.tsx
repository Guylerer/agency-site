import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import { TopBar } from '@/components/layout/top-bar'
import { BarChart3, TrendingUp, Download, Clock, CheckCircle2, AlertCircle } from 'lucide-react'
import { getInitials } from '@/lib/utils'

export default async function ReportsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('users')
    .select('company_id, role')
    .eq('id', user.id)
    .single()

  if (!profile?.company_id) redirect('/onboarding')

  const [{ data: members }, { data: tasks }] = await Promise.all([
    supabase
      .from('users')
      .select('id, full_name, role, position')
      .eq('company_id', profile.company_id),
    supabase
      .from('tasks')
      .select('id, status, priority, created_at, assignee_id')
      .eq('company_id', profile.company_id),
  ])

  const allMembers = members ?? []
  const allTasks   = tasks ?? []

  const totalTasks     = allTasks.length
  const completed      = allTasks.filter(t => t.status === 1).length
  const awaiting       = allTasks.filter(t => t.status === 2).length
  const inProgress     = allTasks.filter(t => t.status === 3).length
  const completionRate = totalTasks > 0 ? Math.round((completed / totalTasks) * 100) : 0

  const urgentTasks = allTasks.filter(t => t.priority === 'urgent' && t.status !== 1).length

  // Calculate per-member stats live from tasks
  const leaderboard = allMembers
    .map(member => {
      const memberTasks     = allTasks.filter(t => t.assignee_id === member.id)
      const memberCompleted = memberTasks.filter(t => t.status === 1).length
      const memberTotal     = memberTasks.length
      const memberRate      = memberTotal > 0 ? Math.round((memberCompleted / memberTotal) * 100) : 0
      return {
        ...member,
        performance_score: memberCompleted,
        completion_rate:   memberRate,
        total_tasks:       memberTotal,
      }
    })
    .sort((a, b) => b.performance_score - a.performance_score)
    .slice(0, 10)

  const avgCompletion = leaderboard.length > 0
    ? Math.round(leaderboard.reduce((s, m) => s + m.completion_rate, 0) / leaderboard.length)
    : 0

  // Build a rough daily breakdown from created_at (last 7 days)
  const now = new Date()
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const weekData = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now)
    d.setDate(d.getDate() - (6 - i))
    const dayLabel = days[d.getDay()]
    const dayStr   = d.toISOString().slice(0, 10)
    const dayTasks = allTasks.filter(t => t.created_at?.slice(0, 10) === dayStr)
    const done     = dayTasks.filter(t => t.status === 1).length
    const rate     = dayTasks.length > 0 ? Math.round((done / dayTasks.length) * 100) : null
    return { day: dayLabel, rate, total: dayTasks.length }
  })

  const maxRate = Math.max(...weekData.map(d => d.rate ?? 0), 1)

  return (
    <div>
      <TopBar title="Reports" />

      <div className="px-4 py-6 lg:px-6 space-y-4 max-w-5xl mx-auto">

        {/* KPI cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: 'Completion Rate',   value: `${completionRate}%`,  icon: TrendingUp,    color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
            { label: 'Tasks Completed',   value: completed,              icon: CheckCircle2,  color: 'text-accent',  bg: 'bg-accent/10'  },
            { label: 'Awaiting Approval', value: awaiting,               icon: Clock,         color: 'text-amber-400',   bg: 'bg-amber-500/10'   },
            { label: 'Urgent Open',       value: urgentTasks,            icon: AlertCircle,   color: 'text-danger',     bg: 'bg-danger/10'     },
          ].map(({ label, value, icon: Icon, color, bg }) => (
            <div key={label} className="bg-surface rounded-2xl p-4 shadow-sm ring-1 ring-line-soft hover:scale-[1.02] transition-transform duration-200 ease-out">
              <div className={`inline-flex h-8 w-8 items-center justify-center rounded-xl mb-2 ${bg}`}>
                <Icon className={`h-4 w-4 ${color}`} />
              </div>
              <p className={`text-2xl font-bold ${color}`}>{value}</p>
              <p className="text-xs text-muted mt-0.5">{label}</p>
            </div>
          ))}
        </div>

        {/* Status breakdown */}
        <div className="bg-surface rounded-2xl shadow-sm ring-1 ring-line-soft p-5 hover:scale-[1.01] transition-transform duration-200 ease-out">
          <h2 className="text-sm font-semibold text-ink mb-4">Task breakdown</h2>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'In progress', value: inProgress, color: 'bg-sky-500' },
              { label: 'Awaiting',    value: awaiting,   color: 'bg-amber-400' },
              { label: 'Completed',   value: completed,  color: 'bg-emerald-500' },
            ].map(({ label, value, color }) => (
              <div key={label} className="text-center">
                <div className="text-xl font-bold text-ink">{value}</div>
                <div className={`mx-auto mt-1 h-1.5 w-8 rounded-full ${color}`} />
                <div className="text-xs text-muted mt-1">{label}</div>
              </div>
            ))}
          </div>
          {totalTasks > 0 && (
            <div className="mt-4 h-2 w-full rounded-full bg-elevated overflow-hidden flex">
              <div className="h-full bg-sky-500 transition-all"    style={{ width: `${(inProgress / totalTasks) * 100}%` }} />
              <div className="h-full bg-amber-400 transition-all"   style={{ width: `${(awaiting / totalTasks) * 100}%` }} />
              <div className="h-full bg-emerald-500 transition-all" style={{ width: `${(completed / totalTasks) * 100}%` }} />
            </div>
          )}
        </div>

        {/* Weekly task creation chart */}
        <div className="bg-surface rounded-2xl shadow-sm ring-1 ring-line-soft p-5">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-accent" />
              <h2 className="text-sm font-semibold text-ink">Tasks created this week</h2>
            </div>
            <span className="text-xs text-faint">Last 7 days</span>
          </div>
          <div className="flex items-end gap-2 h-32">
            {weekData.map(({ day, rate, total }) => (
              <div key={day} className="flex-1 flex flex-col items-center gap-1.5 hover:scale-[1.12] transition-transform duration-200 ease-out origin-bottom">
                {total > 0 ? (
                  <span className="text-xs font-medium text-ink">{total}</span>
                ) : (
                  <span className="text-xs text-faint">—</span>
                )}
                <div className="w-full rounded-t-lg bg-elevated overflow-hidden" style={{ height: '80px' }}>
                  {total > 0 && (
                    <div
                      className="w-full rounded-t-lg bg-accent transition-all duration-700"
                      style={{ height: `${(total / Math.max(...weekData.map(d => d.total), 1)) * 80}px`, marginTop: `${80 - (total / Math.max(...weekData.map(d => d.total), 1)) * 80}px` }}
                    />
                  )}
                </div>
                <span className="text-xs text-faint">{day}</span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-faint mt-2 text-center">Bar height = number of tasks created that day</p>
        </div>

        {/* Team leaderboard */}
        <div className="bg-surface rounded-2xl shadow-sm ring-1 ring-line-soft overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-line-soft">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-accent" />
              <h2 className="text-sm font-semibold text-ink">Team Performance</h2>
            </div>
            <span className="text-xs text-faint">Avg {avgCompletion}% completion</span>
          </div>
          {leaderboard.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <p className="text-sm text-faint">No team members yet</p>
            </div>
          ) : (
            <div className="divide-y divide-line-soft">
              {leaderboard.map((member, i) => (
                <div key={member.id} className="hover:bg-elevated/40 transition-all duration-200 ease-out group overflow-hidden mx-2 rounded-xl">
                <div className="flex items-center gap-4 px-3 py-3.5 group-hover:scale-[1.02] transition-transform duration-200 ease-out">
                  <span className={`text-sm font-bold w-5 text-center ${i === 0 ? 'text-amber-400' : i === 1 ? 'text-faint' : i === 2 ? 'text-amber-300' : 'text-faint'}`}>
                    #{i + 1}
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent/15 text-accent text-xs font-bold flex-shrink-0">
                    {getInitials(member.full_name ?? '?')}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{member.full_name}</p>
                    <p className="text-xs text-faint">{member.position ?? 'No position'}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-ink">{member.performance_score ?? 0}</p>
                    <p className="text-xs text-faint">score</p>
                  </div>
                  <div className="w-20">
                    <div className="h-1.5 w-full rounded-full bg-elevated overflow-hidden">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{ width: `${member.completion_rate ?? 0}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-faint text-right mt-0.5">{member.completion_rate ?? 0}% done</p>
                  </div>
                </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  )
}
