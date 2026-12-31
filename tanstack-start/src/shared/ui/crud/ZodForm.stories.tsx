import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { z } from 'zod'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { toast } from '@/shared/ui/toast'
import { ZodForm } from './ZodForm'

const fullWidgetSchema = z.object({
  title: z.string().min(3, 'Минимум 3 символа').describe('Название шаблона'),
  ownerEmail: z.string().email('Введите корректный email').describe('Email владельца'),
  authorId: z.string().min(1, 'Выберите автора').describe('Автор (Relation Combobox)'),
  reviewerIds: z
    .array(z.string())
    .min(1, 'Выберите хотя бы 1 ревьюера')
    .describe('Ревьюеры (Multi-Relation)'),
  department: z.enum(['Legal', 'Finance', 'Marketing', 'Executive']).describe('Отдел'),
  slides: z.number().int().min(1).max(200).describe('Количество слайдов (int)'),
  budget: z.number().min(0).max(50000).describe('Бюджет $ (decimal)'),
  publishDate: z.iso.date().describe('Дата публикации (Temporal)'),
  active: z.boolean().describe('Активный шаблон'),
  tags: z.array(z.string().min(2)).min(1, 'Добавьте минимум 1 тег').describe('Теги'),
  breakpoints: z.array(z.number().int()).describe('Контрольные точки (number[])'),
  metadata: z.record(z.string(), z.string()).describe('Метаданные (key-value)'),
  description: z.string().max(300).optional().describe('Описание'),
})

const AUTHOR_OPTIONS = [
  { value: 'u1', label: 'Анна Кузнецова', description: 'Legal Lead' },
  { value: 'u2', label: 'Дмитрий Волков', description: 'Finance Director' },
  { value: 'u3', label: 'Елена Смирнова', description: 'Head of Marketing' },
] as const

const meta = {
  title: 'Forms/ZodForm Auto-Builder',
  tags: ['autodocs'],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const AllFieldWidgets: Story = {
  render: function AllWidgetsDemo() {
    const [result, setResult] = useState<z.infer<typeof fullWidgetSchema> | null>(null)

    return (
      <div className="grid max-w-3xl gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Автогенерация формы из одной Zod v4 схемы</CardTitle>
            <CardDescription>
              Поддерживает int/decimal, email, Temporal ISO date, tags, number[], key-value record,
              одиночный и множественный relation combobox с автовалидацией.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ZodForm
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
                toast.success('ZodForm прошла валидацию')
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
        <ZodForm
          schema={fullWidgetSchema.pick({
            title: true,
            department: true,
            slides: true,
            active: true,
            tags: true,
          })}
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
