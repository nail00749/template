export const APP_LOCALES = ['ru', 'en'] as const
export type AppLocale = (typeof APP_LOCALES)[number]
export const DEFAULT_LOCALE: AppLocale = 'ru'
export const LOCALE_COOKIE_NAME = 'APP_LOCALE'
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

export function isAppLocale(value: unknown): value is AppLocale {
  return value === 'ru' || value === 'en'
}

export function resolveLocale(value: unknown): AppLocale {
  return isAppLocale(value) ? value : DEFAULT_LOCALE
}

export function getBrowserLocale(): AppLocale {
  if (typeof document === 'undefined') {
    return DEFAULT_LOCALE
  }
  return resolveLocale(document.documentElement.lang)
}
