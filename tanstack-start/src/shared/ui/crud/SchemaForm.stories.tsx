import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Schema } from 'effect'
import { createEmailSchema, createIsoDateSchema } from '@/shared/lib/schemas'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { toast } from '@/shared/ui/toast'
import { SchemaForm } from './schema-form/SchemaForm'

const fullWidgetSchema = Schema.Struct({
  title: Schema.String.pipe(
    Schema.check(Schema.isMinLength(3, { message: 'Минимум 3 символа' })),
    Schema.annotate({ description: 'Название шаблона' }),
  ),
  ownerEmail: createEmailSchema('Введите корректный email').pipe(
    Schema.annotate({ description: 'Email владельца' }),
  ),
  authorId: Schema.String.pipe(
    Schema.check(Schema.isMinLength(1, { message: 'Выберите автора' })),
    Schema.annotate({ description: 'Автор (Relation Combobox)' }),
  ),
  reviewerIds: Schema.Array(Schema.String).pipe(
    Schema.check(Schema.isMinLength(1, { message: 'Выберите хотя бы 1 ревьюера' })),
    Schema.annotate({ description: 'Ревьюеры (Multi-Relation)' }),
  ),
  department: Schema.Literals(['Legal', 'Finance', 'Marketing', 'Executive']).pipe(
    Schema.annotate({ description: 'Отдел' }),
  ),
  slides: Schema.Int.pipe(
    Schema.check(Schema.isGreaterThanOrEqualTo(1), Schema.isLessThanOrEqualTo(200)),
    Schema.annotate({ description: 'Количество слайдов (int)' }),
  ),
  budget: Schema.Number.pipe(
    Schema.check(Schema.isGreaterThanOrEqualTo(0), Schema.isLessThanOrEqualTo(50000)),
    Schema.annotate({ description: 'Бюджет $ (decimal)' }),
  ),
  publishDate: createIsoDateSchema().pipe(
    Schema.annotate({ description: 'Дата публикации (Temporal)' }),
  ),
  active: Schema.Boolean.pipe(Schema.annotate({ description: 'Активный шаблон' })),
  tags: Schema.Array(Schema.String.pipe(Schema.check(Schema.isMinLength(2)))).pipe(
    Schema.check(Schema.isMinLength(1, { message: 'Добавьте минимум 1 тег' })),
    Schema.annotate({ description: 'Теги' }),
  ),
  breakpoints: Schema.Array(Schema.Int).pipe(
    Schema.annotate({ description: 'Контрольные точки (number[])' }),
  ),
  metadata: Schema.Record(Schema.String, Schema.String).pipe(
    Schema.annotate({ description: 'Метаданные (key-value)' }),
  ),
  description: Schema.optional(Schema.String.pipe(Schema.check(Schema.isMaxLength(300)))).pipe(
    Schema.annotate({ description: 'Описание' }),
  ),
})

const readOnlySchema = Schema.Struct({
  title: fullWidgetSchema.fields.title,
  department: fullWidgetSchema.fields.department,
  slides: fullWidgetSchema.fields.slides,
  active: fullWidgetSchema.fields.active,
  tags: fullWidgetSchema.fields.tags,
})

const AUTHOR_OPTIONS = [
  { value: 'u1', label: 'Анна Кузнецова', description: 'Legal Lead' },
  { value: 'u2', label: 'Дмитрий Волков', description: 'Finance Director' },
  { value: 'u3', label: 'Елена Смирнова', description: 'Head of Marketing' },
] as const

const meta = {
  title: 'Forms/SchemaForm Auto-Builder',
  tags: ['autodocs'],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const AllFieldWidgets: Story = {
  render: function AllWidgetsDemo() {
    const [result, setResult] = useState<typeof fullWidgetSchema.Type | null>(null)

    return (
      <div className="grid max-w-3xl gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Автогенерация формы из одной Effect Schema</CardTitle>
            <CardDescription>
              Поддерживает int/decimal, email, Temporal ISO date, tags, number[], key-value record,
              одиночный и множественный relation combobox с автовалидацией.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SchemaForm
              schema={fullWidgetSchema}
              columns={2}
              initialValues={{
                title: 'Corporate Q4 Deck',
                ownerEmail: 'anna@proback.ru',
                authorId: 'u1',
                reviewerIds: ['u2'],
                department: 'Executive',
                slides: 24,
                budget: 1250.5,
                publishDate: '2026-12-30',
                active: true,
                tags: ['Board', 'Q4'],
                breakpoints: [10, 24],
                metadata: { region: 'EU', tier: 'enterprise' },
                description: 'Квартальная презентация для совета директоров.',
              }}
              fields={{
                authorId: {
                  widget: 'relation',
                  relation: { options: AUTHOR_OPTIONS },
                },
                reviewerIds: {
                  widget: 'relation-multi',
                  relation: { options: AUTHOR_OPTIONS },
                },
                description: { widget: 'textarea' },
              }}
              onSubmit={(values) => {
                setResult(values)
                toast.success('SchemaForm прошла валидацию')
              }}
            />
          </CardContent>
        </Card>

        {result && (
          <pre className="overflow-auto rounded-xl border border-border bg-muted/40 p-4 text-xs">
            {JSON.stringify(result, null, 2)}
          </pre>
        )}
      </div>
    )
  },
}

export const ReadOnlyLockedState: Story = {
  render: () => (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle className="text-base">Режим только для чтения (чужая блокировка)</CardTitle>
        <CardDescription>
          Блокирует все контролы, включая Base UI Select/Switch/TagsInput, в том числе в Safari.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <SchemaForm
          schema={readOnlySchema}
          readOnly
          initialValues={{
            title: 'NDA Standard Kit',
            department: 'Legal',
            slides: 12,
            active: true,
            tags: ['Legal', 'NDA'],
          }}
          onSubmit={() => undefined}
        />
      </CardContent>
    </Card>
  ),
}
