import type { AuthMeResponse } from '@/shared/api/auth'
import { getAuth } from '@/shared/api/auth'
import { isApiError } from '@/shared/api/errors'
import { mutationOptions, queryOptions } from '@tanstack/react-query'
import { authKeys } from './auth.keys'

export class AuthUnavailableError extends Error {
  readonly phase = 'auth-unavailable'

  constructor(message: string) {
    super(message)
    this.name = 'AuthUnavailableError'
  }
}

export function isNetworkLikeError(error: unknown): boolean {
  return isApiError(error) && (error.isNetworkError || error.status === undefined)
}

export const meQueryOptions = () =>
  queryOptions<AuthMeResponse>({
    queryKey: authKeys.me(),
    queryFn: async () => {
      try {
        return await getAuth().meApiV1AuthMeGet()
      } catch (error) {
        if (!isApiError(error)) {
          throw error
        }
        if (error.status === 401 || error.status === 403) {
          return { user: null }
        }
        if (isNetworkLikeError(error)) {
          throw new AuthUnavailableError('Не удалось связаться с сервером авторизации')
        }
        throw error
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  })

export const logoutMutationOptions = () =>
  mutationOptions({
    mutationFn: async () => {
      return await getAuth().logoutApiV1AuthLogoutPost()
    },
  })
