import { Schema } from 'effect'
import { getIntlayer } from 'intlayer'
import type { AppLocale } from './i18n/locale'

const EMAIL_REGEXP = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const ISO_DATE_REGEXP = /^\d{4}-\d{2}-\d{2}$/

export function createRequiredString(locale: AppLocale) {
  return Schema.Trim.pipe(
    Schema.check(
      Schema.isMinLength(1, {
        message: getIntlayer('shared-errors', locale).required,
      }),
    ),
  )
}

export const requiredString = createRequiredString('ru')

export function createFileSchema(locale: AppLocale) {
  return Schema.declare<File>(
    (value): value is File => typeof File !== 'undefined' && value instanceof File,
    {
      message: getIntlayer('shared-errors', locale).invalidFile,
    },
  ).annotate({ identifier: 'File' })
}

export const fileSchema = createFileSchema('ru')

export function createEmailSchema(message = 'Invalid email') {
  return Schema.Trim.pipe(
    Schema.check(Schema.isPattern(EMAIL_REGEXP, { message })),
    Schema.annotate({ format: 'email' }),
  )
}

export function createUrlSchema(message = 'Invalid URL') {
  return Schema.String.pipe(
    Schema.check(
      Schema.makeFilter((value) => {
        try {
          new URL(value)
          return true
        } catch {
          return message
        }
      }),
    ),
    Schema.annotate({ format: 'url' }),
  )
}

export function createIsoDateSchema(message = 'Invalid ISO date (YYYY-MM-DD)') {
  return Schema.String.pipe(
    Schema.check(Schema.isPattern(ISO_DATE_REGEXP, { message })),
    Schema.annotate({ format: 'date' }),
  )
}
