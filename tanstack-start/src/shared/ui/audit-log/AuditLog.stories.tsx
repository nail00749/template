import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { HistoryIcon } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { AuditLog } from './AuditLog'
import { AuditLogSheet } from './AuditLogSheet'
import type { AuditLogEntry, AuditLogLoader } from './types'

const SAMPLE_ENTRIES: readonly AuditLogEntry[] = [
  {
    id: 'aud-1',
    action: 'updated',
    actor: { id: 'u1', name: 'Анна Кузнецова', role: 'Legal Lead' },
    timestamp: '2026-12-30T15:40:00Z',
    summary: 'Обновлены квота слайдов и теги отдела',
    changes: [
      { field: 'slides', label: 'Лимит слайдов', before: 20, after: 36 },
      { field: 'department', label: 'Отдел', before: 'Ops', after: 'Legal' },
    ],
  },
  {
    id: 'aud-2',
    action: 'locked',
    actor: { id: 'u2', name: 'Дмитрий Волков', role: 'Editor' },
    timestamp: '2026-12-30T14:15:00Z',
    summary: 'Заблокировал запись на редактирование (WS + Redis)',
  },
  {
    id: 'aud-3',
    action: 'created',
    actor: { id: 'u1', name: 'Анна Кузнецова', role: 'Legal Lead' },
    timestamp: '2026-12-29T11:05:00Z',
    summary: 'Создан шаблон Corporate Q4 Deck',
  },
]

const PAGE_SIZE = 2

const mockLazyLoader: AuditLogLoader = async ({ cursor, action }) => {
  await new Promise((resolve) => setTimeout(resolve, 350))
  const filtered =
    action && action !== 'all'
      ? SAMPLE_ENTRIES.filter((entry) => entry.action === action)
      : SAMPLE_ENTRIES
  const start = cursor ? Number.parseInt(cursor, 10) : 0
  const items = filtered.slice(start, start + PAGE_SIZE)
  const nextOffset = start + items.length
  return {
    items,
    total: filtered.length,
    nextCursor: nextOffset < filtered.length ? String(nextOffset) : null,
  }
}

const meta = {
  title: 'Data/AuditLog',
  tags: ['autodocs'],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const InlineTimeline: Story = {
  render: () => <AuditLog entries={SAMPLE_ENTRIES} />,
}

export const LazySidebarSheet: Story = {
  render: function AuditLogSheetDemo() {
    const [open, setOpen] = useState(false)
    return (
      <div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setOpen(true)}
        >
          <HistoryIcon className="size-4" />
          Открыть историю изменений
        </Button>
        <AuditLogSheet
          open={open}
          onOpenChange={setOpen}
          title="Corporate Q4 Deck"
          description="Ленивая загрузка с курсорной пагинацией и фильтрацией"
          loadPage={mockLazyLoader}
        />
      </div>
    )
  },
}
