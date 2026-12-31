import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Toast } from '@base-ui/react/toast'
import {
  CheckIcon,
  CircleCheckIcon,
  CopyIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  SparklesIcon,
  TriangleAlertIcon,
  XIcon,
} from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { cn } from '@/shared/lib/utils'
import styles from './toast.module.css'

export type ToastType = 'default' | 'success' | 'error' | 'info' | 'warning' | 'loading'

export type ToastPosition =
  | 'top-right'
  | 'top-left'
  | 'top-center'
  | 'bottom-right'
  | 'bottom-left'
  | 'bottom-center'

export interface ToastAction {
  label: string
  onClick: () => void
}

export interface ToastOptions {
  id?: string
  description?: ReactNode
  duration?: number
  /** Compact status pill displayed next to the title (e.g. "HTTP 503", "88%", "v2.4") */
  badge?: string
  /** Secondary metadata shown in the header (defaults to local HH:MM timestamp) */
  meta?: string
  /** Monospace technical details / trace ID with one-click copy */
  details?: string
  /** Show local HH:MM timestamp when `meta` is omitted (default: true) */
  showTimestamp?: boolean
  action?: ToastAction
  secondaryAction?: ToastAction
  onClose?: () => void
}

export type ToastPromiseResult =
  | ReactNode
  | {
      title: ReactNode
      description?: ReactNode
      badge?: string
      details?: string
    }

export interface ToastPromiseOptions<T> {
  loading: ReactNode | { title: ReactNode; description?: ReactNode; badge?: string }
  success: ToastPromiseResult | ((value: T) => ToastPromiseResult)
  error: ToastPromiseResult | ((error: unknown) => ToastPromiseResult)
}

interface ToastRichData {
  badge?: string
  meta?: string
  details?: string
  secondaryAction?: ToastAction
  durationMs?: number
}

const DEFAULT_TIMEOUT_MS = 5000

