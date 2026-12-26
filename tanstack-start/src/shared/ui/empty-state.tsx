import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

export interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: ReactNode
  actions?: ReactNode
  variant?: 'default' | 'card'
  className?: string
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actions,
  variant = 'default',
  className,
}: EmptyStateProps) {
  return (
    <div
      data-slot="empty-state"
      role="status"
      className={cn(
        'flex min-w-0 flex-col items-center justify-center gap-3 px-6 py-10 text-center',
        variant === 'card' && 'rounded-xl border border-dashed border-border bg-muted/20',
        className,
      )}
    >
      {Icon && (
        <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Icon
            className="size-5"
            aria-hidden="true"
          />
        </div>
      )}

      <div className="max-w-sm space-y-1">
        <p className="text-sm font-medium text-foreground">{title}</p>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>

      {actions && (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">{actions}</div>
      )}
    </div>
  )
}
