import { toast } from '@/shared/ui/toast'
import { useIntlayer } from 'react-intlayer'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/ui/field'
import { FileDropzone } from '@/shared/ui/file-dropzone'
import { useFieldContext } from './form-context'

export interface MultiFileFieldFormProps {
  label?: string
  description?: string
  accept?: string
  allowedExtensions?: readonly string[]
  allowedMimeTypes?: readonly string[]
  maxFiles?: number
  maxSize?: number
  invalidFileMessage?: string
  maxSizeMessage?: string
  placeholder?: string
  disabled?: boolean
  uploadProgress?: number | null
  fileProgress?: Readonly<Record<string, number>>
  onCancelUpload?: () => void
}

export function MultiFileFieldForm({
  label,
  description,
  accept,
  allowedExtensions,
  allowedMimeTypes,
  maxFiles,
  maxSize,
  invalidFileMessage,
  maxSizeMessage,
  placeholder,
  disabled,
  uploadProgress,
  fileProgress,
  onCancelUpload,
}: MultiFileFieldFormProps) {
  const content = useIntlayer('shared-ui-file-field')
  const field = useFieldContext<File[]>()
  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid

  return (
    <Field data-invalid={isInvalid}>
      {label && <FieldLabel htmlFor={field.name}>{label}</FieldLabel>}

      <FileDropzone
        multiple
        id={field.name}
        name={field.name}
        value={field.state.value ?? []}
        accept={accept}
        allowedExtensions={allowedExtensions}
        allowedMimeTypes={allowedMimeTypes}
        maxFiles={maxFiles}
        maxSize={maxSize}
        disabled={disabled}
        invalid={isInvalid}
        uploadProgress={uploadProgress}
        fileProgress={fileProgress}
        onCancelUpload={onCancelUpload}
        aria-label={label ?? content.choose.value}
        aria-invalid={isInvalid}
        placeholder={placeholder}
        invalidFileMessage={invalidFileMessage ?? content.invalid.value}
        maxSizeMessage={maxSizeMessage}
        onValueChange={(files) => field.handleChange(files)}
        onBlur={field.handleBlur}
        onReject={(rejection) => {
          toast.error(rejection.message)
        }}
      />

      {description && <FieldDescription>{description}</FieldDescription>}

      {isInvalid && <FieldError errors={field.state.meta.errors} />}
    </Field>
  )
}
