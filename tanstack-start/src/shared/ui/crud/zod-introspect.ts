import type { z } from 'zod'
import { parsePlainDate, plainDateToDate } from '@/shared/lib/temporal'

export type CrudFieldWidget =
  | 'text'
  | 'textarea'
  | 'password'
  | 'number'
  | 'slider'
  | 'switch'
  | 'select'
  | 'radio'
  | 'tags'
  | 'number-list'
  | 'object'
  | 'object-list'
  | 'record'
  | 'discriminated-union'
  | 'relation'
  | 'relation-multi'
  | 'date'
  | 'date-range'
  | 'file'
  | 'files'

export interface CrudSelectOption {
  value: string
  label: string
}

export interface CrudRelationOption {
  value: string
  label: string
  description?: string
  badge?: string
}

export interface CrudRelationConfig {
  /** Static options for client-side join & Combobox search. */
  options?: readonly CrudRelationOption[]
  /** Optional async loader for server-backed Combobox search. */
  loadOptions?: (query: string) => Promise<readonly CrudRelationOption[]>
  /** Optional resolver for table/detail display when using async options. */
  resolveLabel?: (value: string) => CrudRelationOption | undefined
  searchPlaceholder?: string
  emptyLabel?: string
}

export interface CrudUnionBranch {
  value: string
  label: string
  fields: readonly ResolvedCrudField[]
}

export interface CrudFieldOverride {
  label?: string
  placeholder?: string
  description?: string
  widget?: CrudFieldWidget
  inputType?: 'text' | 'email' | 'url'
  options?: readonly CrudSelectOption[]
  suggestions?: readonly string[]
  allowCustom?: boolean
  relation?: CrudRelationConfig
  accept?: string
  min?: number
  max?: number
  step?: number
  isInteger?: boolean
  numberFormat?: Intl.NumberFormatOptions
  colSpan?: 1 | 2
  hidden?: boolean
  hideInTable?: boolean
  order?: number
  fields?: Record<string, CrudFieldOverride>
  branchLabels?: Record<string, string>
}

export interface ResolvedCrudField {
  name: string
  label: string
  widget: CrudFieldWidget
  inputType?: 'text' | 'email' | 'url'
  required: boolean
  nullable: boolean
  isIsoDateString?: boolean
  defaultValue: unknown
  placeholder?: string
  description?: string
  options?: readonly CrudSelectOption[]
  suggestions?: readonly string[]
  allowCustom?: boolean
  relation?: CrudRelationConfig
  accept?: string
  min?: number
  max?: number
  step?: number
  isInteger?: boolean
  numberFormat?: Intl.NumberFormatOptions
  colSpan: 1 | 2
  hidden: boolean
  hideInTable: boolean
  order: number
  /** Nested fields for `object` or `object-list` widgets. */
  nestedFields?: readonly ResolvedCrudField[]
  /** Element numeric metadata for `number-list` widget. */
  elementMeta?: {
    isInteger: boolean
    min?: number
    max?: number
    step: number
  }
  /** Discriminator key & branches for `discriminated-union` widget. */
  discriminator?: string
  unionBranches?: readonly CrudUnionBranch[]
}

interface ZodCheckDefLike {
  check?: string
  value?: unknown
  format?: string
  inclusive?: boolean
}

interface ZodDefLike {
  type?: string
  format?: string
  shape?: Record<string, unknown>
  innerType?: ZodSchemaLike
  element?: ZodSchemaLike
  entries?: Record<string, string>
  defaultValue?: unknown
  discriminator?: string
  options?: readonly ZodSchemaLike[]
  values?: readonly unknown[]
  checks?: ReadonlyArray<{
    def?: ZodCheckDefLike
    _zod?: { def?: ZodCheckDefLike }
  }>
}

interface ZodSchemaLike {
  def?: ZodDefLike
  description?: string
  shape?: Record<string, unknown>
}

