import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { z } from 'zod'
import { CrudResource } from './CrudResource'

const demoSchema = z.object({
  title: z.string().min(2).describe('Название шаблона'),
  department: z.enum(['Legal', 'Finance', 'Marketing', 'Executive']).describe('Отдел'),
  slides: z.number().int().min(1).max(200).describe('Слайдов'),
  active: z.boolean().describe('Активен'),
  tags: z.array(z.string()).describe('Теги'),
})

type DemoRow = z.infer<typeof demoSchema> & { id: string }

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
  title: 'Data/CrudResource (Zod v4)',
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
