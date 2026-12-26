import { getIntlayer } from 'intlayer'
import { getBrowserLocale, type AppLocale } from './i18n/locale'
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { ClassValue } from 'clsx'
import { isApiError } from '@/shared/api/errors'
import { getFileValidationErrorMessage } from '@/shared/lib/fileValidationErrorMessages'

export function cn(...inputs: Array<ClassValue>) {
  return twMerge(clsx(inputs))
}

const FILE_SIZE_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const

export function formatFileSize(
  sizeInBytes: number,
  locale: AppLocale = getBrowserLocale(),
): string {
  const safeBytes = Number.isFinite(sizeInBytes) && sizeInBytes > 0 ? sizeInBytes : 0
  let unitIndex = 0
  let value = safeBytes

  while (value >= 1024 && unitIndex < FILE_SIZE_UNITS.length - 1) {
    value /= 1024
    unitIndex += 1
  }

  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: FILE_SIZE_UNITS[unitIndex],
    unitDisplay: 'short',
    maximumFractionDigits: unitIndex === 0 ? 0 : value < 10 ? 1 : 0,
  }).format(value)
}

export function getMessageFromError(
  error: unknown,
  defaultMessage?: string,
  locale: AppLocale = getBrowserLocale(),
): string {
  if (isApiError(error)) {
    const data = error.data

    if (typeof data === 'object' && data !== null) {
      if ('detail' in data) {
        const detail = (data as { detail: unknown }).detail

        if (typeof detail === 'string' && detail.length > 0) {
          return detail
        }

        if (Array.isArray(detail)) {
          const firstDetail = detail[0]
          if (firstDetail && typeof firstDetail === 'object' && 'msg' in firstDetail) {
            return String(firstDetail.msg)
          }
        }
      }

      if ('message' in data) {
        const message = String(data.message)
        const details = (data as { details?: unknown }).details
        const isDetailsObject = details !== null && typeof details === 'object'

        if (isDetailsObject) {
          const code = (details as { code?: unknown }).code
          if (typeof code === 'string') {
            return formatFileValidationError(code, message, details, locale)
          }
        }

        return message
      }
    }
  }

  if (error instanceof Error) {
    return error.message
  }

  return defaultMessage ?? getIntlayer('shared-errors', locale).unknown
}

function formatFileValidationError(
  code: string,
  fallbackMessage: string,
  details: { filename?: unknown; file_role?: unknown },
  locale: AppLocale,
): string {
  const knownCodes = new Set([
    'empty_file',
    'missing_filename',
    'unsupported_extension',
    'broken_structure',
    'invalid_pdf',
    'invalid_docx',
    'invalid_xlsx',
    'missing_header',
    'missing_required_columns',
    'no_data_rows',
    'empty_required_cells',
    'invalid_reference',
  ])

  if (!knownCodes.has(code)) {
    return fallbackMessage
  }

  const localized = getFileValidationErrorMessage(code, fallbackMessage, locale)

  const filename = typeof details.filename === 'string' ? details.filename : null
  if (filename) {
    return `${localized} (${filename})`
  }

  return localized
}

export function downloadFile(blob: Blob, filename = 'file'): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
