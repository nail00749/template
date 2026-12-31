import { describe, expect, it } from 'vitest'
import {
  addDaysToPlainDate,
  dateToPlainDate,
  formatPlainDate,
  getTemporal,
  installTemporalPolyfill,
  parseInstant,
  parsePlainDate,
  plainDateToDate,
} from './index'

describe('temporal utilities and polyfill', () => {
  it('installs and exposes Temporal safely without overwriting native implementation', () => {
    const T = installTemporalPolyfill()
    expect(typeof T.PlainDate.from).toBe('function')
    expect(getTemporal()).toBe((globalThis as { Temporal?: unknown }).Temporal)
  })

  it('parses YYYY-MM-DD strings into exact PlainDate without UTC timezone shift', () => {
    const pd = parsePlainDate('2026-01-01')
    expect(pd).not.toBeNull()
    expect(pd?.year).toBe(2026)
    expect(pd?.month).toBe(1)
    expect(pd?.day).toBe(1)
    expect(pd?.toString()).toBe('2026-01-01')

    const plusWeek = addDaysToPlainDate(pd!, 7)
    expect(plusWeek.toString()).toBe('2026-01-08')
  })

  it('handles Invalid Date and empty inputs safely without throwing', () => {
    expect(parsePlainDate(new Date(Number.NaN))).toBeNull()
    expect(parsePlainDate('')).toBeNull()
    expect(parsePlainDate('not-a-date')).toBeNull()
    expect(parseInstant(new Date(Number.NaN))).toBeNull()
    expect(formatPlainDate(new Date(Number.NaN), 'ru')).toBeNull()
  })

  it('round-trips PlainDate <-> JS Date for DatePicker boundaries', () => {
    const pd = parsePlainDate('2026-12-31')!
    const jsDate = plainDateToDate(pd)
    expect(jsDate.getFullYear()).toBe(2026)
    expect(jsDate.getMonth()).toBe(11)
    expect(jsDate.getDate()).toBe(31)

    const back = dateToPlainDate(jsDate)
    expect(back?.toString()).toBe('2026-12-31')
  })

  it('formats PlainDate in ru and en locales', () => {
    expect(formatPlainDate('2026-01-24', 'ru')).toBe('24.01.2026')
    expect(formatPlainDate('2026-01-24', 'en')).toBe('24/01/2026')
  })
})
