import type { SchemaAST } from 'effect'
import { parsePlainDate, plainDateToDate } from '@/shared/lib/temporal'
import {
  extractDiscriminatedUnion,
  getArrayElementAst,
  isLiteralUnion,
  unwrapAst,
} from './schema-ast-utils'
import type {
  CrudFieldOverride,
  CrudObjectSchema,
  CrudRelationConfig,
  CrudRelationOption,
  CrudSelectOption,
  CrudUnionBranch,
  ResolvedCrudField,
} from './schema-introspect-types'
import {
  extractNumericMeta,
  humanizeFieldName,
  inferWidget,
  resolveInputType,
  resolveNumberFormat,
} from './schema-widget-infer'

export type {
  CrudFieldOverride,
  CrudFieldWidget,
  CrudObjectSchema,
  CrudRelationConfig,
  CrudRelationOption,
  CrudSelectOption,
  CrudUnionBranch,
  ResolvedCrudField,
} from './schema-introspect-types'

export function parseSafeDate(value: unknown): Date | undefined {
  const plain = parsePlainDate(value)
  return plain ? plainDateToDate(plain) : undefined
}

function introspectProperties(
  properties: readonly SchemaAST.PropertySignature[],
  overrides?: Record<string, CrudFieldOverride | undefined>,
): ResolvedCrudField[] {
  const fields: ResolvedCrudField[] = properties
    .filter(
      (prop): prop is SchemaAST.PropertySignature & { name: string } =>
        typeof prop.name === 'string',
    )
    .map((prop, index) => {
      const name = prop.name
      const override = overrides?.[name]
      const { ast, required, nullable, defaultValue, description, format, checks } = unwrapAst(
        prop.type,
      )
      const widget = inferWidget(ast, format, override)

      const numericMeta =
        widget === 'number' || widget === 'slider' ? extractNumericMeta(checks) : undefined
      const isInteger = override?.isInteger ?? numericMeta?.isInteger

      const inferredOptions: CrudSelectOption[] | undefined = isLiteralUnion(ast)
        ? ast.types.map((lit) => ({
            value: String(lit.literal),
            label: humanizeFieldName(String(lit.literal)),
          }))
        : undefined

      let inferredSuggestions = override?.suggestions
      let inferredAllowCustom = override?.allowCustom
      let elementMeta: ResolvedCrudField['elementMeta']
      let nestedFields: ResolvedCrudField[] | undefined
      let discriminator: string | undefined
      let unionBranches: CrudUnionBranch[] | undefined

      if (ast._tag === 'Arrays') {
        const elementAst = getArrayElementAst(ast)
        if (elementAst) {
          const unwrappedEl = unwrapAst(elementAst)
          if (isLiteralUnion(unwrappedEl.ast)) {
            inferredSuggestions ??= unwrappedEl.ast.types.map((lit) => String(lit.literal))
            inferredAllowCustom ??= false
          } else if (unwrappedEl.ast._tag === 'Number') {
            const elNum = extractNumericMeta(unwrappedEl.checks)
            elementMeta = {
              isInteger: elNum.isInteger,
              min: elNum.min,
              max: elNum.max,
              step: elNum.step,
            }
          } else if (unwrappedEl.ast._tag === 'Objects') {
            nestedFields = introspectProperties(
              unwrappedEl.ast.propertySignatures,
              override?.fields,
            )
          }
        }
      } else if (ast._tag === 'Objects' && widget === 'object') {
        nestedFields = introspectProperties(ast.propertySignatures, override?.fields)
      } else if (widget === 'discriminated-union') {
        const disc = extractDiscriminatedUnion(ast)
        if (disc) {
          discriminator = disc.discriminator
          unionBranches = disc.branches.map((branch) => ({
            value: branch.value,
            label: override?.branchLabels?.[branch.value] ?? humanizeFieldName(branch.value),
            fields: introspectProperties(branch.restProperties, override?.fields),
          }))
        }
      }

      const inputType = resolveInputType(override?.inputType, format)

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
        isIsoDateString: ast._tag === 'String' && format === 'date',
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
 * Introspects an Effect Schema struct into UI field descriptors for SchemaForm and CrudResource.
 */
export function introspectSchema<TSchema extends CrudObjectSchema>(
  schema: TSchema,
  overrides?: Partial<Record<keyof TSchema['Type'], CrudFieldOverride>>,
): ResolvedCrudField[] {
  const rootAst = unwrapAst(schema.ast).ast
  if (rootAst._tag !== 'Objects') {
    return []
  }
  return introspectProperties(
    rootAst.propertySignatures,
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
