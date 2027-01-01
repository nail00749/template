import { InvalidAbacConditionError, matchesConditionMap } from './conditions'
import type {
  AbacCheckRequest,
  AbacDecision,
  AbacPolicyRule,
  AbacSnapshot,
  AbacSubject,
} from './types'

export { EMPTY_ABAC_SNAPSHOT, resolveAbacSnapshot } from './snapshot'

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
