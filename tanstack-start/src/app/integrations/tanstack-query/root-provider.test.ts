import { describe, expect, it, vi } from 'vitest'
import { authKeys } from '@/entities/session'
import { ApiError } from '@/shared/api/errors'
import { getContext } from './root-provider'

vi.mock('@/shared/config/env', () => ({
  env: {
    VITE_API_BASE_URL: 'https://api.example.test',
  },
}))

function makeApiError(status: number) {
  return new ApiError({
    message: 'Unauthorized',
    status,
    data: { detail: 'Session expired' },
  })
}

describe('QueryClient root context', () => {
  it('configures default staleTime to avoid redundant refetches', () => {
    const { queryClient } = getContext('ru')
    expect(queryClient.getDefaultOptions().queries?.staleTime).toBe(30_000)
  })

  it('clears cached session and invokes onUnauthorized on 401 client errors', () => {
    const onUnauthorized = vi.fn()
    const { queryClient } = getContext('ru', { onUnauthorized })
    queryClient.setQueryData(authKeys.me(), { user: { id: '1' } })

    const onError = queryClient.getDefaultOptions().mutations?.onError
    expect(onError).toBeTypeOf('function')

    onError?.(makeApiError(401), undefined, undefined, {
      client: queryClient,
      meta: undefined,
      mutationKey: undefined,
    })

    expect(queryClient.getQueryData(authKeys.me())).toEqual({ user: null })
    expect(onUnauthorized).toHaveBeenCalledOnce()
  })
})
