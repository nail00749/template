import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent, MouseEvent } from 'react'
import { CheckCircle2Icon, FileIcon, FileTextIcon, UploadCloudIcon, XIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'

import { useAppLocale } from '@/shared/lib/i18n'
import { cn, formatFileSize } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Progress } from '@/shared/ui/progress'

export type FileDropzoneRejectionCode = 'invalid-type' | 'too-large' | 'too-many-files'

export interface FileDropzoneRejection {
  code: FileDropzoneRejectionCode
  file?: File
  message: string
}

interface FileDropzoneBaseProps {
  id?: string
  name?: string
  accept?: string
  allowedExtensions?: readonly string[]
  allowedMimeTypes?: readonly string[]
  maxSize?: number
  disabled?: boolean
  invalid?: boolean
  uploadProgress?: number | null
  fileProgress?: Readonly<Record<string, number>>
  onCancelUpload?: () => void
  placeholder?: string
  hint?: string
  invalidFileMessage?: string
  maxSizeMessage?: string
  className?: string
  'aria-label'?: string
  'aria-invalid'?: boolean
  onBlur?: () => void
  onReject?: (rejection: FileDropzoneRejection) => void
}

export type FileDropzoneSingleProps = FileDropzoneBaseProps & {
  multiple?: false
  value?: File | null
  onValueChange?: (file: File | null) => void
}

export type FileDropzoneMultipleProps = FileDropzoneBaseProps & {
  multiple: true
  maxFiles?: number
  value?: readonly File[]
  onValueChange?: (files: File[]) => void
}

export type FileDropzoneProps = FileDropzoneSingleProps | FileDropzoneMultipleProps

function getFileExtension(fileName: string): string {
  const dotIndex = fileName.toLowerCase().lastIndexOf('.')
  return dotIndex === -1 ? '' : fileName.slice(dotIndex).toLowerCase()
}

function normalizeExtension(extension: string): string {
  const normalized = extension.trim().toLowerCase()
  if (normalized === '' || normalized.startsWith('.')) {
    return normalized
  }
  return `.${normalized}`
}

function isImageFile(file: File): boolean {
  if (file.type.startsWith('image/')) {
    return true
  }
  const ext = getFileExtension(file.name)
  return ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif', '.svg'].includes(ext)
}

interface FilePreviewItemProps {
  file: File
  formattedSize: string
  removeLabel: string
  uploadingLabel: string
  uploadedLabel: string
  cancelUploadLabel: string
  progress?: number | null
  disabled?: boolean
  onRemove: () => void
  onCancelUpload?: () => void
}

