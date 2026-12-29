import { HomeIcon, ScheduleIcon, ChecklistIcon, AnonQAIcon, LeaderboardIcon, BookIcon } from '@/shared/icons/tool-icons'

export interface NavItem {
  label: string
  href: string
  Icon: (props: { color: string; size?: number }) => JSX.Element
  accent: 'cobalt' | 'indigo' | 'amber'
}

// Pages listed in both the menu and the desktop top bar.
export const navItems: NavItem[] = [
  { label: 'Home', href: '/', Icon: HomeIcon, accent: 'cobalt' },
  { label: 'Schedules', href: '/schedule', Icon: ScheduleIcon, accent: 'indigo' },
  { label: 'Checklist', href: '/checklist', Icon: ChecklistIcon, accent: 'amber' },
  { label: 'Pulse Check', href: '/pulse-check', Icon: AnonQAIcon, accent: 'indigo' },
  { label: 'Leaderboard', href: '/profile?tab=leaderboard', Icon: LeaderboardIcon, accent: 'amber' },
  { label: 'Review', href: '/review', Icon: BookIcon, accent: 'indigo' },
]

// The listed page that the address belongs to: sub-pages count, and a link with ?tab= needs the same tab.
export function activeNavHref(pathname: string, search: string): string | null {
  const tab = new URLSearchParams(search).get('tab')
  // Compares one listed link with the current address.
  const match = navItems.find(({ href }) => {
    const [path, query] = href.split('?')
    if (query) return pathname === path && tab === new URLSearchParams(query).get('tab')
    return path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`)
  })
  return match?.href ?? null
}
