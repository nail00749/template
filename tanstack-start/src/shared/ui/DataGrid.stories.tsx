import { useMemo, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { RowSelectionState } from '@tanstack/react-table'
import { ArchiveIcon, DownloadIcon } from 'lucide-react'
import { Badge } from './badge'
import { Button } from './button'
import { TruncatedCell } from './cells/TruncatedCell'
import { DataGrid, type DataGridColumnDef } from './DataGrid'
import { StatusBadge } from './status-badge'
import { toast } from './toast'

interface TemplateItem {
  id: string
  name: string
  department: string
  slides: number
  status: 'active' | 'draft' | 'locked'
  updatedAt: string
}

const SAMPLE_ROWS: TemplateItem[] = [
  {
    id: 't-1',
    name: 'Corporate Q4 Board Presentation — Executive Summary & Financials',
    department: 'Executive',
    slides: 28,
    status: 'active',
    updatedAt: '30.12.2026',
  },
  {
    id: 't-2',
    name: 'Mutual NDA Standard Agreement Kit (EN/RU)',
    department: 'Legal',
    slides: 12,
    status: 'locked',
    updatedAt: '29.12.2026',
  },
  {
    id: 't-3',
    name: 'Product Launch 2026 Go-to-Market Deck',
    department: 'Marketing',
    slides: 42,
    status: 'active',
    updatedAt: '28.12.2026',
  },
  {
    id: 't-4',
    name: 'Annual Risk & Compliance Audit Brief',
    department: 'Legal',
    slides: 19,
    status: 'draft',
    updatedAt: '26.12.2026',
  },
  {
    id: 't-5',
    name: 'FY2027 Budget Allocation & Forecast Model',
    department: 'Finance',
    slides: 34,
    status: 'active',
    updatedAt: '24.12.2026',
  },
]

const meta = {
  title: 'Data/DataGrid',
  tags: ['autodocs'],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const InteractiveGrid: Story = {
  render: function InteractiveGridDemo() {
    const [rowSelection, setRowSelection] = useState<RowSelectionState>({})

    const columns = useMemo<Array<DataGridColumnDef<TemplateItem>>>(
      () => [
        {
          accessorKey: 'name',
          header: 'Название шаблона',
          size: 280,
          cell: ({ row }) => <TruncatedCell value={row.original.name} />,
        },
        {
          accessorKey: 'department',
          header: 'Отдел',
          size: 130,
          cell: ({ row }) => <Badge variant="outline">{row.original.department}</Badge>,
        },
        {
          accessorKey: 'slides',
          header: 'Слайдов',
          size: 100,
          cell: ({ row }) => <span className="tabular-nums">{row.original.slides}</span>,
        },
        {
          accessorKey: 'status',
          header: 'Статус',
          size: 150,
          cell: ({ row }) => {
            const st = row.original.status
            if (st === 'active') return <StatusBadge tone="success">Активен</StatusBadge>
            if (st === 'locked') {
              return (
                <StatusBadge
                  tone="warning"
                  pulse
                >
                  Редактируется
                </StatusBadge>
              )
            }
            return <StatusBadge tone="neutral">Черновик</StatusBadge>
          },
        },
        {
          accessorKey: 'updatedAt',
          header: 'Обновлён',
          size: 120,
        },
      ],
      [],
    )

    return (
      <DataGrid
        rows={SAMPLE_ROWS}
        columns={columns}
        clientSide
        getRowId={(row) => row.id}
        enableGlobalFilter
        enableColumnVisibility
        enableDensityToggle
        enableRowSelection
        rowSelection={rowSelection}
        onRowSelectionChange={setRowSelection}
        bulkActionsPosition="floating"
        bulkActions={(selectedRows, clearSelection) => (
          <>
            <Button
              size="xs"
              variant="outline"
              onClick={() => {
                toast.info(`Экспорт CSV (${selectedRows.length} шт.)`)
                clearSelection()
              }}
            >
              <DownloadIcon className="size-3.5" />
              Экспорт
            </Button>
            <Button
              size="xs"
              variant="destructive"
              onClick={() => {
                toast.warning(`Архивировано: ${selectedRows.length} шт.`)
                clearSelection()
              }}
            >
              <ArchiveIcon className="size-3.5" />
              Архивировать
            </Button>
          </>
        )}
      />
    )
  },
}

export const LoadingSkeleton: Story = {
  render: () => (
    <DataGrid
      rows={[]}
      columns={[
        { accessorKey: 'name', header: 'Название', size: 220 },
        { accessorKey: 'department', header: 'Отдел', size: 140 },
        { accessorKey: 'status', header: 'Статус', size: 140 },
      ]}
      isLoading
    />
  ),
}
