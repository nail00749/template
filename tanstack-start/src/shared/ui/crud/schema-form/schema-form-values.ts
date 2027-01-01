import { dateToPlainDate } from '@/shared/lib/temporal'
import { parseSafeDate, type ResolvedCrudField } from '../schema-introspect'

export interface StandardSchemaIssueLike {
  readonly message: string
  readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }>
}

export interface MappedSchemaIssues {
  form?: string
  fields: Record<string, string>
}

export function buildSchemaFormDefaults(
  fields: readonly ResolvedCrudField[],
  initialValues?: Record<string, unknown>,
): Record<string, unknown> {
  const result: Record<string, unknown> = {}

  for (const field of fields) {
    const provided = initialValues?.[field.name]
    if (provided !== undefined) {
      if (field.widget === 'date') {
        result[field.name] = parseSafeDate(provided) ?? provided
      } else if (field.widget === 'date-range' && provided && typeof provided === 'object') {
        const range = provided as { from?: unknown; to?: unknown }
        result[field.name] = {
          from: parseSafeDate(range.from),
          to: parseSafeDate(range.to),
        }
      } else {
        result[field.name] = provided
      }
      continue
    }
    if (field.defaultValue !== undefined) {
      result[field.name] = field.defaultValue
      continue
    }

    switch (field.widget) {
      case 'number':
        result[field.name] = field.required ? (field.min ?? 0) : null
        break
      case 'slider':
        result[field.name] = field.min ?? 0
        break
      case 'switch':
        result[field.name] = false
        break
      case 'tags':
      case 'relation-multi':
      case 'number-list':
      case 'object-list':
      case 'files':
        result[field.name] = []
        break
      case 'file':
        result[field.name] = field.nullable ? null : undefined
        break
      case 'record':
        result[field.name] = {}
        break
      case 'object':
        result[field.name] = field.nestedFields ? buildSchemaFormDefaults(field.nestedFields) : {}
        break
      case 'discriminated-union': {
        const firstBranch = field.unionBranches?.[0]
        if (firstBranch && field.discriminator) {
          result[field.name] = {
            [field.discriminator]: firstBranch.value,
            ...buildSchemaFormDefaults(firstBranch.fields),
          }
        } else {
          result[field.name] = {}
        }
        break
      }
      case 'select':
      case 'radio':
        result[field.name] = field.required ? (field.options?.[0]?.value ?? '') : ''
        break
      case 'relation':
        result[field.name] = field.required ? (field.relation?.options?.[0]?.value ?? '') : ''
        break
      case 'date':
        result[field.name] = field.nullable ? null : undefined
        break
      case 'date-range':
        result[field.name] = { from: undefined, to: undefined }
        break
      default:
        result[field.name] = ''
        break
    }
  }

  return result
}

function coerceEmptyValue(field: ResolvedCrudField): unknown {
  return field.nullable ? null : undefined
}

export function prepareObjectValues(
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
      const nestedFields = field.nestedFields
      prepared[field.name] = val.map((item) =>
        item && typeof item === 'object'
          ? prepareObjectValues(nestedFields, item as Record<string, unknown>)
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

export function getFirstErrorText(errors: readonly unknown[]): string | undefined {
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

export function extractSubmitErrorMessage(submitError: unknown): string | null {
  if (typeof submitError === 'string') {
    return submitError || null
  }
  if (
    submitError &&
    typeof submitError === 'object' &&
    'form' in submitError &&
    typeof (submitError as { form?: unknown }).form === 'string'
  ) {
    return (submitError as { form: string }).form || null
  }
  return null
}

function extractIssuePathKey(
  path: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }> | undefined,
): string {
  const first = path?.[0]
  if (first === undefined) {
    return ''
  }
  if (typeof first === 'object' && 'key' in first) {
    return String(first.key)
  }
  return String(first)
}

export function mapStandardSchemaIssues(
  issues: ReadonlyArray<StandardSchemaIssueLike>,
): MappedSchemaIssues {
  const fieldErrors: Record<string, string> = {}
  let formError: string | undefined

  for (const issue of issues) {
    const rootKey = extractIssuePathKey(issue.path)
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
}
