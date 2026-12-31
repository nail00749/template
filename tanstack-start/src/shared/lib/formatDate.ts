import { format } from 'date-fns'
import { ru, enUS } from 'date-fns/locale'
import type { FormatOptions } from 'date-fns'
import type { AppLocale } from '@/shared/lib/i18n'
import { parsePlainDate, plainDateToDate, type PlainDate } from '@/shared/lib/temporal'

const DEFAULT_FORMAT = 'd MMMM yyyy'
const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/
const dateLocales = { ru, en: enUS }

function toValidDate(input: Date | PlainDate | string | number): Date | null {
  if (typeof input === 'string' && DATE_ONLY_RE.test(input.trim())) {
    const plain = parsePlainDate(input)
    return plain ? plainDateToDate(plain) : null
  }
  if (
    input &&
    typeof input === 'object' &&
    !(input instanceof Date) &&
    'year' in input &&
    'month' in input &&
    'day' in input
  ) {
    return plainDateToDate(input)
  }
  const dateObj = input instanceof Date ? input : new Date(input)
  return Number.isNaN(dateObj.getTime()) ? null : dateObj
}

export function formatDate(
  date: Date | PlainDate | string | number,
  formatString: string = DEFAULT_FORMAT,
  options?: Omit<FormatOptions, 'locale'>,
  locale: AppLocale = 'ru',
): string {
  const dateObj = toValidDate(date)
  if (!dateObj) {
    return ''
  }

  return format(dateObj, formatString, {
    locale: dateLocales[locale],
    ...options,
  })
}

export const DATE_FORMATS = {
  FULL_DATE: 'd MMMM yyyy',
  SHORT_DATE: 'dd.MM.yyyy',
  DATE_TIME: 'dd.MM.yyyy HH:mm',
  ABBREVIATED: 'd MMM yyyy',
  MONTH_YEAR: 'LLLL yyyy',
} as const
