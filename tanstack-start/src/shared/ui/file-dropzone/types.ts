export type FileDropzoneRejectionCode = 'invalid-type' | 'too-large' | 'too-many-files'

export interface FileDropzoneRejection {
  code: FileDropzoneRejectionCode
  file?: File
  message: string
}

export interface FileDropzoneBaseProps {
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
