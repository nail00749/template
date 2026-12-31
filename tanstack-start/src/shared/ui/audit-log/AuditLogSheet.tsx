import { useCallback, useEffect, useRef, useState } from 'react'
import { HistoryIcon, RefreshCwIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { Button } from '@/shared/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/shared/ui/sheet'
import { Skeleton } from '@/shared/ui/skeleton'
import { AuditLog } from './AuditLog'
import type { AuditAction, AuditLogEntry, AuditLogLoader } from './types'

export interface AuditLogSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  loadPage: AuditLogLoader
  title?: string
  description?: string
  showFilters?: boolean
}

type FilterKey = 'all' | 'created' | 'updated' | 'locked' | 'deleted'

const FILTER_OPTIONS: readonly FilterKey[] = ['all', 'created', 'updated', 'locked', 'deleted']

export function AuditLogSheet({
  open,
  onOpenChange,
  loadPage,
  title,
  description,
  showFilters = true,
}: AuditLogSheetProps) {
  const content = useIntlayer('shared-ui-audit-log')
  const [filter, setFilter] = useState<FilterKey>('all')
  const [entries, setEntries] = useState<AuditLogEntry[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loaderRef = useRef(loadPage)
  const requestSeqRef = useRef(0)

  useEffect(() => {
    loaderRef.current = loadPage
  }, [loadPage])

  const fetchPage = useCallback(
    async (options: { cursor?: string | null; append: boolean; action: FilterKey }) => {
      const seq = ++requestSeqRef.current
      await Promise.resolve()
      if (requestSeqRef.current !== seq) {
        return
      }
      setError(null)
      if (options.append) {
        setIsLoadingMore(true)
      } else {
        setIsLoading(true)
      }

      try {
        const page = await loaderRef.current({
          cursor: options.cursor ?? null,
          action: options.action as AuditAction | 'all',
        })
        if (requestSeqRef.current !== seq) {
          return
        }
        setEntries((prev) => (options.append ? [...prev, ...page.items] : [...page.items]))
        setNextCursor(page.nextCursor ?? null)
        setHasLoadedOnce(true)
      } catch {
        if (requestSeqRef.current !== seq) {
          return
        }
        setError(content.loadError.value)
      } finally {
        if (requestSeqRef.current === seq) {
          setIsLoading(false)
          setIsLoadingMore(false)
        }
      }
    },
    [content.loadError.value],
  )

  // Lazy-load only when opened (and re-fetch when filter changes while open)
  useEffect(() => {
    if (!open) {
      return
    }
    let cancelled = false
    void Promise.resolve().then(() => {
      if (!cancelled) {
        return fetchPage({ cursor: null, append: false, action: filter })
      }
      return undefined
    })
    return () => {
      cancelled = true
    }
  }, [fetchPage, filter, open])

  const getFilterLabel = (key: FilterKey): string => {
    switch (key) {
      case 'created':
        return content.filterCreated.value
      case 'updated':
        return content.filterUpdated.value
      case 'locked':
        return content.filterLocked.value
      case 'deleted':
        return content.filterDeleted.value
      default:
        return content.filterAll.value
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
    >
      <SheetContent className="flex w-full flex-col gap-0 overflow-hidden sm:max-w-md">
        <SheetHeader className="border-b pb-4">
          <div className="flex items-center justify-between gap-2 pr-8">
            <div className="flex items-center gap-2">
              <HistoryIcon className="size-4 text-muted-foreground" />
              <SheetTitle>{title ?? content.title}</SheetTitle>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={content.refresh.value}
              disabled={isLoading}
              onClick={() => void fetchPage({ cursor: null, append: false, action: filter })}
            >
              <RefreshCwIcon className={isLoading ? 'size-3.5 animate-spin' : 'size-3.5'} />
            </Button>
          </div>
          {description && <SheetDescription>{description}</SheetDescription>}

          {showFilters && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {FILTER_OPTIONS.map((key) => (
                <Button
                  key={key}
                  type="button"
                  size="xs"
                  variant={filter === key ? 'default' : 'outline'}
                  onClick={() => setFilter(key)}
                >
                  {getFilterLabel(key)}
                </Button>
              ))}
            </div>
          )}
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          {isLoading && !hasLoadedOnce ? (
            <div
              aria-label={content.loading.value}
              className="space-y-4"
            >
              {Array.from({ length: 4 }, (_, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-3"
                >
                  <Skeleton className="size-7 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-center">
              <p className="text-xs font-medium text-destructive">{error}</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void fetchPage({ cursor: null, append: false, action: filter })}
              >
                {content.retry}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <AuditLog
                entries={entries}
                maxVisible={entries.length || 1}
              />

              {nextCursor && (
                <div className="flex justify-center pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    loading={isLoadingMore}
                    onClick={() =>
                      void fetchPage({ cursor: nextCursor, append: true, action: filter })
                    }
                  >
                    {content.loadMore}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
