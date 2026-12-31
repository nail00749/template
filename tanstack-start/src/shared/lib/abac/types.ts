export type AbacEffect = 'allow' | 'deny'

export type AbacPrimitive = string | number | boolean | null

export type AbacAttributeValue = AbacPrimitive | readonly AbacPrimitive[]

export interface AbacSubject {
  id: string
  roles: readonly string[]
  attributes: Record<string, AbacAttributeValue>
}

export interface AbacAttributeRef {
  $ref: string
}

export interface AbacConditionOperators {
  $eq?: AbacPrimitive | AbacAttributeRef
  $ne?: AbacPrimitive | AbacAttributeRef
  $in?: readonly (AbacPrimitive | AbacAttributeRef)[]
  $nin?: readonly (AbacPrimitive | AbacAttributeRef)[]
  $gt?: number
  $gte?: number
  $lt?: number
  $lte?: number
  $exists?: boolean
}

export type AbacConditionValue = AbacPrimitive | AbacAttributeRef | AbacConditionOperators

export type AbacConditionMap = Record<string, AbacConditionValue | undefined>

export interface AbacPolicyRule {
  id?: string
  effect: AbacEffect
  actions: readonly string[]
  resources: readonly string[]
  subjectWhen?: AbacConditionMap
  resourceWhen?: AbacConditionMap
  environmentWhen?: AbacConditionMap
  reason?: string
}

/**
 * Strictly JSON-serializable ABAC state transferred from SSR to client during router hydration.
 */
export interface AbacSnapshot {
  subject: AbacSubject | null
  rules: readonly AbacPolicyRule[]
}

export interface AbacCheckRequest {
  action: string
  resource: string
  resourceAttributes?: Record<string, unknown>
  environment?: Record<string, unknown>
}

export interface AbacDecision {
  allowed: boolean
  effect: AbacEffect
  matchedRuleId?: string
  reason?: string
}
