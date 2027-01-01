import { useId, useMemo, useRef } from 'react'
import type { ChangeEvent, MouseEvent } from 'react'
import { UploadCloudIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'

import { useAppLocale } from '@/shared/lib/i18n'
import { cn, formatFileSize } from '@/shared/lib/utils'
import { FilePreviewItem } from './file-dropzone/FilePreviewItem'
import { formatDropzoneHint, validateDropzoneFile } from './file-dropzone/file-validation'
import { useDropzoneDrag } from './file-dropzone/use-dropzone-drag'
import type {
  FileDropzoneMultipleProps,
  FileDropzoneProps,
  FileDropzoneRejection,
  FileDropzoneRejectionCode,
  FileDropzoneSingleProps,
} from './file-dropzone/types'

export type {
  FileDropzoneMultipleProps,
  FileDropzoneProps,
  FileDropzoneRejection,
  FileDropzoneRejectionCode,
  FileDropzoneSingleProps,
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

  const isUploadingAny =
    (typeof uploadProgress === 'number' && uploadProgress >= 0 && uploadProgress < 100) ||
    Boolean(fileProgress && Object.values(fileProgress).some((value) => value >= 0 && value < 100))
  const disabled = disabledProp || isUploadingAny
  const isMultiple = props.multiple === true
  const isInvalid = Boolean(invalid || ariaInvalid)
  const files: readonly File[] = isMultiple ? (props.value ?? []) : props.value ? [props.value] : []

  const formatHint = useMemo(
    () =>
      formatDropzoneHint({
        hint,
        allowedExtensions,
        maxSize,
        maxSizeHintTemplate: content.maxSizeHint.value,
        locale,
      }),
    [hint, allowedExtensions, maxSize, content.maxSizeHint.value, locale],
  )

  const validateFile = (file: File) =>
    validateDropzoneFile({
      file,
      allowedExtensions,
      allowedMimeTypes,
      maxSize,
      invalidFileMessage: invalidFileMessage ?? content.invalidType.value,
      tooLargeTemplate: content.tooLarge.value,
      maxSizeMessage,
      locale,
    })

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

  const { isDragging, handleDragEnter, handleDragOver, handleDragLeave, handleDrop } =
    useDropzoneDrag(disabled, processIncomingFiles)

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
