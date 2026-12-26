import type { DateRange } from '@/shared/ui/date-range-picker'
import { DateRangePicker } from '@/shared/ui/date-range-picker'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/ui/field'
import { useFieldContext } from './form-context'

export interface DateRangePickerFormProps {
  label?: string
  description?: string
  placeholder?: string
  disabled?: boolean
}

export function DateRangePickerForm({
  label,
  description,
  placeholder,
  disabled,
}: DateRangePickerFormProps) {
  const field = useFieldContext<DateRange | undefined>()
  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid

  return (
    <Field data-invalid={isInvalid}>
      {label && <FieldLabel htmlFor={field.name}>{label}</FieldLabel>}

      <DateRangePicker
        id={field.name}
        name={field.name}
        value={field.state.value}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={isInvalid}
        onChange={(range) => field.handleChange(range)}
        onBlur={field.handleBlur}
      />

      {description && <FieldDescription>{description}</FieldDescription>}

      {isInvalid && <FieldError errors={field.state.meta.errors} />}
    </Field>
  )
}
