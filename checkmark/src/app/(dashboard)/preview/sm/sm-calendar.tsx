'use client'

import { useState, useMemo } from 'react'
import { cn } from '@/lib/utils'
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react'

interface Task {
  id: string; title: string; status: number; priority: string
  due_date: string | null; days_open: number
}

interface Props {
  myTasks: Task[]
}

const STATUS_COLOR: Record<number, string> = {
  1: 'bg-success/15 text-success',
  2: 'bg-warning/15 text-warning',
  3: 'bg-accent/15 text-accent',
}
const STATUS_LABEL: Record<number, string> = { 1: 'Done', 2: 'Review', 3: 'In Progress' }
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']

export function SMCalendar({ myTasks }: Props) {
  const today = new Date()
  const [viewYear, setViewYear] = useState(today.getFullYear())
  const [viewMonth, setViewMonth] = useState(today.getMonth())
  const [selectedDay, setSelectedDay] = useState<number | null>(today.getDate())

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay()

  // Map due dates to day numbers for this month
  const tasksByDay = useMemo(() => {
    const map: Record<number, Task[]> = {}
    myTasks.forEach(task => {
      if (!task.due_date) return
      const d = new Date(task.due_date)
      if (d.getFullYear() === viewYear && d.getMonth() === viewMonth) {
        const day = d.getDate()
        if (!map[day]) map[day] = []
        map[day].push(task)
      }
    })
    return map
  }, [myTasks, viewYear, viewMonth])

  const selectedTasks = selectedDay !== null ? (tasksByDay[selectedDay] ?? []) : []

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1) }
    else setViewMonth(m => m - 1)
    setSelectedDay(null)
  }
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1) }
    else setViewMonth(m => m + 1)
    setSelectedDay(null)
  }

  const isToday = (d: number) =>
    d === today.getDate() && viewMonth === today.getMonth() && viewYear === today.getFullYear()

  // Build grid cells
  const cells: (number | null)[] = [
    ...Array(firstDayOfWeek).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]
  while (cells.length % 7 !== 0) cells.push(null)

  return (
    <div className="flex flex-col h-full overflow-hidden pb-16 lg:pb-0">
      {/* Header */}
      <div className="px-6 pt-6 pb-4 flex-shrink-0">
        <h1 className="text-xl font-bold text-ink">Calendar</h1>
        <p className="text-sm text-faint mt-0.5">Your personal task schedule</p>
      </div>

      <div className="flex-1 overflow-y-auto px-6 pb-4 space-y-4">
        {/* Month navigator */}
        <div className="bg-surface border border-line rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 h-12 border-b border-line-soft">
            <button onClick={prevMonth} className="h-8 w-8 rounded-lg flex items-center justify-center text-faint hover:text-ink hover:bg-elevated transition-colors">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-semibold text-ink">
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button onClick={nextMonth} className="h-8 w-8 rounded-lg flex items-center justify-center text-faint hover:text-ink hover:bg-elevated transition-colors">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Day-of-week header */}
          <div className="grid grid-cols-7 border-b border-line-soft">
            {DAYS.map(d => (
              <div key={d} className="py-2 text-center text-[10px] font-semibold text-faint uppercase tracking-wider">
                {d}
              </div>
            ))}
          </div>

          {/* Calendar grid */}
          <div className="grid grid-cols-7">
            {cells.map((day, idx) => {
              const hasTasks = day !== null && !!tasksByDay[day]?.length
              const selected = day === selectedDay
              const todayCell = day !== null && isToday(day)
              return (
                <button
                  key={idx}
                  onClick={() => day !== null && setSelectedDay(day === selectedDay ? null : day)}
                  disabled={day === null}
                  className={cn(
                    'relative aspect-square flex flex-col items-center justify-start pt-1.5 border-b border-r border-line-soft last:border-r-0 transition-colors text-sm',
                    day === null && 'opacity-0 pointer-events-none',
                    selected ? 'bg-accent/15' : 'hover:bg-elevated',
                  )}
                >
                  <span className={cn(
                    'flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium',
                    todayCell ? 'bg-accent text-white' : selected ? 'text-accent font-semibold' : 'text-ink'
                  )}>
                    {day}
                  </span>
                  {hasTasks && (
                    <div className="flex gap-0.5 mt-0.5">
                      {(tasksByDay[day!] ?? []).slice(0, 3).map((t, i) => (
                        <span
                          key={i}
                          className={cn(
                            'h-1 w-1 rounded-full',
                            t.priority === 'urgent' ? 'bg-danger' : 'bg-accent'
                          )}
                        />
                      ))}
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Selected day tasks */}
        {selectedDay !== null && (
          <div className="bg-surface border border-line rounded-2xl overflow-hidden">
            <div className="px-5 h-11 border-b border-line-soft flex items-center">
              <CalendarDays className="h-4 w-4 text-accent mr-2" />
              <span className="text-sm font-semibold text-ink">
                {MONTHS[viewMonth]} {selectedDay}
              </span>
              <span className="ml-2 text-xs text-faint">
                {selectedTasks.length === 0 ? 'No tasks due' : `${selectedTasks.length} task${selectedTasks.length !== 1 ? 's' : ''} due`}
              </span>
            </div>
            {selectedTasks.length === 0 ? (
              <p className="px-5 py-6 text-sm text-faint text-center">No tasks due on this day</p>
            ) : (
              <div className="divide-y divide-line-soft">
                {selectedTasks.map(t => (
                  <div key={t.id} className="px-5 py-3 flex items-center gap-3">
                    <div className={cn('h-2 w-2 rounded-full flex-shrink-0', t.priority === 'urgent' ? 'bg-danger' : 'bg-accent/50')} />
                    <p className="flex-1 text-sm text-ink truncate">{t.title}</p>
                    <span className={cn('px-2.5 h-5 rounded-full text-[10px] font-semibold flex items-center', STATUS_COLOR[t.status])}>
                      {STATUS_LABEL[t.status]}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tasks with no due date */}
        {(() => {
          const noDue = myTasks.filter(t => !t.due_date && t.status !== 1)
          if (noDue.length === 0) return null
          return (
            <div className="bg-surface border border-line rounded-2xl overflow-hidden">
              <div className="px-5 h-11 border-b border-line-soft flex items-center">
                <span className="text-sm font-semibold text-ink">No due date</span>
                <span className="ml-2 text-xs text-faint">{noDue.length} tasks</span>
              </div>
              <div className="divide-y divide-line-soft">
                {noDue.slice(0, 5).map(t => (
                  <div key={t.id} className="px-5 py-3 flex items-center gap-3">
                    <div className={cn('h-2 w-2 rounded-full flex-shrink-0', t.priority === 'urgent' ? 'bg-danger' : 'bg-accent/40')} />
                    <p className="flex-1 text-sm text-ink truncate">{t.title}</p>
                    <span className={cn('px-2.5 h-5 rounded-full text-[10px] font-semibold flex items-center', STATUS_COLOR[t.status])}>
                      {STATUS_LABEL[t.status]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )
        })()}
      </div>
    </div>
  )
}
