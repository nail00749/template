import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from '@/shared/ui/field'
import { Switch } from '@/shared/ui/switch'
import { useFieldContext } from './form-context'

export interface SwitchFormProps {
  label: string
  description?: string
  disabled?: boolean
  size?: 'sm' | 'default'
}

export function SwitchForm({ label, description, disabled, size }: SwitchFormProps) {
  const field = useFieldContext<boolean>()
  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid

  return (
    <Field
      orientation="horizontal"
      data-invalid={isInvalid}
      data-disabled={disabled || undefined}
    >
      <FieldContent>
        <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
        {description && <FieldDescription>{description}</FieldDescription>}
        {isInvalid && <FieldError errors={field.state.meta.errors} />}
      </FieldContent>

      <Switch
        id={field.name}
        name={field.name}
        size={size}
        disabled={disabled}
        checked={Boolean(field.state.value)}
        aria-invalid={isInvalid}
        onCheckedChange={(checked) => {
          field.handleChange(checked)
          field.handleBlur()
        }}
      />
    </Field>
  )
}
