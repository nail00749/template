import { act, cleanup, render, screen } from '@testing-library/react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'
import {
  AbacGuard,
  AbacProvider,
  evaluateAbac,
  resolveAbacSnapshot,
  useAbac,
  type AbacSnapshot,
} from './index'

const SAMPLE_SNAPSHOT: AbacSnapshot = {
  subject: {
    id: 'u-42',
    roles: ['editor'],
    attributes: { department: 'legal', clearance: 3 },
  },
  rules: [
    {
      id: 'read-any-template',
      effect: 'allow',
      actions: ['read'],
      resources: ['template'],
    },
    {
      id: 'edit-own-dept-draft',
      effect: 'allow',
      actions: ['update', 'delete'],
      resources: ['template'],
      subjectWhen: {
        roles: { $in: ['editor', 'admin'] },
        clearance: { $gte: 2 },
      },
      resourceWhen: {
        department: { $ref: 'subject.department' },
        status: { $in: ['draft'] },
      },
    },
    {
      id: 'deny-locked',
      effect: 'deny',
      actions: ['delete'],
      resources: ['template'],
      resourceWhen: { locked: true },
      reason: 'Locked document',
    },
  ],
}

let hydratedRoot: Root | undefined

afterEach(async () => {
  if (hydratedRoot) {
    await act(async () => hydratedRoot?.unmount())
    hydratedRoot = undefined
  }
  cleanup()
})

