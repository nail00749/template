import { createIsomorphicFn, createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  APP_LOCALES,
  getBrowserLocale,
  LOCALE_COOKIE_MAX_AGE,
  LOCALE_COOKIE_NAME,
  resolveLocale,
} from './locale'

export const getRequestLocale = createIsomorphicFn()
  .client(async () => getBrowserLocale())
  .server(async () => {
    const { getCookie } = await import('@tanstack/react-start/server')
    return resolveLocale(getCookie(LOCALE_COOKIE_NAME))
  })

export const setRequestLocale = createServerFn({ method: 'POST' })
  .validator(z.enum(APP_LOCALES))
  .handler(async ({ data }) => {
    const [{ getRequestProtocol, setCookie }, { env }] = await Promise.all([
      import('@tanstack/react-start/server'),
      import('@/shared/config/env'),
    ])
    setCookie(LOCALE_COOKIE_NAME, data, {
      path: '/',
      maxAge: LOCALE_COOKIE_MAX_AGE,
      sameSite: 'lax',
      httpOnly: false,
      secure: env.NODE_ENV === 'production' || getRequestProtocol() === 'https',
    })
  })
