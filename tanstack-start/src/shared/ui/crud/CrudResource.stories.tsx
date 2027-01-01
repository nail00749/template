import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Schema } from 'effect'
import { CrudResource } from './CrudResource'

const demoSchema = Schema.Struct({
  title: Schema.String.pipe(
    Schema.check(Schema.isMinLength(2)),
    Schema.annotate({ description: 'Название шаблона' }),
  ),
  department: Schema.Literals(['Legal', 'Finance', 'Marketing', 'Executive']).pipe(
    Schema.annotate({ description: 'Отдел' }),
  ),
  slides: Schema.Int.pipe(
    Schema.check(Schema.isGreaterThanOrEqualTo(1), Schema.isLessThanOrEqualTo(200)),
    Schema.annotate({ description: 'Слайдов' }),
  ),
  active: Schema.Boolean.pipe(Schema.annotate({ description: 'Активен' })),
  tags: Schema.Array(Schema.String).pipe(Schema.annotate({ description: 'Теги' })),
})

type DemoRow = typeof demoSchema.Type & { id: string }

const INITIAL_ROWS: DemoRow[] = [
  {
    id: 'tpl-1',
    title: 'Corporate Q4 Deck',
    department: 'Executive',
    slides: 24,
    active: true,
    tags: ['Board', 'Q4'],
  },
  {
    id: 'tpl-2',
    title: 'NDA Standard Kit',
    department: 'Legal',
    slides: 12,
    active: true,
    tags: ['Legal', 'NDA'],
  },
  {
    id: 'tpl-3',
    title: 'Product Launch 2026',
    department: 'Marketing',
    slides: 36,
    active: false,
    tags: ['Launch', 'Promo'],
  },
]

const meta = {
  title: 'Data/CrudResource (Effect Schema)',
  tags: ['autodocs'],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const InteractiveCrud: Story = {
  render: function CrudDemo() {
    const [rows, setRows] = useState<DemoRow[]>(INITIAL_ROWS)

    return (
      <CrudResource
        abacResource="storybook-templates"
        lockResource="storybook-templates"
        title="Шаблоны презентаций"
        schema={demoSchema}
        rows={rows}
        onCreate={(values) => {
          setRows((prev) => [{ ...values, id: `tpl-${Date.now()}` }, ...prev])
        }}
        onUpdate={(id, values) => {
          setRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...values } : row)))
        }}
        onDelete={(target) => {
          setRows((prev) => prev.filter((row) => row.id !== target.id))
        }}
      />
    )
  },
}
