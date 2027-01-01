import { createIsomorphicFn, createServerFn } from '@tanstack/react-start'
import { Schema } from 'effect'
import {
  APP_LOCALES,
  getBrowserLocale,
  LOCALE_COOKIE_MAX_AGE,
  LOCALE_COOKIE_NAME,
  resolveLocale,
} from './locale'

const localeValidator = Schema.toStandardSchemaV1(Schema.Literals(APP_LOCALES))

export const getRequestLocale = createIsomorphicFn()
  .client(async () => getBrowserLocale())
  .server(async () => {
    const { getCookie } = await import('@tanstack/react-start/server')
    return resolveLocale(getCookie(LOCALE_COOKIE_NAME))
  })

export const setRequestLocale = createServerFn({ method: 'POST' })
  .validator(localeValidator)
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