function FilePreviewItem({
  file,
  formattedSize,
  removeLabel,
  uploadingLabel,
  uploadedLabel,
  cancelUploadLabel,
  progress,
  disabled,
  onRemove,
  onCancelUpload,
}: FilePreviewItemProps) {
  const showImage = isImageFile(file)
  const previewUrl = useMemo(() => {
    if (!showImage || typeof URL.createObjectURL !== 'function') {
      return null
    }
    return URL.createObjectURL(file)
  }, [file, showImage])

  useEffect(() => {
    return () => {
      if (previewUrl && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const extension = getFileExtension(file.name)
  const isDocument = ['.pdf', '.doc', '.docx', '.pptx', '.ppt', '.txt', '.md'].includes(extension)
  const PreviewIcon = isDocument ? FileTextIcon : FileIcon
  const hasProgress = typeof progress === 'number' && Number.isFinite(progress)
  const clampedPercent = hasProgress ? Math.min(100, Math.max(0, Math.round(progress))) : null
  const isUploading = clampedPercent !== null && clampedPercent < 100
  const isComplete = clampedPercent !== null && clampedPercent >= 100

  return (
    <div
      data-slot="file-dropzone-item"
      className="tab-panel-animate flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-card px-3 py-2.5 shadow-xs"
    >
      <div className="flex min-w-0 items-center gap-3">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={file.name}
            className="size-10 shrink-0 rounded-md object-cover outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10"
          />
        ) : (
          <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <PreviewIcon className="size-4" />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">{file.name}</p>
          <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
            <span>{formattedSize}</span>
            {isUploading && (
              <span className="font-medium text-primary">
                {uploadingLabel} {clampedPercent}%
              </span>
            )}
            {isComplete && (
              <span className="inline-flex items-center gap-1 font-medium text-success">
                <CheckCircle2Icon className="size-3.5" />
                {uploadedLabel}
              </span>
            )}
          </div>
        </div>

        {isUploading && onCancelUpload ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={cancelUploadLabel}
            onClick={onCancelUpload}
          >
            <XIcon />
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={disabled || isUploading}
            aria-label={removeLabel}
            onClick={onRemove}
          >
            <XIcon />
          </Button>
        )}
      </div>

      {clampedPercent !== null && (
        <Progress
          value={clampedPercent}
          aria-label={uploadingLabel}
          className="h-1.5"
        />
      )}
    </div>
  )
}

export function FileDropzone(props: FileDropzoneProps) {
  const {
    id,
    name,
    accept,
    allowedExtensions,
    allowedMimeTypes,
    maxSize,
    disabled: disabledProp = false,
    invalid,
    uploadProgress,
    fileProgress,
    onCancelUpload,
    placeholder,
    hint,
    invalidFileMessage,
    maxSizeMessage,
    className,
    'aria-label': ariaLabel,
    'aria-invalid': ariaInvalid,
    onBlur,
    onReject,
  } = props

  const { locale } = useAppLocale()
  const content = useIntlayer('shared-ui-file-dropzone')
  const generatedId = useId()
  const inputId = id ?? generatedId
  const inputRef = useRef<HTMLInputElement>(null)
  const dragDepthRef = useRef(0)
  const [isDragging, setIsDragging] = useState(false)

  const isUploadingAny =
    (typeof uploadProgress === 'number' && uploadProgress >= 0 && uploadProgress < 100) ||
    Boolean(fileProgress && Object.values(fileProgress).some((value) => value >= 0 && value < 100))
  const disabled = disabledProp || isUploadingAny
  const isMultiple = props.multiple === true
  const isInvalid = Boolean(invalid || ariaInvalid)
  const files: readonly File[] = isMultiple ? (props.value ?? []) : props.value ? [props.value] : []

  const formatHint = useMemo(() => {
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
      parts.push(content.maxSizeHint.value.replace('{{maxSize}}', formatFileSize(maxSize, locale)))
    }
    return parts.length > 0 ? parts.join(' · ') : undefined
  }, [hint, allowedExtensions, maxSize, content.maxSizeHint.value, locale])

  const validateFile = (file: File): FileDropzoneRejection | null => {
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
        message: invalidFileMessage ?? content.invalidType.value,
      }
    }

    if (maxSize !== undefined && file.size > maxSize) {
      const formattedMax = formatFileSize(maxSize, locale)
      return {
        code: 'too-large',
        file,
        message: maxSizeMessage ?? content.tooLarge.value.replace('{{maxSize}}', formattedMax),
      }
    }

    return null
  }

  const processIncomingFiles = (incoming: File[]) => {
    if (disabled) {
      return
    }

    if (!isMultiple) {
      const file = incoming[0] ?? null
      if (!file) {
        props.onValueChange?.(null)
        return
      }
      const rejection = validateFile(file)
      if (rejection) {
        onReject?.(rejection)
        if (inputRef.current) {
          inputRef.current.value = ''
        }
        props.onValueChange?.(null)
        return
      }
      props.onValueChange?.(file)
      return
    }

    const validFiles: File[] = []
    for (const file of incoming) {
      const rejection = validateFile(file)
      if (rejection) {
        onReject?.(rejection)
      } else {
        validFiles.push(file)
      }
    }

    if (validFiles.length === 0) {
      return
    }

    const combined = [...files, ...validFiles]
    if (props.maxFiles !== undefined && combined.length > props.maxFiles) {
      onReject?.({
        code: 'too-many-files',
        message: content.tooManyFiles.value.replace('{{maxFiles}}', String(props.maxFiles)),
      })
      props.onValueChange?.(combined.slice(0, props.maxFiles))
      return
    }

    props.onValueChange?.(combined)
  }

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files
    const incoming = fileList ? Array.from(fileList) : []
    processIncomingFiles(incoming)
  }

  const handleInputClick = (event: MouseEvent<HTMLInputElement>) => {
    event.currentTarget.value = ''
  }

  const handleDragEnter = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (disabled) {
      return
    }
    dragDepthRef.current += 1
    setIsDragging(true)
  }

  const handleDragOver = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (!disabled) {
      event.dataTransfer.dropEffect = 'copy'
    }
  }

  const handleDragLeave = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (disabled) {
      return
    }
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) {
      setIsDragging(false)
    }
  }

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    event.stopPropagation()
    dragDepthRef.current = 0
    setIsDragging(false)
    if (disabled) {
      return
    }
    const dropped = Array.from(event.dataTransfer.files)
    if (dropped.length > 0) {
      processIncomingFiles(dropped)
    }
  }

  const handleRemoveFile = (index: number) => {
    if (inputRef.current) {
      inputRef.current.value = ''
    }
    if (!isMultiple) {
      props.onValueChange?.(null)
    } else {
      const nextFiles = files.filter((_, i) => i !== index)
      props.onValueChange?.(nextFiles)
    }
    onBlur?.()
  }

  const idleTitle = placeholder ?? (isMultiple ? content.titleMultiple.value : content.title.value)
  const activeTitle = isMultiple ? content.dropActiveMultiple.value : content.dropActive.value

  return (
    <div
      data-slot="file-dropzone-root"
      className={cn('flex w-full min-w-0 flex-col gap-2.5', className)}
    >
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- drag-and-drop handlers on file input label */}
      <label
        htmlFor={inputId}
        data-slot="file-dropzone"
        data-dragging={isDragging || undefined}
        data-invalid={isInvalid || undefined}
        data-disabled={disabled || undefined}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'group/dropzone relative flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-input/70 bg-muted/20 px-4 py-6 text-center transition-[border-color,background-color,box-shadow,scale] duration-200 ease-out outline-none',
          'hover:border-foreground/35 hover:bg-muted/40 has-[:focus-visible]:border-ring has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
          'data-dragging:scale-[1.01] data-dragging:border-primary data-dragging:bg-primary/5 data-dragging:ring-[3px] data-dragging:ring-primary/15',
          'data-invalid:border-destructive data-invalid:bg-destructive/5 has-[:focus-visible]:data-invalid:ring-destructive/20 dark:has-[:focus-visible]:data-invalid:ring-destructive/40',
          'data-disabled:pointer-events-none data-disabled:opacity-50',
          files.length > 0 && 'py-4',
        )}
      >
        <input
          ref={inputRef}
          id={inputId}
          name={name}
          type="file"
          accept={accept}
          multiple={isMultiple}
          disabled={disabled}
          aria-label={ariaLabel ?? content.choose.value}
          aria-invalid={isInvalid || undefined}
          className="sr-only"
          onClick={handleInputClick}
          onChange={handleInputChange}
          onBlur={onBlur}
        />

        <div
          aria-hidden="true"
          className={cn(
            'flex size-10 items-center justify-center rounded-full bg-background text-muted-foreground shadow-xs ring-1 ring-border transition-[transform,color,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
            'group-hover/dropzone:-translate-y-0.5 group-hover/dropzone:text-foreground',
            'group-data-dragging/dropzone:-translate-y-1 group-data-dragging/dropzone:scale-105 group-data-dragging/dropzone:bg-primary group-data-dragging/dropzone:text-primary-foreground group-data-dragging/dropzone:ring-primary',
          )}
        >
          <UploadCloudIcon className="size-5" />
        </div>

        <div className="space-y-0.5">
          <p className="text-sm font-medium text-foreground">
            {isDragging ? activeTitle : idleTitle}
          </p>
          {formatHint && <p className="text-xs text-muted-foreground">{formatHint}</p>}
        </div>

        {files.length > 0 && (
          <span className="mt-0.5 text-xs font-medium text-primary underline-offset-4 group-hover/dropzone:underline">
            {isMultiple ? content.addMore : content.replace}
          </span>
        )}
      </label>

      {files.length > 0 && (
        <div
          data-slot="file-dropzone-list"
          className="flex flex-col gap-2"
        >
          {files.map((file, index) => (
            <FilePreviewItem
              key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
              file={file}
              formattedSize={formatFileSize(file.size, locale)}
              removeLabel={content.remove.value.replace('{{name}}', file.name)}
              uploadingLabel={content.uploading.value}
              uploadedLabel={content.uploaded.value}
              cancelUploadLabel={content.cancelUpload.value}
              progress={fileProgress?.[file.name] ?? uploadProgress}
              disabled={disabledProp}
              onRemove={() => handleRemoveFile(index)}
              onCancelUpload={onCancelUpload}
            />
          ))}
        </div>
      )}
    </div>
  )
}
