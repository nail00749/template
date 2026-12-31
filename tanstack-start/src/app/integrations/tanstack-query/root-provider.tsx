import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { toast } from '@/shared/ui/toast'
import { authKeys } from '@/entities/session'
import { isAbortError, isApiError } from '@/shared/api/errors'
import { getRetryDelay, shouldRetryQuery } from './query-retry'
import { getBrowserLocale, type AppLocale } from '@/shared/lib/i18n'
import { getMessageFromError } from '@/shared/lib/utils'

const DEFAULT_STALE_TIME_MS = 30_000

export interface QueryContextOptions {
  onUnauthorized?: () => void
}

function isUnauthorizedError(error: unknown): boolean {
  return isApiError(error) && error.status === 401
}

function showErrorToast(
  error: unknown,
  meta: { disableToast?: boolean } | undefined,
  locale: AppLocale,
) {
  if (meta?.disableToast || isAbortError(error)) {
    return
  }

  toast.error(
    getMessageFromError(
      error,
      undefined,
      typeof document === 'undefined' ? locale : getBrowserLocale(),
    ),
  )
}

export function getContext(locale: AppLocale = 'ru', options?: QueryContextOptions) {
  let isHandlingUnauthorized = false

  const queryClient = new QueryClient({
    defaultOptions: {
      mutations: {
        retry: false,
        onError: (error: unknown, _v, _r, context) => {
          if (handleUnauthorized(error)) {
            return
          }
          showErrorToast(error, context.meta, locale)
        },
      },
      queries: {
        staleTime: DEFAULT_STALE_TIME_MS,
        retry: shouldRetryQuery,
        retryDelay: getRetryDelay,
        throwOnError: (error: unknown, query) => {
          if (handleUnauthorized(error)) {
            return false
          }
          showErrorToast(error, query.meta, locale)
          return false
        },
      },
    },
  })

  function handleUnauthorized(error: unknown): boolean {
    if (typeof window === 'undefined' || !isUnauthorizedError(error)) {
      return false
    }

    queryClient.setQueryData(authKeys.me(), { user: null })

    if (!isHandlingUnauthorized && window.location.pathname !== '/login') {
      isHandlingUnauthorized = true
      options?.onUnauthorized?.()
      queueMicrotask(() => {
        isHandlingUnauthorized = false
      })
    }

    return true
  }

  return {
    queryClient,
  }
}

export function Provider({
  children,
  queryClient,
}: {
  children: React.ReactNode
  queryClient: QueryClient
}) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
