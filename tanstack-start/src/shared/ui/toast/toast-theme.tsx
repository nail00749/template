import type { ReactNode } from 'react'
import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  SparklesIcon,
  TriangleAlertIcon,
} from 'lucide-react'

export interface ToastVisualTheme {
  surface: string
  glow: string
  iconWrap: string
  badge: string
  progress: string
  action: string
  icon: ReactNode
}

export function getToastTheme(type?: string): ToastVisualTheme {
  switch (type) {
    case 'success':
      return {
        surface: 'border-emerald-500/30 bg-popover/95 text-popover-foreground',
        glow: 'from-emerald-500/12 via-emerald-500/4 to-transparent',
        iconWrap: 'border-emerald-500/25 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
        badge: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
        progress: 'bg-emerald-500/80',
        action:
          'bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400',
        icon: <CircleCheckIcon className="size-4" />,
      }
    case 'error':
      return {
        surface: 'border-destructive/35 bg-popover/95 text-popover-foreground',
        glow: 'from-destructive/14 via-destructive/5 to-transparent',
        iconWrap: 'border-destructive/25 bg-destructive/12 text-destructive',
        badge: 'border-destructive/30 bg-destructive/12 text-destructive',
        progress: 'bg-destructive/85',
        action: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        icon: <OctagonXIcon className="size-4" />,
      }
    case 'warning':
      return {
        surface: 'border-amber-500/35 bg-popover/95 text-popover-foreground',
        glow: 'from-amber-500/14 via-amber-500/4 to-transparent',
        iconWrap: 'border-amber-500/25 bg-amber-500/12 text-amber-600 dark:text-amber-400',
        badge: 'border-amber-500/25 bg-amber-500/12 text-amber-700 dark:text-amber-300',
        progress: 'bg-amber-500/80',
        action:
          'bg-amber-500 text-amber-950 hover:bg-amber-400 dark:bg-amber-400 dark:hover:bg-amber-300',
        icon: <TriangleAlertIcon className="size-4" />,
      }
    case 'info':
      return {
        surface: 'border-blue-500/30 bg-popover/95 text-popover-foreground',
        glow: 'from-blue-500/12 via-blue-500/4 to-transparent',
        iconWrap: 'border-blue-500/25 bg-blue-500/12 text-blue-600 dark:text-blue-400',
        badge: 'border-blue-500/25 bg-blue-500/10 text-blue-700 dark:text-blue-300',
        progress: 'bg-blue-500/80',
        action: 'bg-primary text-primary-foreground hover:bg-primary/90',
        icon: <InfoIcon className="size-4" />,
      }
    case 'loading':
      return {
        surface: 'border-border bg-popover/95 text-popover-foreground',
        glow: 'from-primary/10 via-primary/3 to-transparent',
        iconWrap: 'border-border bg-muted/80 text-foreground',
        badge: 'border-border bg-muted text-muted-foreground',
        progress: 'bg-primary/70',
        action: 'bg-primary text-primary-foreground hover:bg-primary/90',
        icon: <Loader2Icon className="size-4 animate-spin" />,
      }
    default:
      return {
        surface: 'border-border bg-popover/95 text-popover-foreground',
        glow: 'from-foreground/6 via-transparent to-transparent',
        iconWrap: 'border-border bg-muted/70 text-foreground',
        badge: 'border-border bg-muted text-muted-foreground',
        progress: 'bg-foreground/40',
        action: 'bg-primary text-primary-foreground hover:bg-primary/90',
        icon: <SparklesIcon className="size-4" />,
      }
  }
}
