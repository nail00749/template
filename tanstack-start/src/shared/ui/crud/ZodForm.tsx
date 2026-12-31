import { useMemo } from 'react'
import { useStore } from '@tanstack/react-form'
import { PlusIcon, Trash2Icon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import type { DateRange } from 'react-day-picker'
import type { z } from 'zod'
import { useUnsavedChangesGuard } from '@/shared/lib/hooks/use-unsaved-changes-guard'
import { dateToPlainDate } from '@/shared/lib/temporal'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { DatePicker } from '@/shared/ui/date-picker'
import { DateRangePicker } from '@/shared/ui/date-range-picker'
import { FileDropzone } from '@/shared/ui/file-dropzone'
import { Form, useAppForm } from '@/shared/ui/form'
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
import { CrudMultiRelationCombobox } from './CrudMultiRelationCombobox'
import { CrudRelationCombobox } from './CrudRelationCombobox'
import {
  buildZodFormDefaults,
  introspectZodObject,
  parseSafeDate,
  type CrudFieldOverride,
  type ResolvedCrudField,
} from './zod-introspect'

export interface ZodFormProps<TSchema extends z.ZodObject<z.ZodRawShape>> {
  schema: TSchema
  initialValues?: Partial<z.infer<TSchema>>
  fields?: Partial<Record<keyof z.infer<TSchema>, CrudFieldOverride>>
  onSubmit: (values: z.infer<TSchema>) => void | Promise<void>
  onCancel?: () => void
  submitLabel?: string
  cancelLabel?: string
  columns?: 1 | 2
  readOnly?: boolean
  guardUnsavedChanges?: boolean
  className?: string
}

function coerceEmptyValue(field: ResolvedCrudField): unknown {
  return field.nullable ? null : undefined
}

function prepareObjectValues(
  fields: readonly ResolvedCrudField[],
  source: Record<string, unknown>,
): Record<string, unknown> {
  const prepared: Record<string, unknown> = {}
  for (const field of fields) {
    const val = source[field.name]

    if (!field.required && (val === '' || val === null || val === undefined)) {
      prepared[field.name] = coerceEmptyValue(field)
      continue
    }

    if (field.widget === 'date') {
      const normalized = parseSafeDate(val)
      if (field.isIsoDateString) {
        const iso = normalized ? dateToPlainDate(normalized)?.toString() : undefined
        prepared[field.name] = iso ?? (field.required ? val : coerceEmptyValue(field))
        continue
      }
      prepared[field.name] = normalized ?? (field.required ? val : coerceEmptyValue(field))
      continue
    }

    if (field.widget === 'date-range' && val && typeof val === 'object') {
      const range = val as { from?: unknown; to?: unknown }
      const from = parseSafeDate(range.from)
      const to = parseSafeDate(range.to)
      if (!from && !to && !field.required) {
        prepared[field.name] = coerceEmptyValue(field)
        continue
      }
      prepared[field.name] = { from, to }
      continue
    }

    if (field.widget === 'object' && field.nestedFields && val && typeof val === 'object') {
      prepared[field.name] = prepareObjectValues(field.nestedFields, val as Record<string, unknown>)
      continue
    }
    if (field.widget === 'object-list' && field.nestedFields && Array.isArray(val)) {
      prepared[field.name] = val.map((item) =>
        item && typeof item === 'object'
          ? prepareObjectValues(field.nestedFields!, item as Record<string, unknown>)
          : item,
      )
      continue
    }
    if (
      field.widget === 'discriminated-union' &&
      field.discriminator &&
      field.unionBranches &&
      val &&
      typeof val === 'object'
    ) {
      const obj = val as Record<string, unknown>
      const rawDisc = obj[field.discriminator]
      const discVal = typeof rawDisc === 'string' ? rawDisc : ''
      const branch = field.unionBranches.find((b) => b.value === discVal)
      if (branch) {
        prepared[field.name] = {
          [field.discriminator]: branch.value,
          ...prepareObjectValues(branch.fields, obj),
        }
        continue
      }
    }
    prepared[field.name] = val
  }
  return prepared
}

function getFirstErrorText(errors: readonly unknown[]): string | undefined {
  for (const err of errors) {
    if (typeof err === 'string' && err) {
      return err
    }
    if (err && typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
      return err.message
    }
  }
  return undefined
}

export function ZodForm<TSchema extends z.ZodObject<z.ZodRawShape>>({
  schema,
  initialValues,
  fields: fieldOverrides,
  onSubmit,
  onCancel,
  submitLabel,
  cancelLabel,
  columns = 2,
  readOnly = false,
  guardUnsavedChanges = false,
  className,
}: ZodFormProps<TSchema>) {
  const content = useIntlayer('shared-ui-crud')

  const resolvedFields = useMemo(
    () => introspectZodObject(schema, fieldOverrides),
    [fieldOverrides, schema],
  )

  const fieldLabelMap = useMemo(
    () => new Map(resolvedFields.map((field) => [field.name, field.label])),
    [resolvedFields],
  )

  const defaultValues = useMemo(
    () =>
      buildZodFormDefaults(resolvedFields, initialValues as Record<string, unknown> | undefined),
    [initialValues, resolvedFields],
  )

  const form = useAppForm({
    defaultValues,
    validators: {
      onSubmit: ({ value }) => {
        const prepared = prepareObjectValues(resolvedFields, value)
        const parsed = schema.safeParse(prepared)
        if (parsed.success) {
          return undefined
        }

        const fieldErrors: Record<string, string> = {}
        let formError: string | undefined

        for (const issue of parsed.error.issues) {
          const rootKey = String(issue.path[0] ?? '')
          if (!rootKey) {
            formError ??= issue.message
            continue
          }
          fieldErrors[rootKey] ??= issue.message
        }

        return {
          form: formError,
          fields: fieldErrors,
        }
      },
    },
    onSubmit: async ({ value }) => {
      const prepared = prepareObjectValues(resolvedFields, value)
      const parsed = schema.safeParse(prepared)
      if (!parsed.success) {
        return
      }
      await onSubmit(parsed.data)
      form.reset(value)
    },
  })

  const isDirty = useStore(form.store, (state) => state.isDirty)
  useUnsavedChangesGuard({ when: guardUnsavedChanges && isDirty })

  const getPathError = (pathKey: string): string | undefined => {
    const meta = (form.state.fieldMeta as Record<string, { errors?: unknown[] } | undefined>)[
      pathKey
    ]
    return meta?.errors ? getFirstErrorText(meta.errors) : undefined
  }

  const renderControl = (
    field: ResolvedCrudField,
    fieldValue: unknown,
    pathKey: string,
    hasError: boolean,
    onFieldChange: (nextValue: unknown) => void,
  ) => {
    const fieldId = pathKey

    switch (field.widget) {
      case 'textarea':
        return (
          <Textarea
            id={fieldId}
            value={typeof fieldValue === 'string' ? fieldValue : ''}
            placeholder={field.placeholder}
            aria-invalid={hasError || undefined}
            onChange={(event) => onFieldChange(event.target.value)}
            rows={3}
          />
        )

      case 'password':
        return (
          <PasswordInput
            id={fieldId}
            value={typeof fieldValue === 'string' ? fieldValue : ''}
            placeholder={field.placeholder}
            aria-invalid={hasError || undefined}
            onChange={(event) => onFieldChange(event.target.value)}
          />
        )

      case 'number':
        return (
          <NumberField
            id={fieldId}
            value={typeof fieldValue === 'number' ? fieldValue : null}
            min={field.min}
            max={field.max}
            step={field.step ?? (field.isInteger ? 1 : 0.1)}
            format={field.numberFormat}
            onValueChange={(next) => {
              if (next === null) {
                onFieldChange(null)
                return
              }
              onFieldChange(field.isInteger ? Math.round(next) : next)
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
        const current = typeof fieldValue === 'number' ? fieldValue : min
        return (
          <div className="flex items-center gap-3 pt-1">
            <Slider
              value={[current]}
              min={min}
              max={max}
              step={step}
              onValueChange={(next) => {
                const raw = typeof next === 'number' ? next : (next[0] ?? min)
                onFieldChange(field.isInteger ? Math.round(raw) : raw)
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
              checked={Boolean(fieldValue)}
              onCheckedChange={(checked) => onFieldChange(Boolean(checked))}
              aria-label={field.label}
            />
          </div>
        )

      case 'select': {
        const options = field.options ?? []
        const selected = typeof fieldValue === 'string' ? fieldValue : ''
        const selectedLabel = options.find((opt) => opt.value === selected)?.label
        return (
          <Select
            value={selected}
            onValueChange={(next) => {
              if (typeof next === 'string') {
                onFieldChange(next)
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
        const selected = typeof fieldValue === 'string' ? fieldValue : ''
        return (
          <RadioGroup
            value={selected}
            onValueChange={(next) => {
              if (typeof next === 'string') {
                onFieldChange(next)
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

      case 'relation':
        if (field.relation) {
          return (
            <CrudRelationCombobox
              id={fieldId}
              value={typeof fieldValue === 'string' ? fieldValue : ''}
              relation={field.relation}
              ariaInvalid={hasError || undefined}
              onChange={(next) => onFieldChange(next)}
            />
          )
        }
        return (
          <Input
            id={fieldId}
            value={typeof fieldValue === 'string' ? fieldValue : ''}
            placeholder={field.placeholder}
            aria-invalid={hasError || undefined}
            onChange={(event) => onFieldChange(event.target.value)}
          />
        )

      case 'relation-multi':
        if (field.relation) {
          return (
            <CrudMultiRelationCombobox
              id={fieldId}
              value={Array.isArray(fieldValue) ? (fieldValue as string[]) : []}
              relation={field.relation}
              ariaInvalid={hasError || undefined}
              onChange={(next) => onFieldChange(next)}
            />
          )
        }
        return (
          <TagsInput
            id={fieldId}
            value={Array.isArray(fieldValue) ? (fieldValue as string[]) : []}
            onChange={(next) => onFieldChange(next)}
            placeholder={field.placeholder}
          />
        )

      case 'tags':
        return (
          <TagsInput
            id={fieldId}
            value={Array.isArray(fieldValue) ? (fieldValue as string[]) : []}
            onChange={(next) => onFieldChange(next)}
            suggestions={field.suggestions}
            allowCustom={field.allowCustom ?? true}
            placeholder={field.placeholder}
          />
        )

      case 'number-list': {
        const items = Array.isArray(fieldValue)
          ? fieldValue.map((item) => (typeof item === 'number' ? item : 0))
          : []
        const meta = field.elementMeta ?? { isInteger: false, step: 0.1 }
        const defaultNum = meta.min ?? 0
        return (
          <div className="flex flex-col gap-2 rounded-lg border border-border/80 bg-muted/20 p-3">
            {items.length === 0 ? (
              <p className="text-xs text-muted-foreground">{content.emptyList}</p>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {items.map((num, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-1"
                  >
                    <NumberField
                      value={num}
                      min={meta.min}
                      max={meta.max}
                      step={meta.step}
                      format={
                        meta.isInteger ? { maximumFractionDigits: 0 } : { maximumFractionDigits: 4 }
                      }
                      onValueChange={(next) => {
                        if (next === null) {
                          return
                        }
                        const normalized = meta.isInteger ? Math.round(next) : next
                        onFieldChange(items.map((v, i) => (i === idx ? normalized : v)))
                      }}
                      className="w-32"
                    >
                      <NumberFieldGroup>
                        <NumberFieldDecrement />
                        <NumberFieldInput aria-label={`${field.label} #${idx + 1}`} />
                        <NumberFieldIncrement />
                      </NumberFieldGroup>
                    </NumberField>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={content.removeItem.value}
                      onClick={() => onFieldChange(items.filter((_, i) => i !== idx))}
                    >
                      <Trash2Icon className="size-3.5 text-muted-foreground" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onFieldChange([...items, defaultNum])}
              >
                <PlusIcon className="size-3.5" />
                <span>{content.addItem}</span>
              </Button>
            </div>
          </div>
        )
      }

      case 'record': {
        const recordObj =
          fieldValue && typeof fieldValue === 'object' && !Array.isArray(fieldValue)
            ? (fieldValue as Record<string, unknown>)
            : {}
        const entries = Object.entries(recordObj).map(([k, v]): [string, string] => [
          k,
          typeof v === 'string' || typeof v === 'number' ? String(v) : '',
        ])

        const rebuildRecord = (pairs: Array<[string, string]>) => {
          const out: Record<string, string> = {}
          for (const [k, v] of pairs) {
            out[k] = v
          }
          onFieldChange(out)
        }

        return (
          <div className="flex flex-col gap-2 rounded-lg border border-border/80 bg-muted/20 p-3">
            {entries.length === 0 ? (
              <p className="text-xs text-muted-foreground">{content.emptyList}</p>
            ) : (
              entries.map(([k, v], idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2"
                >
                  <Input
                    value={k}
                    placeholder={content.keyPlaceholder.value}
                    aria-label={`${field.label} key ${idx + 1}`}
                    onChange={(event) => {
                      const nextKey = event.target.value
                      if (entries.some(([other], i) => i !== idx && other === nextKey)) {
                        return
                      }
                      const next = entries.map((pair, i): [string, string] =>
                        i === idx ? [nextKey, pair[1]] : pair,
                      )
                      rebuildRecord(next)
                    }}
                  />
                  <Input
                    value={v}
                    placeholder={content.valuePlaceholder.value}
                    aria-label={`${field.label} value ${idx + 1}`}
                    onChange={(event) => {
                      const next = entries.map((pair, i): [string, string] =>
                        i === idx ? [pair[0], event.target.value] : pair,
                      )
                      rebuildRecord(next)
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={content.removeItem.value}
                    onClick={() => rebuildRecord(entries.filter((_, i) => i !== idx))}
                  >
                    <Trash2Icon className="size-3.5 text-muted-foreground" />
                  </Button>
                </div>
              ))
            )}
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const existingKeys = new Set(entries.map(([key]) => key))
                  let suffix = entries.length + 1
                  while (existingKeys.has(`key_${suffix}`)) {
                    suffix += 1
                  }
                  rebuildRecord([...entries, [`key_${suffix}`, '']])
                }}
              >
                <PlusIcon className="size-3.5" />
                <span>{content.addPair}</span>
              </Button>
            </div>
          </div>
        )
      }

      case 'discriminated-union': {
        const discKey = field.discriminator ?? 'type'
        const branches = field.unionBranches ?? []
        const objVal =
          fieldValue && typeof fieldValue === 'object'
            ? (fieldValue as Record<string, unknown>)
            : {}
        const currentBranchValue =
          typeof objVal[discKey] === 'string'
            ? (objVal[discKey] as string)
            : (branches[0]?.value ?? '')
        const activeBranch = branches.find((b) => b.value === currentBranchValue) ?? branches[0]

        return (
          <div className="flex flex-col gap-3 rounded-lg border border-border/80 bg-muted/20 p-3">
            <div className="flex flex-col gap-1.5">
              <Label
                htmlFor={`${fieldId}-${discKey}`}
                className="text-xs font-medium text-muted-foreground"
              >
                {content.variantLabel}
              </Label>
              <Select
                value={activeBranch?.value ?? ''}
                onValueChange={(nextBranchValue) => {
                  const picked = branches.find((b) => b.value === nextBranchValue)
                  if (!picked) {
                    return
                  }
                  onFieldChange({
                    [discKey]: picked.value,
                    ...buildZodFormDefaults(picked.fields),
                  })
                }}
              >
                <SelectTrigger
                  id={`${fieldId}-${discKey}`}
                  className="w-full sm:max-w-xs"
                >
                  <SelectValue>{activeBranch?.label}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {branches.map((branch) => (
                    <SelectItem
                      key={branch.value}
                      value={branch.value}
                    >
                      {branch.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {activeBranch && activeBranch.fields.length > 0 && (
              <div className="grid grid-cols-1 gap-3 border-t border-border/60 pt-3 sm:grid-cols-2">
                {activeBranch.fields
                  .filter((child) => !child.hidden)
                  .map((child) => {
                    const childPath = `${pathKey}.${child.name}`
                    const childError = getPathError(childPath)
                    return (
                      <div
                        key={child.name}
                        className={cn(
                          'flex flex-col gap-1.5',
                          child.colSpan === 2 && 'sm:col-span-2',
                        )}
                      >
                        <Label
                          htmlFor={childPath}
                          className="text-xs font-medium text-foreground"
                        >
                          {child.label}
                          {child.required && <span className="ml-0.5 text-destructive">*</span>}
                        </Label>
                        {renderControl(
                          child,
                          objVal[child.name],
                          childPath,
                          Boolean(childError),
                          (nextChildVal) => {
                            onFieldChange({ ...objVal, [child.name]: nextChildVal })
                          },
                        )}
                        {childError && (
                          <p
                            role="alert"
                            className="text-xs font-medium text-destructive"
                          >
                            {childError}
                          </p>
                        )}
                      </div>
                    )
                  })}
              </div>
            )}
          </div>
        )
      }

      case 'object': {
        const nested = field.nestedFields ?? []
        const objVal =
          fieldValue && typeof fieldValue === 'object'
            ? (fieldValue as Record<string, unknown>)
            : {}
        return (
          <div className="grid grid-cols-1 gap-3 rounded-lg border border-border/80 bg-muted/20 p-3 sm:grid-cols-2">
            {nested
              .filter((child) => !child.hidden)
              .map((child) => {
                const childPath = `${pathKey}.${child.name}`
                const childError = getPathError(childPath)
                return (
                  <div
                    key={child.name}
                    className={cn('flex flex-col gap-1.5', child.colSpan === 2 && 'sm:col-span-2')}
                  >
                    <Label
                      htmlFor={childPath}
                      className="text-xs font-medium text-foreground"
                    >
                      {child.label}
                      {child.required && <span className="ml-0.5 text-destructive">*</span>}
                    </Label>
                    {renderControl(
                      child,
                      objVal[child.name],
                      childPath,
                      Boolean(childError),
                      (nextChildVal) => {
                        onFieldChange({ ...objVal, [child.name]: nextChildVal })
                      },
                    )}
                    {childError && (
                      <p
                        role="alert"
                        className="text-xs font-medium text-destructive"
                      >
                        {childError}
                      </p>
                    )}
                  </div>
                )
              })}
          </div>
        )
      }

      case 'object-list': {
        const nested = field.nestedFields ?? []
        const listVal = Array.isArray(fieldValue)
          ? (fieldValue as Array<Record<string, unknown>>)
          : []
        return (
          <div className="flex flex-col gap-2.5 rounded-lg border border-border/80 bg-muted/20 p-3">
            {listVal.length === 0 ? (
              <p className="text-xs text-muted-foreground">{content.emptyList}</p>
            ) : (
              listVal.map((itemObj, idx) => (
                <div
                  key={idx}
                  className="relative grid grid-cols-1 gap-3 rounded-md border border-border/70 bg-background/80 p-3 pr-9 sm:grid-cols-2"
                >
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={content.removeItem.value}
                    className="absolute right-2 top-2"
                    onClick={() => onFieldChange(listVal.filter((_, i) => i !== idx))}
                  >
                    <Trash2Icon className="size-3.5 text-muted-foreground" />
                  </Button>
                  {nested
                    .filter((child) => !child.hidden)
                    .map((child) => {
                      const childPath = `${pathKey}.${idx}.${child.name}`
                      const childError = getPathError(childPath)
                      return (
                        <div
                          key={child.name}
                          className={cn(
                            'flex flex-col gap-1.5',
                            child.colSpan === 2 && 'sm:col-span-2',
                          )}
                        >
                          <Label
                            htmlFor={childPath}
                            className="text-xs font-medium text-foreground"
                          >
                            {child.label}
                            {child.required && <span className="ml-0.5 text-destructive">*</span>}
                          </Label>
                          {renderControl(
                            child,
                            itemObj[child.name],
                            childPath,
                            Boolean(childError),
                            (nextChildVal) => {
                              onFieldChange(
                                listVal.map((entry, i) =>
                                  i === idx ? { ...entry, [child.name]: nextChildVal } : entry,
                                ),
                              )
                            },
                          )}
                          {childError && (
                            <p
                              role="alert"
                              className="text-xs font-medium text-destructive"
                            >
                              {childError}
                            </p>
                          )}
                        </div>
                      )
                    })}
                </div>
              ))
            )}
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onFieldChange([...listVal, buildZodFormDefaults(nested)])}
              >
                <PlusIcon className="size-3.5" />
                <span>{content.addItem}</span>
              </Button>
            </div>
          </div>
        )
      }

      case 'date':
        return (
          <DatePicker
            value={parseSafeDate(fieldValue)}
            onChange={(next) => {
              if (field.isIsoDateString) {
                onFieldChange(next ? (dateToPlainDate(next)?.toString() ?? '') : undefined)
                return
              }
              onFieldChange(next)
            }}
            placeholder={field.placeholder}
          />
        )

      case 'date-range':
        return (
          <DateRangePicker
            id={fieldId}
            value={
              fieldValue && typeof fieldValue === 'object' ? (fieldValue as DateRange) : undefined
            }
            onChange={(next) => onFieldChange(next ?? { from: undefined, to: undefined })}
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
            value={fieldValue instanceof File ? fieldValue : null}
            onValueChange={(file) => onFieldChange(file)}
            invalid={hasError}
          />
        )

      case 'files':
        return (
          <FileDropzone
            id={fieldId}
            multiple
            accept={field.accept}
            value={Array.isArray(fieldValue) ? (fieldValue as File[]) : []}
            onValueChange={(files) => onFieldChange(files)}
            invalid={hasError}
          />
        )

      default:
        return (
          <Input
            id={fieldId}
            type={field.inputType ?? 'text'}
            value={typeof fieldValue === 'string' ? fieldValue : ''}
            placeholder={field.placeholder}
            aria-invalid={hasError || undefined}
            onChange={(event) => onFieldChange(event.target.value)}
          />
        )
    }
  }

  return (
    <Form
      form={form}
      className={cn('flex flex-col gap-5', className)}
    >
      <form.FormErrorSummary getFieldLabel={(name) => fieldLabelMap.get(name) ?? name} />

      <fieldset
        disabled={readOnly}
        className={cn(
          'grid gap-4 border-0 p-0',
          columns === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1',
          readOnly && 'pointer-events-none opacity-70 select-none',
        )}
      >
        {resolvedFields
          .filter((field) => !field.hidden)
          .map((field) => (
            <form.Field
              key={field.name}
              name={field.name}
            >
              {(fieldApi) => {
                const fieldError = getFirstErrorText(fieldApi.state.meta.errors)
                return (
                  <div
                    className={cn(
                      'flex flex-col gap-1.5',
                      columns === 2 && field.colSpan === 2 && 'sm:col-span-2',
                    )}
                  >
                    <Label
                      htmlFor={field.name}
                      className="text-xs font-medium text-foreground"
                    >
                      {field.label}
                      {field.required && <span className="ml-0.5 text-destructive">*</span>}
                    </Label>

                    {renderControl(
                      field,
                      fieldApi.state.value,
                      field.name,
                      Boolean(fieldError),
                      (next) => fieldApi.handleChange(next),
                    )}

                    {field.description && !fieldError && (
                      <p className="text-xs text-muted-foreground">{field.description}</p>
                    )}

                    {fieldError && (
                      <p
                        role="alert"
                        className="text-xs font-medium text-destructive"
                      >
                        {fieldError}
                      </p>
                    )}
                  </div>
                )
              }}
            </form.Field>
          ))}
      </fieldset>

      <form.Subscribe selector={(state) => state.errorMap.onSubmit}>
        {(submitError) => {
          const message =
            typeof submitError === 'string'
              ? submitError
              : submitError &&
                  typeof submitError === 'object' &&
                  'form' in submitError &&
                  typeof (submitError as { form?: unknown }).form === 'string'
                ? (submitError as { form: string }).form
                : null
          if (!message) {
            return null
          }
          return (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
            >
              {message}
            </p>
          )
        }}
      </form.Subscribe>

      <div className="flex items-center justify-end gap-2 border-t pt-4">
        {onCancel && (
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={isSubmitting}
              >
                {cancelLabel ?? content.cancel}
              </Button>
            )}
          </form.Subscribe>
        )}
        <form.SubmitButton disabled={readOnly}>{submitLabel ?? content.save}</form.SubmitButton>
      </div>
    </Form>
  )
}
