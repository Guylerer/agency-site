'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { Home, Briefcase, Users2, Settings, Sparkles } from 'lucide-react'

const GROUP_TABS = [
  { label: 'Home',     href: '/overview',  icon: Home,     minLevel: 1 },
  { label: 'Work',     href: '/tasks',     icon: Briefcase, minLevel: 1 },
  { label: 'People',   href: '/team',      icon: Users2,   minLevel: 3 },
  { label: 'Checki',   href: '/checki',    icon: Sparkles, minLevel: 1 },
  { label: 'Settings', href: '/settings',  icon: Settings, minLevel: 1 },
]

const GROUP_TABS_LOW = [
  { label: 'Home',     href: '/overview',  icon: Home,     minLevel: 1 },
  { label: 'Work',     href: '/my-tasks',  icon: Briefcase, minLevel: 1 },
  { label: 'Checki',   href: '/checki',    icon: Sparkles, minLevel: 1 },
  { label: 'Settings', href: '/settings',  icon: Settings, minLevel: 1 },
]

interface BottomNavProps {
  roleLevel?: number
  role?: string
}

export function BottomNav({ roleLevel, role }: BottomNavProps) {
  const pathname = usePathname()
  const level = roleLevel ?? (role === 'worker' ? 1 : role === 'owner' ? 5 : 3)
  const tabs = level >= 3 ? GROUP_TABS : GROUP_TABS_LOW

  const activeHref = tabs.find(tab =>
    pathname === tab.href || pathname.startsWith(tab.href + '/')
  )?.href ?? tabs[0].href

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface/90 backdrop-blur-xl border-t border-line pb-safe">
      <div className="flex items-stretch px-2">
        {tabs.map(({ label, href, icon: Icon }) => {
          const active = activeHref === href
          return (
            <Link
              key={href}
              href={href}
              className="flex flex-1 flex-col items-center gap-1 py-2.5"
            >
              <div className={cn(
                'flex items-center justify-center h-8 w-12 rounded-xl transition-all',
                active ? 'bg-accent/15' : ''
              )}>
                <Icon className={cn('h-[20px] w-[20px] transition-colors', active ? 'text-accent' : 'text-faint')} />
              </div>
              <span className={cn('text-[10px] font-medium transition-colors', active ? 'text-ink' : 'text-faint')}>
                {label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
