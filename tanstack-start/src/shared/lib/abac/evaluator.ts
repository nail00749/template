import type {
  AbacAttributeRef,
  AbacAttributeValue,
  AbacCheckRequest,
  AbacConditionMap,
  AbacConditionOperators,
  AbacConditionValue,
  AbacDecision,
  AbacPolicyRule,
  AbacPrimitive,
  AbacSnapshot,
  AbacSubject,
} from './types'

export const EMPTY_ABAC_SNAPSHOT: AbacSnapshot = {
  subject: null,
  rules: [],
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function isAttributeRef(value: unknown): value is AbacAttributeRef {
  return isPlainObject(value) && typeof value.$ref === 'string' && Object.keys(value).length === 1
}

const SUPPORTED_OPERATORS = new Set([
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

class InvalidAbacConditionError extends Error {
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

function matchesConditionMap(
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

function matchesWildcard(patterns: readonly string[], value: string): boolean {
  return patterns.includes('*') || patterns.includes(value)
}

function buildSubjectScope(subject: AbacSubject | null): Record<string, unknown> {
  if (!subject) {
    return {}
  }
  return {
    ...subject.attributes,
    id: subject.id,
    roles: subject.roles,
    attributes: subject.attributes,
  }
}

/**
 * Evaluates an ABAC request against a snapshot using deny-overrides semantics:
 * - Any matching `deny` rule immediately denies access with its reason.
 * - Otherwise, any matching `allow` rule grants access.
 * - Default decision is deny.
 */
export function evaluateAbac(snapshot: AbacSnapshot, request: AbacCheckRequest): AbacDecision {
  const subjectScope = buildSubjectScope(snapshot.subject)
  const resourceScope = request.resourceAttributes ?? {}
  const environmentScope = request.environment ?? {}
  const evalContext: Record<string, unknown> = {
    subject: subjectScope,
    resource: resourceScope,
    environment: environmentScope,
  }

  let allowRule: AbacPolicyRule | null = null

  for (const rule of snapshot.rules) {
    if (!matchesWildcard(rule.actions, request.action)) {
      continue
    }
    if (!matchesWildcard(rule.resources, request.resource)) {
      continue
    }
    let matched = false
    try {
      matched =
        matchesConditionMap(subjectScope, rule.subjectWhen, evalContext) &&
        matchesConditionMap(resourceScope, rule.resourceWhen, evalContext) &&
        matchesConditionMap(environmentScope, rule.environmentWhen, evalContext)
    } catch (err) {
      if (err instanceof InvalidAbacConditionError) {
        if (rule.effect === 'deny') {
          return {
            allowed: false,
            effect: 'deny',
            matchedRuleId: rule.id,
            reason: rule.reason,
          }
        }
        continue
      }
      throw err
    }
    if (!matched) {
      continue
    }

    if (rule.effect === 'deny') {
      return {
        allowed: false,
        effect: 'deny',
        matchedRuleId: rule.id,
        reason: rule.reason,
      }
    }

    if (!allowRule) {
      allowRule = rule
    }
  }

  if (allowRule) {
    return {
      allowed: true,
      effect: 'allow',
      matchedRuleId: allowRule.id,
    }
  }

  return {
    allowed: false,
    effect: 'deny',
  }
}

export interface AbacEvaluator {
  snapshot: AbacSnapshot
  subject: AbacSubject | null
  evaluate: (request: AbacCheckRequest) => AbacDecision
  can: (
    action: string,
    resource: string,
    resourceAttributes?: Record<string, unknown>,
    environment?: Record<string, unknown>,
  ) => boolean
  cannot: (
    action: string,
    resource: string,
    resourceAttributes?: Record<string, unknown>,
    environment?: Record<string, unknown>,
  ) => boolean
  reasonFor: (
    action: string,
    resource: string,
    resourceAttributes?: Record<string, unknown>,
    environment?: Record<string, unknown>,
  ) => string | undefined
}

export function createAbacEvaluator(snapshot: AbacSnapshot): AbacEvaluator {
  const evaluate = (request: AbacCheckRequest) => evaluateAbac(snapshot, request)
  const can = (
    action: string,
    resource: string,
    resourceAttributes?: Record<string, unknown>,
    environment?: Record<string, unknown>,
  ) => evaluate({ action, resource, resourceAttributes, environment }).allowed

  return {
    snapshot,
    subject: snapshot.subject,
    evaluate,
    can,
    cannot: (action, resource, resourceAttributes, environment) =>
      !can(action, resource, resourceAttributes, environment),
    reasonFor: (action, resource, resourceAttributes, environment) =>
      evaluate({ action, resource, resourceAttributes, environment }).reason,
  }
}

function isAbacPrimitive(value: unknown): value is AbacPrimitive {
  return (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    value === null
  )
}

function sanitizeAttributes(input: Record<string, unknown>): Record<string, AbacAttributeValue> {
  const result: Record<string, AbacAttributeValue> = {}
  for (const [key, val] of Object.entries(input)) {
    if (isAbacPrimitive(val)) {
      result[key] = val
    } else if (Array.isArray(val) && val.every(isAbacPrimitive)) {
      result[key] = val
    }
  }
  return result
}

function isValidConditionValue(value: unknown): value is AbacConditionValue {
  if (isAbacPrimitive(value) || isAttributeRef(value)) {
    return true
  }
  if (!isPlainObject(value)) {
    return false
  }
  const entries = Object.entries(value)
  if (entries.length === 0) {
    return false
  }
  for (const [op, opVal] of entries) {
    if (!SUPPORTED_OPERATORS.has(op)) {
      return false
    }
    if (op === '$in' || op === '$nin') {
      if (!Array.isArray(opVal)) {
        return false
      }
    } else if (op === '$exists') {
      if (typeof opVal !== 'boolean') {
        return false
      }
    } else if (op === '$gt' || op === '$gte' || op === '$lt' || op === '$lte') {
      if (typeof opVal !== 'number') {
        return false
      }
    } else if (!isAbacPrimitive(opVal) && !isAttributeRef(opVal)) {
      return false
    }
  }
  return true
}

function sanitizeConditionMap(input: unknown): AbacConditionMap | null | undefined {
  if (input === undefined) {
    return undefined
  }
  if (!isPlainObject(input)) {
    return null
  }
  const result: AbacConditionMap = {}
  for (const [key, val] of Object.entries(input)) {
    if (val === undefined) {
      continue
    }
    if (!isValidConditionValue(val)) {
      return null
    }
    result[key] = val
  }
  return result
}

/**
 * Safely normalizes an unknown dehydrated payload into a valid AbacSnapshot during SSR hydration.
 */
export function resolveAbacSnapshot(value: unknown): AbacSnapshot {
  if (!isPlainObject(value)) {
    return EMPTY_ABAC_SNAPSHOT
  }

  let subject: AbacSubject | null = null
  if (isPlainObject(value.subject) && typeof value.subject.id === 'string') {
    const roles = Array.isArray(value.subject.roles)
      ? value.subject.roles.filter((role): role is string => typeof role === 'string')
      : []
    const attributes = isPlainObject(value.subject.attributes)
      ? sanitizeAttributes(value.subject.attributes)
      : {}
    subject = {
      id: value.subject.id,
      roles,
      attributes,
    }
  }

  const rules: AbacPolicyRule[] = []
  if (Array.isArray(value.rules)) {
    for (const entry of value.rules) {
      if (
        !isPlainObject(entry) ||
        (entry.effect !== 'allow' && entry.effect !== 'deny') ||
        !Array.isArray(entry.actions) ||
        !Array.isArray(entry.resources)
      ) {
        continue
      }
      const subjectWhen = sanitizeConditionMap(entry.subjectWhen)
      const resourceWhen = sanitizeConditionMap(entry.resourceWhen)
      const environmentWhen = sanitizeConditionMap(entry.environmentWhen)
      if (subjectWhen === null || resourceWhen === null || environmentWhen === null) {
        if (entry.effect === 'deny') {
          return { subject, rules: [] }
        }
        continue
      }
      rules.push({
        id: typeof entry.id === 'string' ? entry.id : undefined,
        effect: entry.effect,
        actions: entry.actions.filter((item): item is string => typeof item === 'string'),
        resources: entry.resources.filter((item): item is string => typeof item === 'string'),
        subjectWhen,
        resourceWhen,
        environmentWhen,
        reason: typeof entry.reason === 'string' ? entry.reason : undefined,
      })
    }
  }

  return { subject, rules }
}
