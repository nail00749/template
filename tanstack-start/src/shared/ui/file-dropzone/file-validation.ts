import { formatFileSize } from '@/shared/lib/utils'
import type { FileDropzoneRejection } from './types'

export function getFileExtension(fileName: string): string {
  const dotIndex = fileName.toLowerCase().lastIndexOf('.')
  return dotIndex === -1 ? '' : fileName.slice(dotIndex).toLowerCase()
}

export function normalizeExtension(extension: string): string {
  const normalized = extension.trim().toLowerCase()
  if (normalized === '' || normalized.startsWith('.')) {
    return normalized
  }
  return `.${normalized}`
}

export function isImageFile(file: File): boolean {
  if (file.type.startsWith('image/')) {
    return true
  }
  const ext = getFileExtension(file.name)
  return ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif', '.svg'].includes(ext)
}

export function formatDropzoneHint(params: {
  hint?: string
  allowedExtensions?: readonly string[]
  maxSize?: number
  maxSizeHintTemplate: string
  locale: Parameters<typeof formatFileSize>[1]
}): string | undefined {
  const { hint, allowedExtensions, maxSize, maxSizeHintTemplate, locale } = params
  if (hint) {
    return hint
  }
  const parts: string[] = []
  if (allowedExtensions && allowedExtensions.length > 0) {
    parts.push(
      allowedExtensions
        .map((ext) => normalizeExtension(ext).replace(/^\./, '').toUpperCase())
        .join(', '),
    )
  }
  if (maxSize !== undefined) {
    parts.push(maxSizeHintTemplate.replace('{{maxSize}}', formatFileSize(maxSize, locale)))
  }
  return parts.length > 0 ? parts.join(' · ') : undefined
}

export function validateDropzoneFile(params: {
  file: File
  allowedExtensions?: readonly string[]
  allowedMimeTypes?: readonly string[]
  maxSize?: number
  invalidFileMessage: string
  tooLargeTemplate: string
  maxSizeMessage?: string
  locale: Parameters<typeof formatFileSize>[1]
}): FileDropzoneRejection | null {
  const {
    file,
    allowedExtensions,
    allowedMimeTypes,
    maxSize,
    invalidFileMessage,
    tooLargeTemplate,
    maxSizeMessage,
    locale,
  } = params
  const extension = getFileExtension(file.name)
  const mime = file.type?.toLowerCase() ?? ''

  const extensionOk =
    allowedExtensions === undefined ||
    allowedExtensions.some((allowed) => normalizeExtension(allowed) === extension)
  const mimeOk =
    allowedMimeTypes === undefined ||
    mime === '' ||
    allowedMimeTypes.some((allowed) => allowed.trim().toLowerCase() === mime)

  if (!extensionOk || !mimeOk) {
    return {
      code: 'invalid-type',
      file,
      message: invalidFileMessage,
    }
  }

  if (maxSize !== undefined && file.size > maxSize) {
    const formattedMax = formatFileSize(maxSize, locale)
    return {
      code: 'too-large',
      file,
      message: maxSizeMessage ?? tooLargeTemplate.replace('{{maxSize}}', formattedMax),
    }
  }

  return null
}
