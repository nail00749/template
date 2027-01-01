import { isAttributeRef, isPlainObject, SUPPORTED_OPERATORS } from './conditions'
import type {
  AbacAttributeValue,
  AbacConditionMap,
  AbacConditionValue,
  AbacPolicyRule,
  AbacPrimitive,
  AbacSnapshot,
  AbacSubject,
} from './types'

export const EMPTY_ABAC_SNAPSHOT: AbacSnapshot = {
  subject: null,
  rules: [],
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
