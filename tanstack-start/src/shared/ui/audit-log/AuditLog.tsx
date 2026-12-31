import { useState, type ReactNode } from 'react'
import {
  ActivityIcon,
  ArrowRightIcon,
  ArrowRightLeftIcon,
  LockIcon,
  MessageSquareIcon,
  PencilIcon,
  PlusCircleIcon,
  Trash2Icon,
  UnlockIcon,
} from 'lucide-react'
import { useIntlayer, useLocale } from 'react-intlayer'
import { isAppLocale, type AppLocale } from '@/shared/lib/i18n'
import { formatInstant, parseInstant } from '@/shared/lib/temporal'
import { cn } from '@/shared/lib/utils'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import type { AuditAction, AuditLogEntry } from './types'

export interface AuditLogProps {
  entries: readonly AuditLogEntry[]
  title?: string
  emptyText?: string
  maxVisible?: number
  className?: string
}

interface ActionVisual {
  icon: ReactNode
  dotClass: string
}

function getActionVisual(action: AuditAction): ActionVisual {
  switch (action) {
    case 'created':
      return {
        icon: <PlusCircleIcon className="size-3.5" />,
        dotClass: 'border-emerald-500/30 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
      }
    case 'updated':
      return {
        icon: <PencilIcon className="size-3.5" />,
        dotClass: 'border-blue-500/30 bg-blue-500/12 text-blue-600 dark:text-blue-400',
      }
    case 'deleted':
      return {
        icon: <Trash2Icon className="size-3.5" />,
        dotClass: 'border-destructive/30 bg-destructive/12 text-destructive',
      }
    case 'locked':
      return {
        icon: <LockIcon className="size-3.5" />,
        dotClass: 'border-amber-500/30 bg-amber-500/12 text-amber-600 dark:text-amber-400',
      }
    case 'unlocked':
      return {
        icon: <UnlockIcon className="size-3.5" />,
        dotClass: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      }
    case 'status-changed':
      return {
        icon: <ArrowRightLeftIcon className="size-3.5" />,
        dotClass: 'border-purple-500/30 bg-purple-500/12 text-purple-600 dark:text-purple-400',
      }
    case 'commented':
      return {
        icon: <MessageSquareIcon className="size-3.5" />,
        dotClass: 'border-border bg-muted text-foreground',
      }
    default:
      return {
        icon: <ActivityIcon className="size-3.5" />,
        dotClass: 'border-border bg-muted text-muted-foreground',
      }
  }
}

function formatChangeValue(
  value: string | number | boolean | null | undefined,
  emptyLabel: string,
): string {
  if (value === null || value === undefined || value === '') {
    return emptyLabel
  }
  return String(value)
}

export function AuditLog({ entries, title, emptyText, maxVisible = 5, className }: AuditLogProps) {
  const content = useIntlayer('shared-ui-audit-log')
  const { locale: rawLocale } = useLocale()
  const locale: AppLocale = isAppLocale(rawLocale) ? rawLocale : 'ru'
  const [expanded, setExpanded] = useState(false)

  const getActionLabel = (action: AuditAction): string => {
    switch (action) {
      case 'created':
        return content.actionCreated.value
      case 'updated':
        return content.actionUpdated.value
      case 'deleted':
        return content.actionDeleted.value
      case 'locked':
        return content.actionLocked.value
      case 'unlocked':
        return content.actionUnlocked.value
      case 'status-changed':
        return content.actionStatusChanged.value
      case 'commented':
        return content.actionCommented.value
      default:
        return content.actionCustom.value
    }
  }

  const visibleEntries =
    expanded || entries.length <= maxVisible ? entries : entries.slice(0, maxVisible)
  const hiddenCount = entries.length - visibleEntries.length

  return (
    <section
      data-slot="audit-log"
      className={cn('flex flex-col gap-3', className)}
    >
      {title !== undefined && (
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </h3>
      )}

      {entries.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border/70 px-3 py-4 text-center text-xs text-muted-foreground">
          {emptyText ?? content.empty}
        </p>
      ) : (
        <ol className="relative space-y-4 before:absolute before:bottom-2 before:left-[13px] before:top-2 before:w-px before:bg-border">
          {visibleEntries.map((entry) => {
            const visual = getActionVisual(entry.action)
            const instant = parseInstant(entry.timestamp)
            const formattedTime = formatInstant(entry.timestamp, locale)
            const isoTime = instant?.toString()

            return (
              <li
                key={entry.id}
                className="relative pl-9"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute left-0 top-0.5 flex size-7 items-center justify-center rounded-full border shadow-xs',
                    visual.dotClass,
                  )}
                >
                  {visual.icon}
                </span>

                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="font-semibold text-foreground">{entry.actor.name}</span>
                      {entry.actor.role && (
                        <Badge
                          variant="secondary"
                          className="h-4 px-1.5 text-[10px] font-normal"
                        >
                          {entry.actor.role}
                        </Badge>
                      )}
                      <span className="text-muted-foreground">
                        {entry.summary ?? getActionLabel(entry.action)}
                      </span>
                    </div>

                    {formattedTime && (
                      <time
                        dateTime={isoTime}
                        title={isoTime}
                        className="shrink-0 text-[11px] tabular-nums text-muted-foreground"
                      >
                        {formattedTime}
                      </time>
                    )}
                  </div>

                  {entry.changes && entry.changes.length > 0 && (
                    <div className="mt-1 flex flex-col gap-1 rounded-md border border-border/70 bg-muted/35 p-2 text-[11px]">
                      {entry.changes.map((change) => (
                        <div
                          key={change.field}
                          className="flex flex-wrap items-center gap-1.5"
                        >
                          <span className="font-medium text-muted-foreground">
                            {change.label ?? change.field}:
                          </span>
                          <code className="rounded bg-background/80 px-1 py-0.5 font-mono text-muted-foreground line-through">
                            {formatChangeValue(change.before, content.emptyValue.value)}
                          </code>
                          <ArrowRightIcon
                            aria-hidden="true"
                            className="size-3 shrink-0 text-muted-foreground"
                          />
                          <code className="rounded bg-background px-1 py-0.5 font-mono font-medium text-foreground">
                            {formatChangeValue(change.after, content.emptyValue.value)}
                          </code>
                        </div>
                      ))}
                    </div>
                  )}

                  {entry.meta && Object.keys(entry.meta).length > 0 && (
                    <div className="mt-0.5 flex flex-wrap gap-1.5">
                      {Object.entries(entry.meta).map(([key, val]) => (
                        <span
                          key={key}
                          className="rounded border border-border/60 bg-muted/30 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
                        >
                          {`${key}: ${String(val)}`}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      )}

      {entries.length > maxVisible && (
        <div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setExpanded((prev) => !prev)}
          >
            {expanded ? content.showLess : `${content.showAll.value} (+${hiddenCount})`}
          </Button>
        </div>
      )}
    </section>
  )
}
