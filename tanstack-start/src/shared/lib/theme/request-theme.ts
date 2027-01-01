import { createIsomorphicFn, createServerFn } from '@tanstack/react-start'
import { Schema } from 'effect'
import {
  APP_THEMES,
  getBrowserThemePreference,
  resolveThemePreference,
  THEME_COOKIE_MAX_AGE,
  THEME_COOKIE_NAME,
} from './theme'

const themeValidator = Schema.toStandardSchemaV1(Schema.Literals(APP_THEMES))

export const getRequestTheme = createIsomorphicFn()
  .client(async () => getBrowserThemePreference())
  .server(async () => {
    const { getCookie } = await import('@tanstack/react-start/server')
    return resolveThemePreference(getCookie(THEME_COOKIE_NAME))
  })

export const setRequestTheme = createServerFn({ method: 'POST' })
  .validator(themeValidator)
  .handler(async ({ data }) => {
    const { getRequestProtocol, setCookie } = await import('@tanstack/react-start/server')
    setCookie(THEME_COOKIE_NAME, data, {
      path: '/',
      maxAge: THEME_COOKIE_MAX_AGE,
      sameSite: 'lax',
      httpOnly: true,
      secure: getRequestProtocol() === 'https',
    })
  })