describe('ABAC evaluator and SSR hydration', () => {
  it('evaluates subject, resource ($ref), operators and deny-overrides with reasons', () => {
    expect(
      evaluateAbac(SAMPLE_SNAPSHOT, {
        action: 'update',
        resource: 'template',
        resourceAttributes: { department: 'legal', status: 'draft', locked: false },
      }).allowed,
    ).toBe(true)

    expect(
      evaluateAbac(SAMPLE_SNAPSHOT, {
        action: 'update',
        resource: 'template',
        resourceAttributes: { department: 'finance', status: 'draft', locked: false },
      }).allowed,
    ).toBe(false)

    const denied = evaluateAbac(SAMPLE_SNAPSHOT, {
      action: 'delete',
      resource: 'template',
      resourceAttributes: { department: 'legal', status: 'draft', locked: true },
    })
    expect(denied.allowed).toBe(false)
    expect(denied.matchedRuleId).toBe('deny-locked')
    expect(denied.reason).toBe('Locked document')
  })

  it('normalizes JSON-deserialized snapshots safely during hydration', () => {
    const roundTripped = resolveAbacSnapshot(JSON.parse(JSON.stringify(SAMPLE_SNAPSHOT)))
    expect(roundTripped.subject?.id).toBe('u-42')
    expect(roundTripped.rules).toHaveLength(3)

    const invalid = resolveAbacSnapshot({ subject: 123, rules: [{ effect: 'unknown' }] })
    expect(invalid.subject).toBeNull()
    expect(invalid.rules).toEqual([])
  })

  it('fails closed on unknown operators, malformed $in, and prevents attribute spoofing of roles/id', () => {
    const unknownOpDecision = evaluateAbac(
      {
        subject: { id: 'u-1', roles: ['viewer'], attributes: { roles: ['admin'], id: 'spoofed' } },
        rules: [
          {
            effect: 'allow',
            actions: ['update'],
            resources: ['template'],
            resourceWhen: { status: { $contains: 'draft' } as unknown as string },
          },
          {
            effect: 'allow',
            actions: ['delete'],
            resources: ['template'],
            subjectWhen: { roles: { $in: ['admin'] } },
          },
          {
            effect: 'allow',
            actions: ['read'],
            resources: ['template'],
            resourceWhen: { status: { $in: 'draft' as unknown as string[] } },
          },
        ],
      },
      { action: 'update', resource: 'template', resourceAttributes: { status: 'archived' } },
    )
    expect(unknownOpDecision.allowed).toBe(false)

    const spoofDecision = evaluateAbac(
      {
        subject: { id: 'u-1', roles: ['viewer'], attributes: { roles: ['admin'], id: 'spoofed' } },
        rules: [
          {
            effect: 'allow',
            actions: ['delete'],
            resources: ['template'],
            subjectWhen: { roles: { $in: ['admin'] } },
          },
        ],
      },
      { action: 'delete', resource: 'template' },
    )
    expect(spoofDecision.allowed).toBe(false)

    const malformedInDecision = evaluateAbac(
      {
        subject: { id: 'u-1', roles: ['viewer'], attributes: {} },
        rules: [
          {
            effect: 'allow',
            actions: ['read'],
            resources: ['template'],
            resourceWhen: { status: { $in: 'draft' as unknown as string[] } },
          },
        ],
      },
      { action: 'read', resource: 'template', resourceAttributes: { status: 'draft' } },
    )
    expect(malformedInDecision.allowed).toBe(false)

    const sanitized = resolveAbacSnapshot({
      subject: { id: 'u-1', roles: ['viewer'], attributes: {} },
      rules: [
        {
          effect: 'allow',
          actions: ['read'],
          resources: ['template'],
          resourceWhen: { status: { $in: 'not-an-array' } },
        },
      ],
    })
    expect(sanitized.rules).toEqual([])

    // Deny rule with unknown operator must fail-closed even when allow '*' exists
    const failClosedDeny = evaluateAbac(
      {
        subject: { id: 'u-1', roles: ['admin'], attributes: {} },
        rules: [
          { effect: 'allow', actions: ['*'], resources: ['*'] },
          {
            effect: 'deny',
            actions: ['delete'],
            resources: ['template'],
            resourceWhen: { status: { $contains: 'locked' } as unknown as string },
            reason: 'Invalid deny rule must still deny',
          },
        ],
      },
      { action: 'delete', resource: 'template', resourceAttributes: { status: 'draft' } },
    )
    expect(failClosedDeny.allowed).toBe(false)

    // Hydrating a snapshot with a malformed deny rule must fail-closed (drop all rules)
    const hydratedBadDeny = resolveAbacSnapshot({
      subject: { id: 'u-1', roles: ['admin'], attributes: {} },
      rules: [
        { effect: 'allow', actions: ['*'], resources: ['*'] },
        {
          effect: 'deny',
          actions: ['delete'],
          resources: ['template'],
          resourceWhen: { status: { $contains: 'locked' } },
        },
      ],
    })
    expect(hydratedBadDeny.rules).toEqual([])
  })

  it('hydrates server-rendered AbacGuard output on the client without mismatch', async () => {
    function Probe() {
      const { subject } = useAbac()
      return (
        <div>
          <span data-testid="subject-id">{subject?.id ?? 'anon'}</span>
          <AbacGuard
            action="update"
            resource="template"
            resourceAttributes={{ department: 'legal', status: 'draft', locked: false }}
            fallback={<span>Denied</span>}
          >
            <span>Allowed</span>
          </AbacGuard>
        </div>
      )
    }

    const dehydrated = JSON.parse(JSON.stringify(SAMPLE_SNAPSHOT)) as unknown
    const hydratedSnapshot = resolveAbacSnapshot(dehydrated)

    const tree = (
      <AbacProvider snapshot={hydratedSnapshot}>
        <Probe />
      </AbacProvider>
    )

    const html = renderToString(tree)
    expect(html).toContain('u-42')
    expect(html).toContain('Allowed')

    const container = document.createElement('div')
    container.innerHTML = html
    document.body.appendChild(container)

    const recoverableErrors: unknown[] = []
    await act(async () => {
      hydratedRoot = hydrateRoot(container, tree, {
        onRecoverableError: (error) => recoverableErrors.push(error),
      })
    })

    expect(recoverableErrors).toEqual([])
    expect(screen.getByTestId('subject-id').textContent).toBe('u-42')
    expect(screen.getByText('Allowed')).toBeTruthy()
    container.remove()
  })

  it('renders fallback and decision reason in AbacGuard', () => {
    render(
      <AbacProvider snapshot={SAMPLE_SNAPSHOT}>
        <AbacGuard
          action="delete"
          resource="template"
          resourceAttributes={{ department: 'legal', status: 'draft', locked: true }}
        >
          {(decision) => <span>{decision.allowed ? 'ok' : decision.reason}</span>}
        </AbacGuard>
      </AbacProvider>,
    )

    expect(screen.getByText('Locked document')).toBeTruthy()
  })
})
