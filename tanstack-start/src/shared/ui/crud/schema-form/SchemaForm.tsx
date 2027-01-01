import { useMemo } from 'react'
import { useStore } from '@tanstack/react-form'
import { useIntlayer } from 'react-intlayer'
import { Schema } from 'effect'
import { useUnsavedChangesGuard } from '@/shared/lib/hooks/use-unsaved-changes-guard'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Form, useAppForm } from '@/shared/ui/form'
import { Label } from '@/shared/ui/label'
import {
  introspectSchema,
  type CrudFieldOverride,
  type CrudObjectSchema,
} from '../schema-introspect'
import { SchemaFieldRenderer } from './SchemaFieldRenderer'
import {
  buildSchemaFormDefaults,
  extractSubmitErrorMessage,
  getFirstErrorText,
  mapStandardSchemaIssues,
  prepareObjectValues,
} from './schema-form-values'

export interface SchemaFormProps<TSchema extends CrudObjectSchema> {
  schema: TSchema
  initialValues?: Partial<TSchema['Type']>
  fields?: Partial<Record<keyof TSchema['Type'], CrudFieldOverride>>
  onSubmit: (values: TSchema['Type']) => void | Promise<void>
  onCancel?: () => void
  submitLabel?: string
  cancelLabel?: string
  columns?: 1 | 2
  readOnly?: boolean
  guardUnsavedChanges?: boolean
  className?: string
}

export function SchemaForm<TSchema extends CrudObjectSchema>({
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
}: SchemaFormProps<TSchema>) {
  const content = useIntlayer('shared-ui-crud')

  const standardSchema = useMemo(() => Schema.toStandardSchemaV1(schema), [schema])

  const resolvedFields = useMemo(
    () => introspectSchema(schema, fieldOverrides),
    [fieldOverrides, schema],
  )

  const fieldLabelMap = useMemo(
    () => new Map(resolvedFields.map((field) => [field.name, field.label])),
    [resolvedFields],
  )

  const defaultValues = useMemo(
    () =>
      buildSchemaFormDefaults(resolvedFields, initialValues as Record<string, unknown> | undefined),
    [initialValues, resolvedFields],
  )

  const form = useAppForm({
    defaultValues,
    validators: {
      onSubmitAsync: async ({ value }) => {
        const prepared = prepareObjectValues(resolvedFields, value)
        const parsed = await standardSchema['~standard'].validate(prepared)
        if (!('issues' in parsed) || !parsed.issues) {
          return undefined
        }
        return mapStandardSchemaIssues(parsed.issues)
      },
    },
    onSubmit: async ({ value }) => {
      const prepared = prepareObjectValues(resolvedFields, value)
      const parsed = await standardSchema['~standard'].validate(prepared)
      if ('issues' in parsed && parsed.issues) {
        return
      }
      await onSubmit(parsed.value)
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

                    <SchemaFieldRenderer
                      field={field}
                      value={fieldApi.state.value}
                      pathKey={field.name}
                      hasError={Boolean(fieldError)}
                      getPathError={getPathError}
                      onChange={(next) => fieldApi.handleChange(next)}
                    />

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
          const message = extractSubmitErrorMessage(submitError)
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
