import type { SchemaAST } from 'effect'
import {
  extractDiscriminatedUnion,
  getArrayElementAst,
  getRepresentation,
  isDateAst,
  isDateRangeAst,
  isFileAst,
  isLiteralUnion,
  isRecordAst,
  unwrapAst,
} from './schema-ast-utils'
import type { CrudFieldOverride, CrudFieldWidget } from './schema-introspect-types'

export function humanizeFieldName(name: string): string {
  const spaced = name
    .replaceAll(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replaceAll(/[_-]+/g, ' ')
    .trim()
  if (!spaced) {
    return name
  }
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

function flattenChecks(
  checks: readonly SchemaAST.Check<unknown>[],
): readonly SchemaAST.Filter<unknown>[] {
  const result: SchemaAST.Filter<unknown>[] = []
  for (const check of checks) {
    if (check._tag === 'Filter') {
      result.push(check)
    } else {
      for (const nested of flattenChecks(check.checks)) {
        result.push(nested)
      }
    }
  }
  return result
}

export function extractNumericMeta(checks: readonly SchemaAST.Check<unknown>[]): {
  min?: number
  max?: number
  step: number
  isInteger: boolean
} {
  let min: number | undefined
  let max: number | undefined
  let step: number | undefined
  let isInteger = false
  let minExclusive = false
  let maxExclusive = false

  for (const filter of flattenChecks(checks)) {
    const rep = getRepresentation(filter.annotations as Record<string, unknown> | undefined)
    if (!rep?.id) {
      continue
    }
    const payload = rep.payload ?? undefined

    if (rep.id === 'effect/schema/isInt') {
      isInteger = true
    } else if (
      rep.id === 'effect/schema/isGreaterThanOrEqualTo' &&
      typeof payload?.minimum === 'number'
    ) {
      min = payload.minimum
      minExclusive = false
    } else if (
      rep.id === 'effect/schema/isGreaterThan' &&
      typeof payload?.exclusiveMinimum === 'number'
    ) {
      min = payload.exclusiveMinimum
      minExclusive = true
    } else if (
      rep.id === 'effect/schema/isLessThanOrEqualTo' &&
      typeof payload?.maximum === 'number'
    ) {
      max = payload.maximum
      maxExclusive = false
    } else if (
      rep.id === 'effect/schema/isLessThan' &&
      typeof payload?.exclusiveMaximum === 'number'
    ) {
      max = payload.exclusiveMaximum
      maxExclusive = true
    } else if (rep.id === 'effect/schema/isMultipleOf' && typeof payload?.divisor === 'number') {
      step = payload.divisor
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

export function resolveInputType(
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

export function resolveNumberFormat(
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

export function inferWidget(
  ast: SchemaAST.AST,
  format: string | undefined,
  override?: CrudFieldOverride,
): CrudFieldWidget {
  if (override?.widget) {
    return override.widget
  }
  if (override?.relation) {
    return ast._tag === 'Arrays' ? 'relation-multi' : 'relation'
  }
  if (isDateAst(ast)) {
    return 'date'
  }
  if (isFileAst(ast)) {
    return 'file'
  }
  if (isLiteralUnion(ast)) {
    return 'select'
  }
  if (isRecordAst(ast)) {
    return 'record'
  }
  if (extractDiscriminatedUnion(ast)) {
    return 'discriminated-union'
  }

  switch (ast._tag) {
    case 'Number':
      return 'number'
    case 'Boolean':
      return 'switch'
    case 'String':
      return format === 'date' ? 'date' : 'text'
    case 'Objects':
      return isDateRangeAst(ast) ? 'date-range' : 'object'
    case 'Arrays': {
      const elementAst = getArrayElementAst(ast)
      if (!elementAst) {
        return 'tags'
      }
      const unwrappedEl = unwrapAst(elementAst).ast
      if (unwrappedEl._tag === 'Number') {
        return 'number-list'
      }
      if (unwrappedEl._tag === 'Objects') {
        return 'object-list'
      }
      if (isFileAst(unwrappedEl)) {
        return 'files'
      }
      return 'tags'
    }
    default:
      return 'text'
  }
}
