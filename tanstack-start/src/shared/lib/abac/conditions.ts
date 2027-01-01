import type {
  AbacAttributeRef,
  AbacConditionMap,
  AbacConditionOperators,
  AbacConditionValue,
} from './types'

export const SUPPORTED_OPERATORS = new Set([
  '$exists',
  '$eq',
  '$ne',
  '$in',
  '$nin',
  '$gt',
  '$gte',
  '$lt',
  '$lte',
])

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function isAttributeRef(value: unknown): value is AbacAttributeRef {
  return isPlainObject(value) && typeof value.$ref === 'string' && Object.keys(value).length === 1
}

function isOperatorObject(value: unknown): value is AbacConditionOperators {
  return (
    isPlainObject(value) &&
    !isAttributeRef(value) &&
    Object.keys(value).some((key) => key.startsWith('$'))
  )
}

function readPath(source: Record<string, unknown>, path: string): unknown {
  const segments = path.split('.')
  let current: unknown = source
  for (const segment of segments) {
    if (!isPlainObject(current)) {
      return undefined
    }
    current = current[segment]
  }
  return current
}

function resolveRefOrValue(value: unknown, context: Record<string, unknown>): unknown {
  if (isAttributeRef(value)) {
    return readPath(context, value.$ref)
  }
  return value
}

export class InvalidAbacConditionError extends Error {
  constructor() {
    super('Invalid ABAC condition')
  }
}

function matchesCondition(
  actual: unknown,
  condition: AbacConditionValue,
  context: Record<string, unknown>,
): boolean {
  if (isAttributeRef(condition)) {
    return Object.is(actual, resolveRefOrValue(condition, context))
  }

  if (!isOperatorObject(condition)) {
    return Object.is(actual, condition)
  }

  const keys = Object.keys(condition)
  if (keys.length === 0 || keys.some((key) => !SUPPORTED_OPERATORS.has(key))) {
    throw new InvalidAbacConditionError()
  }

  if ('$exists' in condition) {
    const exists = actual !== undefined && actual !== null
    if (exists !== Boolean(condition.$exists)) {
      return false
    }
  }
  if ('$eq' in condition) {
    const expected = resolveRefOrValue(condition.$eq, context)
    if (!Object.is(actual, expected)) {
      return false
    }
  }
  if ('$ne' in condition) {
    const expected = resolveRefOrValue(condition.$ne, context)
    if (Object.is(actual, expected)) {
      return false
    }
  }
  if ('$in' in condition) {
    if (!Array.isArray(condition.$in)) {
      throw new InvalidAbacConditionError()
    }
    const resolvedList = condition.$in.map((item) => resolveRefOrValue(item, context))
    if (Array.isArray(actual)) {
      if (!actual.some((entry) => resolvedList.includes(entry))) {
        return false
      }
    } else if (!resolvedList.includes(actual)) {
      return false
    }
  }
  if ('$nin' in condition) {
    if (!Array.isArray(condition.$nin)) {
      throw new InvalidAbacConditionError()
    }
    const resolvedList = condition.$nin.map((item) => resolveRefOrValue(item, context))
    if (Array.isArray(actual)) {
      if (actual.some((entry) => resolvedList.includes(entry))) {
        return false
      }
    } else if (resolvedList.includes(actual)) {
      return false
    }
  }
  if ('$gt' in condition && !(typeof actual === 'number' && actual > (condition.$gt ?? Infinity))) {
    return false
  }
  if (
    '$gte' in condition &&
    !(typeof actual === 'number' && actual >= (condition.$gte ?? Infinity))
  ) {
    return false
  }
  if (
    '$lt' in condition &&
    !(typeof actual === 'number' && actual < (condition.$lt ?? -Infinity))
  ) {
    return false
  }
  if (
    '$lte' in condition &&
    !(typeof actual === 'number' && actual <= (condition.$lte ?? -Infinity))
  ) {
    return false
  }

  return true
}

export function matchesConditionMap(
  target: Record<string, unknown>,
  conditions: AbacConditionMap | undefined,
  context: Record<string, unknown>,
): boolean {
  if (!conditions) {
    return true
  }
  for (const [key, expected] of Object.entries(conditions)) {
    if (expected === undefined) {
      continue
    }
    const actual = key.includes('.') ? readPath(target, key) : target[key]
    if (!matchesCondition(actual, expected, context)) {
      return false
    }
  }
  return true
}
