import type { PasswordInputProps } from '@/shared/ui/password-input'
import { PasswordInput } from '@/shared/ui/password-input'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/ui/field'
import { useFieldContext } from './form-context'

export interface PasswordFieldFormProps extends Omit<
  PasswordInputProps,
  'id' | 'name' | 'value' | 'onChange' | 'onBlur'
> {
  label?: string
  description?: string
}

export function PasswordFieldForm({ label, description, ...props }: PasswordFieldFormProps) {
  const field = useFieldContext<string>()
  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid

  return (
    <Field data-invalid={isInvalid}>
      {label && <FieldLabel htmlFor={field.name}>{label}</FieldLabel>}

      <PasswordInput
        {...props}
        id={field.name}
        name={field.name}
        value={field.state.value ?? ''}
        onBlur={field.handleBlur}
        onChange={(event) => field.handleChange(event.target.value)}
        aria-invalid={isInvalid}
      />

      {description && <FieldDescription>{description}</FieldDescription>}

      {isInvalid && <FieldError errors={field.state.meta.errors} />}
    </Field>
  )
}
