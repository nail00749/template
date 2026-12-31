import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { IntlayerProvider } from 'react-intlayer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import {
  CrudResource,
  ZodForm,
  buildZodFormDefaults,
  introspectZodObject,
  resolveRelationOption,
} from './index'

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  useNavigate: () => vi.fn(),
  useBlocker: () => ({ status: 'idle' }),
  Link: ({ children, ...props }: React.ComponentProps<'a'>) => <a {...props}>{children}</a>,
}))

const AUTHORS = [
  { value: 'a1', label: 'Anna Sokolova', badge: 'Lead', description: 'Legal team lead' },
  { value: 'a2', label: 'Dmitry Volkov', badge: 'Finance', description: 'Finance reviewer' },
] as const

const richSchema = z.object({
  title: z.string().min(2, 'Title too short'),
  authorId: z.string().min(1),
  priority: z.enum(['low', 'high']),
  slides: z.number().int().min(1).max(100),
  rating: z.number().min(0).max(5).multipleOf(0.1),
  published: z.boolean().default(false),
  scores: z.array(z.number().int().min(1)).default([]),
  tags: z.array(z.string()).default([]),
  meta: z.object({
    code: z.string().min(2),
  }),
  period: z
    .object({
      from: z.date().optional(),
      to: z.date().optional(),
    })
    .optional(),
  reviewerIds: z.array(z.string()).default([]),
  headers: z.record(z.string(), z.string()).default({}),
  channel: z
    .discriminatedUnion('kind', [
      z.object({ kind: z.literal('email'), address: z.email() }),
      z.object({ kind: z.literal('webhook'), url: z.url() }),
    ])
    .optional(),
  milestones: z
    .array(
      z.object({
        name: z.string().min(1),
        hours: z.number().int().min(1),
      }),
    )
    .default([]),
})

afterEach(() => {
  cleanup()
})

describe('Zod v4 CRUD & Form builder (advanced types & relations)', () => {
  it('introspects ints, decimals, number-list, nested objects, object-list and relations', () => {
    const fields = introspectZodObject(richSchema, {
      authorId: { relation: { options: AUTHORS } },
      reviewerIds: { relation: { options: AUTHORS } },
    })

    const byName = Object.fromEntries(fields.map((f) => [f.name, f]))
    expect(byName.slides?.widget).toBe('number')
    expect(byName.slides?.isInteger).toBe(true)
    expect(byName.slides?.step).toBe(1)

    expect(byName.rating?.widget).toBe('number')
    expect(byName.rating?.isInteger).toBe(false)
    expect(byName.rating?.step).toBe(0.1)

    expect(byName.scores?.widget).toBe('number-list')
    expect(byName.scores?.elementMeta?.isInteger).toBe(true)

    expect(byName.meta?.widget).toBe('object')
    expect(byName.meta?.nestedFields?.map((f) => f.name)).toEqual(['code'])

    expect(byName.milestones?.widget).toBe('object-list')
    expect(byName.milestones?.nestedFields?.map((f) => f.name)).toEqual(['name', 'hours'])

    expect(byName.authorId?.widget).toBe('relation')
    expect(resolveRelationOption(byName.authorId?.relation, 'a1')?.label).toBe('Anna Sokolova')

    expect(byName.reviewerIds?.widget).toBe('relation-multi')
    expect(byName.period?.widget).toBe('date-range')
    expect(byName.headers?.widget).toBe('record')
    expect(byName.channel?.widget).toBe('discriminated-union')
    expect(byName.channel?.discriminator).toBe('kind')
    expect(byName.channel?.unionBranches?.map((b) => b.value)).toEqual(['email', 'webhook'])

    const defaults = buildZodFormDefaults(fields)
    expect(defaults.authorId).toBe('a1')
    expect(defaults.reviewerIds).toEqual([])
    expect(defaults.headers).toEqual({})
    expect(defaults.channel).toEqual({ kind: 'email', address: '' })
    expect(defaults.slides).toBe(1)
    expect(defaults.scores).toEqual([])
    expect(defaults.meta).toEqual({ code: '' })
    expect(defaults.milestones).toEqual([])
  })

  it('validates and submits ZodForm with nested objects and number arrays', async () => {
    const onSubmit = vi.fn()
    render(
      <IntlayerProvider
        locale="en"
        isCookieEnabled={false}
      >
        <ZodForm
          schema={richSchema}
          fields={{ authorId: { relation: { options: AUTHORS } } }}
          onSubmit={onSubmit}
        />
      </IntlayerProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Title too short')).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: 'New Policy' } })
    fireEvent.change(screen.getByLabelText(/^Code/), { target: { value: 'POL-1' } })
    fireEvent.change(screen.getByLabelText(/^Address/), { target: { value: 'ops@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'New Policy',
          authorId: 'a1',
          priority: 'low',
          slides: 1,
          rating: 0,
          published: false,
          scores: [],
          tags: [],
          meta: { code: 'POL-1' },
          channel: { kind: 'email', address: 'ops@example.com' },
          milestones: [],
        }),
      )
    })
  })

  it('joins relation labels in CrudResource table and opens Details Sheet', async () => {
    render(
      <IntlayerProvider
        locale="en"
        isCookieEnabled={false}
      >
        <CrudResource
          schema={richSchema}
          fields={{ authorId: { label: 'Author', relation: { options: AUTHORS } } }}
          rows={[
            {
              id: 'rec-1',
              title: 'Existing Deck',
              authorId: 'a1',
              priority: 'high',
              slides: 14,
              rating: 4.7,
              published: true,
              scores: [9, 10],
              tags: ['Legal'],
              meta: { code: 'LEG-9' },
              reviewerIds: ['a2'],
              headers: { 'X-Env': 'prod' },
              channel: { kind: 'email', address: 'ops@example.com' },
              milestones: [{ name: 'Review', hours: 3 }],
            },
          ]}
        />
      </IntlayerProvider>,
    )

    // Joined author label is rendered in table instead of raw ID 'a1'
    expect(screen.getByText('Anna Sokolova')).toBeTruthy()

    // Open Details Sheet
    fireEvent.click(screen.getByRole('button', { name: 'Details' }))
    const sheet = await screen.findByRole('dialog')
    expect(within(sheet).getByText('LEG-9')).toBeTruthy()
    expect(within(sheet).getByText('Review')).toBeTruthy()
  })
})
