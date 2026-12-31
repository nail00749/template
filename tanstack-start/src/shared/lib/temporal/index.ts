import type { AppLocale } from '@/shared/lib/i18n'
import {
  getTemporal,
  installTemporalPolyfill,
  type Instant,
  type PlainDate,
  type TemporalNamespace,
  type ZonedDateTime,
} from './polyfill'

export {
  getTemporal,
  installTemporalPolyfill,
  type Instant,
  type PlainDate,
  type TemporalNamespace,
  type ZonedDateTime,
}

export type TemporalDateInput = PlainDate | Instant | ZonedDateTime | Date | string | number

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

const INTL_LOCALE: Record<AppLocale, string> = {
  ru: 'ru-RU',
  en: 'en-GB',
}

function isPlainDateInstance(value: unknown): value is PlainDate {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    'year' in (value as object) &&
    'month' in (value as object) &&
    'day' in (value as object) &&
    !('hour' in (value as object)) &&
    typeof (value as { toString?: unknown }).toString === 'function'
  )
}

/**
 * Parses a calendar date (`YYYY-MM-DD`, ISO timestamp, `Date`, `Temporal.PlainDate`, etc.)
 * into a timezone-safe `Temporal.PlainDate` without UTC midnight shift.
 */
export function parsePlainDate(value: unknown): PlainDate | null {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const T = getTemporal()

  if (isPlainDateInstance(value)) {
    return value
  }

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      return null
    }
    return T.PlainDate.from({
      year: value.getFullYear(),
      month: value.getMonth() + 1,
      day: value.getDate(),
    })
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return null
    }
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) {
      return null
    }
    return T.PlainDate.from({
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      day: d.getDate(),
    })
  }

  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) {
      return null
    }
    if (DATE_ONLY_RE.test(trimmed)) {
      try {
        return T.PlainDate.from(trimmed)
      } catch {
        return null
      }
    }
    try {
      const instant = T.Instant.from(trimmed)
      return instant.toZonedDateTimeISO(T.Now.timeZoneId()).toPlainDate()
    } catch {
      const fallback = new Date(trimmed)
      if (Number.isNaN(fallback.getTime())) {
        return null
      }
      return T.PlainDate.from({
        year: fallback.getFullYear(),
        month: fallback.getMonth() + 1,
        day: fallback.getDate(),
      })
    }
  }

  if (
    typeof value === 'object' &&
    'toPlainDate' in value &&
    typeof value.toPlainDate === 'function'
  ) {
    try {
      return (value as { toPlainDate: () => PlainDate }).toPlainDate()
    } catch {
      return null
    }
  }

  return null
}

/**
 * Parses an instant in time (`Date`, ISO timestamp with offset/Z, epoch ms, `Temporal.Instant`).
 */
export function parseInstant(value: unknown): Instant | null {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const T = getTemporal()

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      return null
    }
    return T.Instant.fromEpochMilliseconds(value.getTime())
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return null
    }
    try {
      return T.Instant.fromEpochMilliseconds(Math.trunc(value))
    } catch {
      return null
    }
  }

  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) {
      return null
    }
    try {
      return T.Instant.from(trimmed)
    } catch {
      const d = new Date(trimmed)
      if (Number.isNaN(d.getTime())) {
        return null
      }
      return T.Instant.fromEpochMilliseconds(d.getTime())
    }
  }

  if (typeof value === 'object' && 'epochMilliseconds' in value) {
    const ms = (value as { epochMilliseconds: unknown }).epochMilliseconds
    if (typeof ms === 'number' && Number.isFinite(ms)) {
      return T.Instant.fromEpochMilliseconds(ms)
    }
  }

  return null
}

/**
 * Converts a `Temporal.PlainDate` to a local JS `Date` (for `react-day-picker` boundary).
 */
export function plainDateToDate(plainDate: PlainDate): Date {
  return new Date(plainDate.year, plainDate.month - 1, plainDate.day)
}

/**
 * Converts a JS `Date` (e.g. from `react-day-picker`) into a `Temporal.PlainDate`.
 */
export function dateToPlainDate(date: Date): PlainDate | null {
  return parsePlainDate(date)
}

/**
 * Formats any calendar date input using `Temporal.PlainDate` and `Intl.DateTimeFormat`.
 */
export function formatPlainDate(
  value: unknown,
  locale: AppLocale = 'ru',
  options: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' },
): string | null {
  const plain = parsePlainDate(value)
  if (!plain) {
    return null
  }
  const formatter = new Intl.DateTimeFormat(INTL_LOCALE[locale], options)
  return formatter.format(plainDateToDate(plain))
}

/**
 * Formats an exact timestamp in an explicit timezone (defaults to runtime timezone).
 */
export function formatInstant(
  value: unknown,
  locale: AppLocale = 'ru',
  options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  },
): string | null {
  const instant = parseInstant(value)
  if (!instant) {
    return null
  }
  const formatter = new Intl.DateTimeFormat(INTL_LOCALE[locale], options)
  return formatter.format(new Date(instant.epochMilliseconds))
}

export function todayPlainDate(): PlainDate {
  return getTemporal().Now.plainDateISO()
}

export function addDaysToPlainDate(plainDate: PlainDate, days: number): PlainDate {
  return plainDate.add({ days })
}
