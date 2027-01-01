import type { DateRange } from 'react-day-picker'
import { dateToPlainDate } from '@/shared/lib/temporal'
import { DatePicker } from '@/shared/ui/date-picker'
import { DateRangePicker } from '@/shared/ui/date-range-picker'
import { FileDropzone } from '@/shared/ui/file-dropzone'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
} from '@/shared/ui/number-field'
import { PasswordInput } from '@/shared/ui/password-input'
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { Slider } from '@/shared/ui/slider'
import { Switch } from '@/shared/ui/switch'
import { TagsInput } from '@/shared/ui/tags-input'
import { Textarea } from '@/shared/ui/textarea'
import { parseSafeDate, type ResolvedCrudField } from '../schema-introspect'
import { NumberListField } from './NumberListField'

export interface ScalarFieldRendererProps {
  field: ResolvedCrudField
  value: unknown
  pathKey: string
  hasError: boolean
  onChange: (nextValue: unknown) => void
}

export function ScalarFieldRenderer({
  field,
  value,
  pathKey,
  hasError,
  onChange,
}: ScalarFieldRendererProps) {
  const fieldId = pathKey

  switch (field.widget) {
    case 'textarea':
      return (
        <Textarea
          id={fieldId}
          value={typeof value === 'string' ? value : ''}
          placeholder={field.placeholder}
          aria-invalid={hasError || undefined}
          onChange={(event) => onChange(event.target.value)}
          rows={3}
        />
      )

    case 'password':
      return (
        <PasswordInput
          id={fieldId}
          value={typeof value === 'string' ? value : ''}
          placeholder={field.placeholder}
          aria-invalid={hasError || undefined}
          onChange={(event) => onChange(event.target.value)}
        />
      )

    case 'number':
      return (
        <NumberField
          id={fieldId}
          value={typeof value === 'number' ? value : null}
          min={field.min}
          max={field.max}
          step={field.step ?? (field.isInteger ? 1 : 0.1)}
          format={field.numberFormat}
          onValueChange={(next) => {
            if (next === null) {
              onChange(null)
              return
            }
            onChange(field.isInteger ? Math.round(next) : next)
          }}
        >
          <NumberFieldGroup>
            <NumberFieldDecrement />
            <NumberFieldInput aria-label={field.label} />
            <NumberFieldIncrement />
          </NumberFieldGroup>
        </NumberField>
      )

    case 'slider': {
      const min = field.min ?? 0
      const max = field.max ?? 100
      const step = field.step ?? 1
      const current = typeof value === 'number' ? value : min
      return (
        <div className="flex items-center gap-3 pt-1">
          <Slider
            value={[current]}
            min={min}
            max={max}
            step={step}
            onValueChange={(next) => {
              const raw = typeof next === 'number' ? next : (next[0] ?? min)
              onChange(field.isInteger ? Math.round(raw) : raw)
            }}
          />
          <span className="w-12 shrink-0 text-right font-mono text-xs font-medium tabular-nums">
            {current}
          </span>
        </div>
      )
    }

    case 'switch':
      return (
        <div className="flex h-9 items-center">
          <Switch
            id={fieldId}
            checked={Boolean(value)}
            onCheckedChange={(checked) => onChange(Boolean(checked))}
            aria-label={field.label}
          />
        </div>
      )

    case 'select': {
      const options = field.options ?? []
      const selected = typeof value === 'string' ? value : ''
      const selectedLabel = options.find((opt) => opt.value === selected)?.label
      return (
        <Select
          value={selected}
          onValueChange={(next) => {
            if (typeof next === 'string') {
              onChange(next)
            }
          }}
        >
          <SelectTrigger
            id={fieldId}
            aria-invalid={hasError || undefined}
            className="w-full"
          >
            <SelectValue placeholder={field.placeholder}>{selectedLabel}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {options.map((opt) => (
              <SelectItem
                key={opt.value}
                value={opt.value}
              >
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )
    }

    case 'radio': {
      const options = field.options ?? []
      const selected = typeof value === 'string' ? value : ''
      return (
        <RadioGroup
          value={selected}
          onValueChange={(next) => {
            if (typeof next === 'string') {
              onChange(next)
            }
          }}
          className="flex flex-wrap gap-4 pt-1"
        >
          {options.map((opt) => {
            const radioId = `${fieldId}-${opt.value}`
            return (
              <div
                key={opt.value}
                className="flex items-center gap-2"
              >
                <RadioGroupItem
                  id={radioId}
                  value={opt.value}
                />
                <Label
                  htmlFor={radioId}
                  className="cursor-pointer text-sm font-normal"
                >
                  {opt.label}
                </Label>
              </div>
            )
          })}
        </RadioGroup>
      )
    }

    case 'tags':
      return (
        <TagsInput
          id={fieldId}
          value={Array.isArray(value) ? (value as string[]) : []}
          onChange={(next) => onChange(next)}
          suggestions={field.suggestions}
          allowCustom={field.allowCustom ?? true}
          placeholder={field.placeholder}
        />
      )

    case 'number-list':
      return (
        <NumberListField
          field={field}
          value={value}
          onChange={(next) => onChange(next)}
        />
      )

    case 'date':
      return (
        <DatePicker
          value={parseSafeDate(value)}
          onChange={(next) => {
            if (field.isIsoDateString) {
              onChange(next ? (dateToPlainDate(next)?.toString() ?? '') : undefined)
              return
            }
            onChange(next)
          }}
          placeholder={field.placeholder}
        />
      )

    case 'date-range':
      return (
        <DateRangePicker
          id={fieldId}
          value={value && typeof value === 'object' ? (value as DateRange) : undefined}
          onChange={(next) => onChange(next ?? { from: undefined, to: undefined })}
          placeholder={field.placeholder}
          aria-invalid={hasError || undefined}
        />
      )

    case 'file':
      return (
        <FileDropzone
          id={fieldId}
          multiple={false}
          accept={field.accept}
          value={value instanceof File ? value : null}
          onValueChange={(file) => onChange(file)}
          invalid={hasError}
        />
      )

    case 'files':
      return (
        <FileDropzone
          id={fieldId}
          multiple
          accept={field.accept}
          value={Array.isArray(value) ? (value as File[]) : []}
          onValueChange={(files) => onChange(files)}
          invalid={hasError}
        />
      )

    default:
      return (
        <Input
          id={fieldId}
          type={field.inputType ?? 'text'}
          value={typeof value === 'string' ? value : ''}
          placeholder={field.placeholder}
          aria-invalid={hasError || undefined}
          onChange={(event) => onChange(event.target.value)}
        />
      )
  }
}
