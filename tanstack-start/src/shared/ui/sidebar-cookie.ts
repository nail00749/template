import { createServerFn } from '@tanstack/react-start'
import { Schema } from 'effect'

export const SIDEBAR_COOKIE_NAME = 'sidebar_state'
export const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7

const sidebarOpenValidator = Schema.toStandardSchemaV1(Schema.Boolean)

export function resolveSidebarState(value: unknown): boolean {
  if (value === 'false' || value === false) {
    return false
  }
  return true
}

export const getSidebarOpen = createServerFn({ method: 'GET' }).handler(async () => {
  const { getCookie } = await import('@tanstack/react-start/server')
  return resolveSidebarState(getCookie(SIDEBAR_COOKIE_NAME))
})

export const setSidebarOpen = createServerFn({ method: 'POST' })
  .validator(sidebarOpenValidator)
  .handler(async ({ data }) => {
    const { getRequestProtocol, setCookie } = await import('@tanstack/react-start/server')
    setCookie(SIDEBAR_COOKIE_NAME, String(data), {
      path: '/',
      maxAge: SIDEBAR_COOKIE_MAX_AGE,
      sameSite: 'lax',
      secure: getRequestProtocol() === 'https',
    })
  })