function humanizeFieldName(name: string): string {
  const spaced = name
    .replaceAll(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replaceAll(/[_-]+/g, ' ')
    .trim()
  if (!spaced) {
    return name
  }
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

function unwrapZodType(rawSchema: unknown): {
  innerSchema: ZodSchemaLike | undefined
  innerDef: ZodDefLike
  required: boolean
  nullable: boolean
  isIsoDateString?: boolean
  defaultValue: unknown
  description?: string
} {
  let current = rawSchema as ZodSchemaLike | undefined
  let optional = false
  let nullable = false
  let defaultValue: unknown = undefined
  let description = current?.description

  for (let depth = 0; depth < 8 && current?.def; depth += 1) {
    const def = current.def
    if (!description && current.description) {
      description = current.description
    }

    if (def.type === 'optional') {
      optional = true
      current = def.innerType
      continue
    }

    if (def.type === 'nullable') {
      nullable = true
      current = def.innerType
      continue
    }

    if (def.type === 'default') {
      optional = true
      defaultValue =
        typeof def.defaultValue === 'function'
          ? (def.defaultValue as () => unknown)()
          : def.defaultValue
      current = def.innerType
      continue
    }

    break
  }

  return {
    innerSchema: current,
    innerDef: current?.def ?? {},
    required: !optional && !nullable,
    nullable,
    defaultValue,
    description,
  }
}

function isDateRangeShape(shape: Record<string, unknown> | undefined): boolean {
  if (!shape) {
    return false
  }
  const keys = Object.keys(shape)
  if (keys.length !== 2 || !keys.includes('from') || !keys.includes('to')) {
    return false
  }
  const fromType = unwrapZodType(shape.from).innerDef.type
  const toType = unwrapZodType(shape.to).innerDef.type
  return fromType === 'date' && toType === 'date'
}

function extractNumericMeta(def: ZodDefLike): {
  min?: number
  max?: number
  step?: number
  isInteger: boolean
} {
  let min: number | undefined
  let max: number | undefined
  let step: number | undefined
  let isInteger = Boolean(
    def.format && ['safeint', 'int32', 'uint32', 'int64', 'uint64'].includes(def.format),
  )

  let minExclusive = false
  let maxExclusive = false

  if (Array.isArray(def.checks)) {
    for (const check of def.checks) {
      const checkDef = check._zod?.def ?? check.def
      if (!checkDef) {
        continue
      }
      if (
        checkDef.check === 'number_format' &&
        checkDef.format &&
        ['safeint', 'int32', 'uint32', 'int64', 'uint64'].includes(checkDef.format)
      ) {
        isInteger = true
      } else if (checkDef.check === 'greater_than' && typeof checkDef.value === 'number') {
        min = checkDef.value
        minExclusive = checkDef.inclusive === false
      } else if (checkDef.check === 'less_than' && typeof checkDef.value === 'number') {
        max = checkDef.value
        maxExclusive = checkDef.inclusive === false
      } else if (checkDef.check === 'multiple_of' && typeof checkDef.value === 'number') {
        step = checkDef.value
      }
    }
  }

  const resolvedStep = step ?? (isInteger ? 1 : 0.1)
  if (min !== undefined && minExclusive) {
    min += resolvedStep
  }
  if (max !== undefined && maxExclusive) {
    max -= resolvedStep
  }

  return {
    min,
    max,
    step: resolvedStep,
    isInteger,
  }
}

function resolveInputType(
  overrideType: 'text' | 'email' | 'url' | undefined,
  format: string | undefined,
): 'text' | 'email' | 'url' | undefined {
  if (overrideType) {
    return overrideType
  }
  if (format === 'email') {
    return 'email'
  }
  if (format === 'url') {
    return 'url'
  }
  return undefined
}

function resolveNumberFormat(
  overrideFormat: Intl.NumberFormatOptions | undefined,
  widget: CrudFieldWidget,
  isInteger: boolean,
): Intl.NumberFormatOptions | undefined {
  if (overrideFormat) {
    return overrideFormat
  }
  if (widget !== 'number') {
    return undefined
  }
  return isInteger ? { maximumFractionDigits: 0 } : { maximumFractionDigits: 4 }
}

export function parseSafeDate(value: unknown): Date | undefined {
  const plain = parsePlainDate(value)
  return plain ? plainDateToDate(plain) : undefined
}

function inferWidget(
  innerSchema: ZodSchemaLike | undefined,
  def: ZodDefLike,
  override?: CrudFieldOverride,
): CrudFieldWidget {
  if (override?.widget) {
    return override.widget
  }
  if (override?.relation) {
    return def.type === 'array' ? 'relation-multi' : 'relation'
  }
  switch (def.type) {
    case 'number':
      return 'number'
    case 'boolean':
      return 'switch'
    case 'enum':
      return 'select'
    case 'date':
      return 'date'
    case 'string':
      return def.format === 'date' ? 'date' : 'text'
    case 'record':
      return 'record'
    case 'union':
      return def.discriminator && Array.isArray(def.options) ? 'discriminated-union' : 'text'
    case 'object': {
      const objShape = innerSchema?.shape ?? def.shape
      return isDateRangeShape(objShape) ? 'date-range' : 'object'
    }
    case 'array': {
      const elType = unwrapZodType(def.element).innerDef.type
      if (elType === 'number') {
        return 'number-list'
      }
      if (elType === 'object') {
        return 'object-list'
      }
      return 'tags'
    }
    default:
      return 'text'
  }
}

function introspectShape(
  shape: Record<string, unknown>,
  overrides?: Record<string, CrudFieldOverride | undefined>,
): ResolvedCrudField[] {
  const entries = Object.entries(shape)
  const fields: ResolvedCrudField[] = entries.map(([name, fieldSchema], index) => {
    const override = overrides?.[name]
    const { innerSchema, innerDef, required, nullable, defaultValue, description } =
      unwrapZodType(fieldSchema)
    const widget = inferWidget(innerSchema, innerDef, override)

    const numericMeta =
      widget === 'number' || widget === 'slider' ? extractNumericMeta(innerDef) : undefined
    const isInteger = override?.isInteger ?? numericMeta?.isInteger

    const inferredOptions: CrudSelectOption[] | undefined =
      innerDef.type === 'enum' && innerDef.entries
        ? Object.values(innerDef.entries).map((val) => ({
            value: String(val),
            label: humanizeFieldName(String(val)),
          }))
        : undefined

    let inferredSuggestions = override?.suggestions
    let inferredAllowCustom = override?.allowCustom
    let elementMeta: ResolvedCrudField['elementMeta']
    let nestedFields: ResolvedCrudField[] | undefined
    let discriminator: string | undefined
    let unionBranches: CrudUnionBranch[] | undefined

    if (innerDef.type === 'array' && innerDef.element) {
      const unwrappedEl = unwrapZodType(innerDef.element)
      if (unwrappedEl.innerDef.type === 'enum' && unwrappedEl.innerDef.entries) {
        inferredSuggestions ??= Object.values(unwrappedEl.innerDef.entries).map(String)
        inferredAllowCustom ??= false
      } else if (unwrappedEl.innerDef.type === 'number') {
        const elNum = extractNumericMeta(unwrappedEl.innerDef)
        elementMeta = {
          isInteger: elNum.isInteger,
          min: elNum.min,
          max: elNum.max,
          step: elNum.step ?? (elNum.isInteger ? 1 : 0.1),
        }
      } else if (unwrappedEl.innerDef.type === 'object') {
        const elShape = unwrappedEl.innerSchema?.shape ?? unwrappedEl.innerDef.shape
        if (elShape) {
          nestedFields = introspectShape(elShape, override?.fields)
        }
      }
    } else if (innerDef.type === 'object' && widget === 'object') {
      const objShape = innerSchema?.shape ?? innerDef.shape
      if (objShape) {
        nestedFields = introspectShape(objShape, override?.fields)
      }
    } else if (
      innerDef.type === 'union' &&
      innerDef.discriminator &&
      Array.isArray(innerDef.options)
    ) {
      discriminator = innerDef.discriminator
      unionBranches = innerDef.options
        .map((branchSchema): CrudUnionBranch | null => {
          const branchShape = branchSchema.shape ?? branchSchema.def?.shape
          if (!branchShape || !discriminator) {
            return null
          }
          const discSchema = branchShape[discriminator] as ZodSchemaLike | undefined
          const litValues = discSchema?.def?.values
          const discValue =
            Array.isArray(litValues) && litValues.length > 0 ? String(litValues[0]) : undefined
          if (!discValue) {
            return null
          }
          const restShape: Record<string, unknown> = {}
          for (const [k, v] of Object.entries(branchShape)) {
            if (k !== discriminator) {
              restShape[k] = v
            }
          }
          return {
            value: discValue,
            label: override?.branchLabels?.[discValue] ?? humanizeFieldName(discValue),
            fields: introspectShape(restShape, override?.fields),
          }
        })
        .filter((branch): branch is CrudUnionBranch => branch !== null)
    }

    const inputType = resolveInputType(override?.inputType, innerDef.format)

    const isWideWidget =
      widget === 'textarea' ||
      widget === 'tags' ||
      widget === 'relation-multi' ||
      widget === 'number-list' ||
      widget === 'object' ||
      widget === 'object-list' ||
      widget === 'record' ||
      widget === 'discriminated-union' ||
      widget === 'file' ||
      widget === 'files'

    const numberFormat = resolveNumberFormat(override?.numberFormat, widget, Boolean(isInteger))

    return {
      name,
      label: override?.label ?? humanizeFieldName(name),
      widget,
      inputType,
      required,
      nullable,
      isIsoDateString: innerDef.type === 'string' && innerDef.format === 'date',
      defaultValue,
      placeholder: override?.placeholder,
      description: override?.description ?? description,
      options: override?.options ?? inferredOptions,
      suggestions: inferredSuggestions,
      allowCustom: inferredAllowCustom,
      relation: override?.relation,
      accept: override?.accept,
      min: override?.min ?? numericMeta?.min,
      max: override?.max ?? numericMeta?.max,
      step: override?.step ?? numericMeta?.step,
      isInteger,
      numberFormat,
      colSpan: override?.colSpan ?? (isWideWidget ? 2 : 1),
      hidden: override?.hidden ?? false,
      hideInTable:
        override?.hideInTable ??
        (widget === 'password' ||
          widget === 'object' ||
          widget === 'object-list' ||
          widget === 'record' ||
          widget === 'discriminated-union' ||
          widget === 'file' ||
          widget === 'files'),
      order: override?.order ?? index,
      nestedFields,
      elementMeta,
      discriminator,
      unionBranches,
    }
  })

  return fields.sort((a, b) => a.order - b.order)
}

/**
 * Introspects a Zod v4 object schema into UI field descriptors for ZodForm and CrudResource.
 */
export function introspectZodObject<TSchema extends z.ZodObject<z.ZodRawShape>>(
  schema: TSchema,
  overrides?: Partial<Record<keyof z.infer<TSchema>, CrudFieldOverride>>,
): ResolvedCrudField[] {
  return introspectShape(
    schema.shape as Record<string, unknown>,
    overrides as Record<string, CrudFieldOverride | undefined> | undefined,
  )
}

export function resolveRelationOption(
  relation: CrudRelationConfig | undefined,
  value: unknown,
): CrudRelationOption | undefined {
  if (!relation || typeof value !== 'string' || !value) {
    return undefined
  }
  if (relation.resolveLabel) {
    const resolved = relation.resolveLabel(value)
    if (resolved) {
      return resolved
    }
  }
  return relation.options?.find((opt) => opt.value === value)
}

export function buildZodFormDefaults(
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
        result[field.name] = field.nestedFields ? buildZodFormDefaults(field.nestedFields) : {}
        break
      case 'discriminated-union': {
        const firstBranch = field.unionBranches?.[0]
        if (firstBranch && field.discriminator) {
          result[field.name] = {
            [field.discriminator]: firstBranch.value,
            ...buildZodFormDefaults(firstBranch.fields),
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
