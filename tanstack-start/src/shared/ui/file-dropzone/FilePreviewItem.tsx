import { useEffect, useMemo } from 'react'
import { CheckCircle2Icon, FileIcon, FileTextIcon, XIcon } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import { Progress } from '@/shared/ui/progress'
import { getFileExtension, isImageFile } from './file-validation'

export interface FilePreviewItemProps {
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

export function FilePreviewItem({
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
