import type { ReactNode } from 'react'
import { Toast } from '@base-ui/react/toast'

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

export interface ToastRichData {
  badge?: string
  meta?: string
  details?: string
  secondaryAction?: ToastAction
  durationMs?: number
}

export const DEFAULT_TIMEOUT_MS = 5000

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
    promise: <T>(promise: Promise<T>, options: ToastPromiseOptions<T>): Promise<T> => {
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