function formatNowTime(): string {
  try {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

export const toastManager = Toast.createToastManager()

function resolveToastTimeout(type: ToastType, duration?: number): number | undefined {
  if (duration !== undefined) {
    return duration
  }
  if (type === 'loading') {
    return 0
  }
  return undefined
}

function buildRichData(type: ToastType, options?: ToastOptions): ToastRichData {
  const showTimestamp = options?.showTimestamp ?? true
  const resolvedMeta = options?.meta ?? (showTimestamp ? formatNowTime() : undefined)
  const resolvedDuration = resolveToastTimeout(type, options?.duration)

  return {
    badge: options?.badge,
    meta: resolvedMeta,
    details: options?.details,
    secondaryAction: options?.secondaryAction,
    durationMs: resolvedDuration,
  }
}

function addToast(type: ToastType, title: ReactNode, options?: ToastOptions): string {
  const data = buildRichData(type, options)

  return toastManager.add({
    id: options?.id,
    title,
    description: options?.description,
    type,
    timeout: data.durationMs,
    priority: type === 'error' ? 'high' : 'low',
    onClose: options?.onClose,
    data,
    actionProps: options?.action
      ? {
          children: options.action.label,
          onClick: options.action.onClick,
        }
      : undefined,
  })
}

function normalizePromiseResult(result: ToastPromiseResult, type: ToastType) {
  if (result && typeof result === 'object' && 'title' in result) {
    return {
      title: result.title,
      description: result.description,
      type,
      timeout: undefined,
      priority: type === 'error' ? ('high' as const) : ('low' as const),
      data: buildRichData(type, {
        badge: result.badge,
        details: result.details,
      }),
    }
  }

  return {
    title: result,
    type,
    timeout: undefined,
    priority: type === 'error' ? ('high' as const) : ('low' as const),
    data: buildRichData(type),
  }
}

export interface ToastApi {
  (title: ReactNode, options?: ToastOptions): string
  success: (title: ReactNode, options?: ToastOptions) => string
  error: (title: ReactNode, options?: ToastOptions) => string
  info: (title: ReactNode, options?: ToastOptions) => string
  warning: (title: ReactNode, options?: ToastOptions) => string
  loading: (title: ReactNode, options?: ToastOptions) => string
  dismiss: (id?: string) => void
  promise: <T>(promise: Promise<T>, options: ToastPromiseOptions<T>) => Promise<T>
}

export const toast: ToastApi = Object.assign(
  (title: ReactNode, options?: ToastOptions) => addToast('default', title, options),
  {
    success: (title: ReactNode, options?: ToastOptions) => addToast('success', title, options),
    error: (title: ReactNode, options?: ToastOptions) => addToast('error', title, options),
    info: (title: ReactNode, options?: ToastOptions) => addToast('info', title, options),
    warning: (title: ReactNode, options?: ToastOptions) => addToast('warning', title, options),
    loading: (title: ReactNode, options?: ToastOptions) => addToast('loading', title, options),
    dismiss: (id?: string) => {
      toastManager.close(id)
    },
    promise: <T,>(promise: Promise<T>, options: ToastPromiseOptions<T>): Promise<T> => {
      const loadingCfg =
        options.loading && typeof options.loading === 'object' && 'title' in options.loading
          ? {
              title: options.loading.title,
              description: options.loading.description,
              type: 'loading' as const,
              timeout: 0,
              data: buildRichData('loading', { badge: options.loading.badge }),
            }
          : {
              title: options.loading,
              type: 'loading' as const,
              timeout: 0,
              data: buildRichData('loading'),
            }

      return toastManager.promise(promise, {
        loading: loadingCfg,
        success: (value) =>
          normalizePromiseResult(
            typeof options.success === 'function' ? options.success(value) : options.success,
            'success',
          ),
        error: (err: unknown) =>
          normalizePromiseResult(
            typeof options.error === 'function' ? options.error(err) : options.error,
            'error',
          ),
      })
    },
  },
)

const POSITION_CLASS: Record<ToastPosition, string> = {
  'top-right': styles.topRight,
  'top-left': styles.topLeft,
  'top-center': styles.topCenter,
  'bottom-right': styles.bottomRight,
  'bottom-left': styles.bottomLeft,
  'bottom-center': styles.bottomCenter,
}

interface ToastVisualTheme {
  surface: string
  glow: string
  iconWrap: string
  badge: string
  progress: string
  action: string
  icon: ReactNode
}

function getToastTheme(type?: string): ToastVisualTheme {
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

function CopyDetailsButton({ details }: { details: string }) {
  const content = useIntlayer('shared-ui-toast')
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  const handleCopy = async () => {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        return
      }
      await navigator.clipboard.writeText(details)
      setCopied(true)
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
      timerRef.current = window.setTimeout(() => {
        setCopied(false)
        timerRef.current = null
      }, 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={copied ? content.copiedDetails.value : content.copyDetails.value}
      title={copied ? content.copiedDetails.value : content.copyDetails.value}
      className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background/80 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {copied ? (
        <CheckIcon className="size-3.5 text-emerald-500" />
      ) : (
        <CopyIcon className="size-3.5" />
      )}
    </button>
  )
}

function ToastList({
  position,
  defaultTimeout,
}: {
  position: ToastPosition
  defaultTimeout: number
}) {
  const { toasts } = Toast.useToastManager()
  const content = useIntlayer('shared-ui-toast')
  const isTop = position.startsWith('top')
  const swipeDirection: ('up' | 'down' | 'left' | 'right')[] = isTop
    ? ['up', 'right']
    : ['down', 'right']

  return (
    <>
      {toasts.map((item) => {
        const theme = getToastTheme(item.type)
        const rich = (item.data as ToastRichData | undefined) ?? {}
        const durationMs = rich.durationMs ?? item.timeout ?? defaultTimeout
        const showProgress = item.type !== 'loading' && durationMs > 0
        const hasActions = Boolean(item.actionProps || rich.secondaryAction)

        return (
          <Toast.Root
            key={item.id}
            toast={item}
            swipeDirection={swipeDirection}
            data-slot="toast"
            data-toast-type={item.type ?? 'default'}
            className={cn(
              styles.toast,
              isTop ? styles.topToast : styles.bottomToast,
              'relative overflow-hidden rounded-xl border p-3.5 shadow-xl shadow-black/10 backdrop-blur-md dark:shadow-black/40',
              theme.surface,
            )}
          >
            {/* Subtle top-left semantic glow */}
            <div
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute inset-0 bg-gradient-to-br opacity-90',
                theme.glow,
              )}
            />

            <Toast.Content className={cn(styles.content, 'relative flex items-start gap-3')}>
              <span
                aria-hidden="true"
                className={cn(
                  'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border',
                  theme.iconWrap,
                )}
              >
                {theme.icon}
              </span>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    {item.title ? (
                      <Toast.Title className="text-sm font-semibold leading-snug tracking-tight">
                        {item.title}
                      </Toast.Title>
                    ) : null}

                    {rich.badge ? (
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full border px-1.5 py-0.25 font-mono text-[10px] font-medium leading-4',
                          theme.badge,
                        )}
                      >
                        {rich.badge}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {rich.meta ? (
                      <span className="text-[11px] tabular-nums text-muted-foreground/80">
                        {rich.meta}
                      </span>
                    ) : null}

                    <Toast.Close
                      aria-label={content.closeLabel.value}
                      className="-mr-1 -mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground/75 transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                      <XIcon className="size-3.5" />
                    </Toast.Close>
                  </div>
                </div>

                {item.description ? (
                  <Toast.Description className="text-xs leading-relaxed text-muted-foreground">
                    {item.description}
                  </Toast.Description>
                ) : null}

                {rich.details ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/50 px-2.5 py-1.5">
                    <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-foreground/85">
                      {rich.details}
                    </code>
                    <CopyDetailsButton details={rich.details} />
                  </div>
                ) : null}

                {hasActions ? (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {item.actionProps ? (
                      <Toast.Action
                        className={cn(
                          'inline-flex h-7 items-center justify-center rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
                          theme.action,
                        )}
                      />
                    ) : null}

                    {rich.secondaryAction ? (
                      <button
                        type="button"
                        onClick={() => {
                          rich.secondaryAction?.onClick()
                          toastManager.close(item.id)
                        }}
                        className="inline-flex h-7 items-center justify-center rounded-md border border-border bg-background/60 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2"
                      >
                        {rich.secondaryAction.label}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </Toast.Content>

            {showProgress ? (
              <div
                aria-hidden="true"
                className={styles.progressTrack}
              >
                <div
                  className={cn(styles.progressBar, theme.progress)}
                  style={{ '--toast-duration': `${durationMs}ms` } as CSSProperties}
                />
              </div>
            ) : null}
          </Toast.Root>
        )
      })}
    </>
  )
}

export interface ToasterProps {
  position?: ToastPosition
  limit?: number
  timeout?: number
}

export function Toaster({
  position = 'top-right',
  limit = 4,
  timeout = DEFAULT_TIMEOUT_MS,
}: ToasterProps) {
  const content = useIntlayer('shared-ui-toast')

  return (
    <Toast.Provider
      toastManager={toastManager}
      limit={limit}
      timeout={timeout}
    >
      <Toast.Portal>
        <Toast.Viewport
          aria-label={content.viewportLabel.value}
          data-slot="toast-viewport"
          className={cn(styles.viewport, POSITION_CLASS[position])}
        >
          <ToastList
            position={position}
            defaultTimeout={timeout}
          />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  )
}
