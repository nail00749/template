import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Effect, Schema, SchemaGetter } from 'effect'
import { IntlayerProvider } from 'react-intlayer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createEmailSchema, createUrlSchema, fileSchema } from '@/shared/lib/schemas'
import {
  CrudResource,
  SchemaForm,
  buildSchemaFormDefaults,
  introspectSchema,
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

const richSchema = Schema.Struct({
  title: Schema.String.pipe(Schema.check(Schema.isMinLength(2, { message: 'Title too short' }))),
  authorId: Schema.String.pipe(Schema.check(Schema.isMinLength(1))),
  priority: Schema.Literals(['low', 'high']),
  slides: Schema.Int.pipe(
    Schema.check(Schema.isGreaterThanOrEqualTo(1), Schema.isLessThanOrEqualTo(100)),
  ),
  rating: Schema.Number.pipe(
    Schema.check(
      Schema.isGreaterThanOrEqualTo(0),
      Schema.isLessThanOrEqualTo(5),
      Schema.isMultipleOf(0.1),
    ),
  ),
  published: Schema.Boolean.pipe(Schema.withDecodingDefault(Effect.succeed(false))),
  scores: Schema.Array(Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(1)))).pipe(
    Schema.withDecodingDefault(Effect.succeed([] as readonly number[])),
  ),
  tags: Schema.Array(Schema.String).pipe(
    Schema.withDecodingDefault(Effect.succeed([] as readonly string[])),
  ),
  meta: Schema.Struct({
    code: Schema.String.pipe(Schema.check(Schema.isMinLength(2))),
  }),
  period: Schema.optional(
    Schema.Struct({
      from: Schema.optional(Schema.Date),
      to: Schema.optional(Schema.Date),
    }),
  ),
  reviewerIds: Schema.Array(Schema.String).pipe(
    Schema.withDecodingDefault(Effect.succeed([] as readonly string[])),
  ),
  headers: Schema.Record(Schema.String, Schema.String).pipe(
    Schema.withDecodingDefault(Effect.succeed({} as Readonly<Record<string, string>>)),
  ),
  channel: Schema.optional(
    Schema.Union([
      Schema.Struct({ kind: Schema.Literal('email'), address: createEmailSchema() }),
      Schema.Struct({ kind: Schema.Literal('webhook'), url: createUrlSchema() }),
    ]),
  ),
  milestones: Schema.Array(
    Schema.Struct({
      name: Schema.String.pipe(Schema.check(Schema.isMinLength(1))),
      hours: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(1))),
    }),
  ).pipe(
    Schema.withDecodingDefault(
      Effect.succeed([] as ReadonlyArray<{ readonly name: string; readonly hours: number }>),
    ),
  ),
})

afterEach(() => {
  cleanup()
})

describe('Effect Schema CRUD & Form builder (advanced types & relations)', () => {
  it('introspects ints, decimals, number-list, nested objects, object-list and relations', () => {
    const fields = introspectSchema(richSchema, {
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

    const defaults = buildSchemaFormDefaults(fields)
    expect(defaults.authorId).toBe('a1')
    expect(defaults.reviewerIds).toEqual([])
    expect(defaults.headers).toEqual({})
    expect(defaults.channel).toEqual({ kind: 'email', address: '' })
    expect(defaults.slides).toBe(1)
    expect(defaults.scores).toEqual([])
    expect(defaults.meta).toEqual({ code: '' })
    expect(defaults.milestones).toEqual([])
  })

  it('validates and submits SchemaForm with nested objects and number arrays', async () => {
    const onSubmit = vi.fn()
    render(
      <IntlayerProvider
        locale="en"
        isCookieEnabled={false}
      >
        <SchemaForm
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

  it('introspects fileSchema as file widget and Schema.Array(fileSchema) as files widget', () => {
    const uploadSchema = Schema.Struct({
      document: fileSchema,
      attachments: Schema.Array(fileSchema),
    })

    const fields = introspectSchema(uploadSchema)
    const byName = Object.fromEntries(fields.map((f) => [f.name, f]))

    expect(byName.document?.widget).toBe('file')
    expect(byName.attachments?.widget).toBe('files')
  })

  it('displays field errors for async Effect schemas in SchemaForm', async () => {
    const asyncSlug = Schema.String.pipe(
      Schema.decodeTo(Schema.String, {
        decode: SchemaGetter.checkEffect((value) =>
          Effect.promise(async () => {
            await Promise.resolve()
            return value === 'taken' ? 'Slug already taken' : true
          }),
        ),
        encode: SchemaGetter.passthrough(),
      }),
    )

    const asyncSchema = Schema.Struct({
      slug: asyncSlug,
    })

    const onSubmit = vi.fn()
    render(
      <IntlayerProvider
        locale="en"
        isCookieEnabled={false}
      >
        <SchemaForm
          schema={asyncSchema}
          initialValues={{ slug: 'taken' }}
          onSubmit={onSubmit}
        />
      </IntlayerProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Slug already taken')).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText(/^Slug/), { target: { value: 'available' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ slug: 'available' })
    })
  })
})
