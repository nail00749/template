import { toast } from '@/shared/ui/toast'
import { useIntlayer } from 'react-intlayer'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/ui/field'
import { FileDropzone } from '@/shared/ui/file-dropzone'
import { useFieldContext } from './form-context'

export interface FileFieldFormProps {
  label?: string
  description?: string
  accept?: string
  allowedExtensions?: readonly string[]
  allowedMimeTypes?: readonly string[]
  maxSize?: number
  invalidFileMessage?: string
  maxSizeMessage?: string
  placeholder?: string
  disabled?: boolean
  uploadProgress?: number | null
  onCancelUpload?: () => void
}

export function FileFieldForm({
  label,
  description,
  accept,
  allowedExtensions,
  allowedMimeTypes,
  maxSize,
  invalidFileMessage,
  maxSizeMessage,
  placeholder,
  disabled,
  uploadProgress,
  onCancelUpload,
}: FileFieldFormProps) {
  const content = useIntlayer('shared-ui-file-field')
  const field = useFieldContext<File | null>()
  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid

  return (
    <Field data-invalid={isInvalid}>
      {label && <FieldLabel htmlFor={field.name}>{label}</FieldLabel>}

      <FileDropzone
        id={field.name}
        name={field.name}
        value={field.state.value}
        accept={accept}
        allowedExtensions={allowedExtensions}
        allowedMimeTypes={allowedMimeTypes}
        maxSize={maxSize}
        disabled={disabled}
        invalid={isInvalid}
        uploadProgress={uploadProgress}
        onCancelUpload={onCancelUpload}
        aria-label={label ?? content.choose.value}
        aria-invalid={isInvalid}
        placeholder={placeholder}
        invalidFileMessage={invalidFileMessage ?? content.invalid.value}
        maxSizeMessage={maxSizeMessage}
        onValueChange={(file) => field.handleChange(file)}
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
