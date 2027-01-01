import { useMemo } from 'react'
import { ArchiveIcon, DownloadIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card'
import { TruncatedCell } from '@/shared/ui/cells/TruncatedCell'
import { DataGrid, type DataGridColumnDef } from '@/shared/ui/DataGrid'
import { toast } from '@/shared/ui/toast'

interface ShowcaseRow {
  id: string
  name: string
  category: string
  owner: string
  slides: number
  status: 'active' | 'draft'
}

const DEMO_ROWS: ShowcaseRow[] = [
  {
    id: 'tpl-1',
    name: 'Corporate Q4 Deck',
    category: 'Executive',
    owner: 'A. Petrov',
    slides: 24,
    status: 'active',
  },
  {
    id: 'tpl-2',
    name: 'Legal Compliance Brief',
    category: 'Legal',
    owner: 'M. Sokolova',
    slides: 16,
    status: 'active',
  },
  {
    id: 'tpl-3',
    name: 'Product Launch 2026',
    category: 'Marketing',
    owner: 'D. Volkov',
    slides: 32,
    status: 'draft',
  },
  {
    id: 'tpl-4',
    name: 'Board Review Template',
    category: 'Finance',
    owner: 'E. Orlova',
    slides: 18,
    status: 'active',
  },
]

export function UiKitDataGridSection() {
  const content = useIntlayer('ui-kit-page')

  const columns = useMemo<Array<DataGridColumnDef<ShowcaseRow>>>(
    () => [
      {
        accessorKey: 'name',
        header: 'Template',
        size: 220,
        cell: ({ getValue }) => <TruncatedCell value={getValue<string>()} />,
      },
      {
        accessorKey: 'category',
        header: 'Category',
        size: 140,
        cell: ({ getValue }) => <TruncatedCell value={getValue<string>()} />,
      },
      {
        accessorKey: 'owner',
        header: 'Owner',
        size: 140,
        cell: ({ getValue }) => <TruncatedCell value={getValue<string>()} />,
      },
      {
        accessorKey: 'slides',
        header: 'Slides',
        size: 100,
        meta: { align: 'right' },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        size: 110,
        cell: ({ getValue }) => {
          const status = getValue<string>()
          return <Badge variant={status === 'active' ? 'default' : 'secondary'}>{status}</Badge>
        },
      },
    ],
    [],
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{content.sectionGrid}</CardTitle>
      </CardHeader>
      <CardContent>
        <DataGrid
          columns={columns}
          rows={DEMO_ROWS}
          clientSide
          enableGlobalFilter
          enableColumnVisibility
          enableDensityToggle
          enableRowSelection
          storageKey="ui-kit-demo"
          bulkActionsPosition="floating"
          bulkActions={(selected, clearSelection) => (
            <>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  toast.success(`Экспортировано строк: ${selected.length}`)
                  clearSelection()
                }}
              >
                <DownloadIcon className="size-3.5" />
                <span>{content.exportSelected}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => {
                  toast.warning(`Архивировано строк: ${selected.length}`)
                  clearSelection()
                }}
              >
                <ArchiveIcon className="size-3.5" />
                <span>{content.archiveSelected}</span>
              </Button>
            </>
          )}
        />
      </CardContent>
    </Card>
  )
}
