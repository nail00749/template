import { Effect, Schema } from 'effect'
import { createEmailSchema, createUrlSchema } from '@/shared/lib/schemas'
import type { AuditLogEntry } from '@/shared/ui/audit-log'

export const DEMO_AUTHORS = [
  {
    value: 'author-1',
    label: 'Анна Соколова',
    badge: 'Legal Lead',
    description: 'Руководитель юридического департамента · sokolova@proback.ru',
  },
  {
    value: 'author-2',
    label: 'Дмитрий Волков',
    badge: 'Finance',
    description: 'Финансовый контролёр · volkov@proback.ru',
  },
  {
    value: 'author-3',
    label: 'Елена Орлова',
    badge: 'Product',
    description: 'Продакт-менеджер шаблонов · orlova@proback.ru',
  },
] as const

export const DEMO_CRUD_SCHEMA = Schema.Struct({
  title: Schema.String.pipe(Schema.check(Schema.isMinLength(2, { message: 'Минимум 2 символа' }))),
  authorId: Schema.String.pipe(Schema.check(Schema.isMinLength(1, { message: 'Выберите автора' }))),
  reviewerIds: Schema.Array(Schema.String).pipe(
    Schema.withDecodingDefault(Effect.succeed([] as readonly string[])),
  ),
  department: Schema.Literals(['legal', 'finance', 'marketing']),
  accessMode: Schema.Literals(['internal', 'public', 'restricted']).pipe(
    Schema.withDecodingDefault(Effect.succeed('internal' as const)),
  ),
  slidesLimit: Schema.Int.pipe(
    Schema.check(Schema.isGreaterThanOrEqualTo(1), Schema.isLessThanOrEqualTo(100)),
  ),
  rating: Schema.Number.pipe(
    Schema.check(
      Schema.isGreaterThanOrEqualTo(0),
      Schema.isLessThanOrEqualTo(5),
      Schema.isMultipleOf(0.1),
    ),
  ),
  coverage: Schema.Int.pipe(
    Schema.check(Schema.isGreaterThanOrEqualTo(0), Schema.isLessThanOrEqualTo(100)),
    Schema.withDecodingDefault(Effect.succeed(80)),
  ),
  activePeriod: Schema.optional(
    Schema.Struct({
      from: Schema.optional(Schema.Date),
      to: Schema.optional(Schema.Date),
    }),
  ),
  active: Schema.Boolean.pipe(Schema.withDecodingDefault(Effect.succeed(true))),
  scores: Schema.Array(
    Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(1), Schema.isLessThanOrEqualTo(10))),
  ).pipe(Schema.withDecodingDefault(Effect.succeed([] as readonly number[]))),
  tags: Schema.Array(Schema.String).pipe(
    Schema.withDecodingDefault(Effect.succeed([] as readonly string[])),
  ),
  headers: Schema.Record(Schema.String, Schema.String).pipe(
    Schema.withDecodingDefault(Effect.succeed({} as Readonly<Record<string, string>>)),
  ),
  notification: Schema.Union([
    Schema.Struct({
      kind: Schema.Literal('email'),
      address: createEmailSchema('Некорректный email'),
    }),
    Schema.Struct({
      kind: Schema.Literal('webhook'),
      url: createUrlSchema('Некорректный URL'),
    }),
  ]),
  metadata: Schema.Struct({
    code: Schema.String.pipe(Schema.check(Schema.isMinLength(2, { message: 'Минимум 2 символа' }))),
    budgetWeight: Schema.Number.pipe(
      Schema.check(
        Schema.isGreaterThanOrEqualTo(0),
        Schema.isLessThanOrEqualTo(1),
        Schema.isMultipleOf(0.05),
      ),
    ),
  }),
  milestones: Schema.Array(
    Schema.Struct({
      stage: Schema.String.pipe(Schema.check(Schema.isMinLength(1))),
      hours: Schema.Int.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(1))),
    }),
  ).pipe(
    Schema.withDecodingDefault(
      Effect.succeed([] as ReadonlyArray<{ readonly stage: string; readonly hours: number }>),
    ),
  ),
})

export type DemoCrudRecord = typeof DEMO_CRUD_SCHEMA.Type & { id: string }

export const INITIAL_CRUD_ROWS: DemoCrudRecord[] = [
  {
    id: 'res-1',
    title: 'NDA Standard Kit',
    authorId: 'author-1',
    reviewerIds: ['author-2', 'author-3'],
    department: 'legal',
    accessMode: 'internal',
    slidesLimit: 12,
    rating: 4.8,
    coverage: 92,
    activePeriod: {
      from: new Date('2026-01-01T00:00:00.000Z'),
      to: new Date('2026-12-31T00:00:00.000Z'),
    },
    active: true,
    scores: [9, 10, 9],
    tags: ['NDA', '2026'],
    headers: { 'X-Team': 'legal', 'X-Region': 'RU' },
    notification: { kind: 'email', address: 'legal@proback.ru' },
    metadata: { code: 'LEG-01', budgetWeight: 0.35 },
    milestones: [
      { stage: 'Юридическое ревью', hours: 4 },
      { stage: 'Финальная верстка', hours: 2 },
    ],
  },
  {
    id: 'res-2',
    title: 'Quarterly Board Pack',
    authorId: 'author-2',
    reviewerIds: ['author-1'],
    department: 'finance',
    accessMode: 'restricted',
    slidesLimit: 28,
    rating: 4.5,
    coverage: 76,
    activePeriod: {
      from: new Date('2026-10-01T00:00:00.000Z'),
      to: new Date('2026-12-31T00:00:00.000Z'),
    },
    active: true,
    scores: [8, 9],
    tags: ['Board', 'KPI'],
    headers: { 'X-Team': 'finance' },
    notification: { kind: 'webhook', url: 'https://hooks.proback.ru/board' },
    metadata: { code: 'FIN-04', budgetWeight: 0.65 },
    milestones: [{ stage: 'Сбор метрик Q4', hours: 6 }],
  },
]

export function createInitialAuditEntries(): Record<string, AuditLogEntry[]> {
  return {
    'res-1': [
      {
        id: 'audit-1',
        action: 'updated',
        actor: { id: 'author-1', name: 'Анна Соколова', role: 'Legal' },
        timestamp: '2026-12-30T11:40:00Z',
        changes: [
          { field: 'slidesLimit', label: 'Слайдов', before: 10, after: 12 },
          { field: 'rating', label: 'Рейтинг', before: 4.6, after: 4.8 },
        ],
        meta: { source: 'web-admin' },
      },
      {
        id: 'audit-2',
        action: 'created',
        actor: { id: 'author-2', name: 'Дмитрий Волков', role: 'Finance' },
        timestamp: '2026-12-28T09:15:00Z',
      },
    ],
    'res-2': [
      {
        id: 'audit-3',
        action: 'locked',
        actor: { id: 'author-1', name: 'Анна Соколова', role: 'Legal' },
        timestamp: '2026-12-30T10:05:00Z',
        meta: { transport: 'redis-ws' },
      },
      {
        id: 'audit-4',
        action: 'created',
        actor: { id: 'author-2', name: 'Дмитрий Волков', role: 'Finance' },
        timestamp: '2026-12-29T14:20:00Z',
      },
    ],
  }
}
