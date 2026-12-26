import { afterEach, describe, expect, it } from 'vitest'
import { getBrowserLocale, resolveLocale } from './locale'

afterEach(() => {
  document.documentElement.lang = ''
})

describe('locale contract', () => {
  it('accepts only supported locales and uses Russian for absent or invalid values', () => {
    expect(resolveLocale('en')).toBe('en')
    for (const value of [undefined, null, '', 'fr', 'EN', '<script>']) {
      expect(resolveLocale(value)).toBe('ru')
    }
  })

  it('reads the active browser locale from documentElement.lang with Russian fallback', () => {
    document.documentElement.lang = 'en'
    expect(getBrowserLocale()).toBe('en')

    document.documentElement.lang = 'fr'
    expect(getBrowserLocale()).toBe('ru')
  })
})
