import { ChevronRightIcon } from 'lucide-react'
import { useMemo } from 'react'
import { useIntlayer } from 'react-intlayer'
import type { ColumnPinningState, RowData } from '@tanstack/react-table'
import { cn } from '@/shared/lib/utils'
import { Checkbox } from '@/shared/ui/checkbox'
import { EXPAND_COLUMN_ID, SELECTION_COLUMN_ID, type DataGridColumnDef } from './types'

interface UseDataGridColumnsOptions<T extends RowData> {
  columns: Array<DataGridColumnDef<T>>
  clientSide: boolean
  hasRowSelection: boolean
  hasExpandableRows: boolean
  columnPinning: ColumnPinningState
}

export function useDataGridColumns<T extends RowData>({
  columns,
  clientSide,
  hasRowSelection,
  hasExpandableRows,
  columnPinning,
}: UseDataGridColumnsOptions<T>) {
  const content = useIntlayer('shared-ui-data-grid')

  const resolvedColumns = useMemo<Array<DataGridColumnDef<T>>>(() => {
    const enhanced = columns.map((column) => {
      const filterType = column.meta?.filter?.type
      if (!clientSide || !filterType || 'filterFn' in column) {
        return column
      }
      if (filterType === 'select') {
        return { ...column, filterFn: 'multiSelect' as const }
      }
      if (filterType === 'date-range') {
        return { ...column, filterFn: 'dateRange' as const }
      }
      return column
    })

    const prefixColumns: Array<DataGridColumnDef<T>> = []

    if (hasRowSelection) {
      prefixColumns.push({
        id: SELECTION_COLUMN_ID,
        size: 44,
        minSize: 44,
        maxSize: 44,
        enableSorting: false,
        enableResizing: false,
        enableHiding: false,
        enableColumnFilter: false,
        header: ({ table: headerTable }) => (
          <Checkbox
            aria-label={content.selectAll.value}
            checked={headerTable.getIsAllPageRowsSelected()}
            indeterminate={
              headerTable.getIsSomePageRowsSelected() && !headerTable.getIsAllPageRowsSelected()
            }
            onCheckedChange={(checked) => headerTable.toggleAllPageRowsSelected(Boolean(checked))}
          />
        ),
        cell: ({ row }) => (
          <div className="flex items-center justify-center">
            <Checkbox
              aria-label={content.selectRow.value}
              checked={row.getIsSelected()}
              disabled={!row.getCanSelect()}
              onCheckedChange={(checked) => row.toggleSelected(Boolean(checked))}
            />
          </div>
        ),
      })
    }

    if (hasExpandableRows) {
      prefixColumns.push({
        id: EXPAND_COLUMN_ID,
        size: 40,
        minSize: 40,
        maxSize: 40,
        enableSorting: false,
        enableResizing: false,
        enableHiding: false,
        enableColumnFilter: false,
        header: () => null,
        cell: ({ row }) => {
          const isExpanded = row.getIsExpanded()
          return (
            <div className="flex items-center justify-center">
              <button
                type="button"
                aria-expanded={isExpanded}
                aria-label={isExpanded ? content.collapseRow.value : content.expandRow.value}
                onClick={row.getToggleExpandedHandler()}
                className="inline-flex size-6 cursor-pointer items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                <ChevronRightIcon
                  className={cn(
                    'size-4 transition-transform duration-150 ease-out',
                    isExpanded && 'rotate-90',
                  )}
                />
              </button>
            </div>
          )
        },
      })
    }

    return [...prefixColumns, ...enhanced]
  }, [
    clientSide,
    columns,
    content.collapseRow.value,
    content.expandRow.value,
    content.selectAll.value,
    content.selectRow.value,
    hasExpandableRows,
    hasRowSelection,
  ])

  const effectivePinning = useMemo<ColumnPinningState>(() => {
    const start = [...columnPinning.start]
    if (start.length > 0) {
      if (hasExpandableRows && !start.includes(EXPAND_COLUMN_ID)) {
        start.unshift(EXPAND_COLUMN_ID)
      }
      if (hasRowSelection && !start.includes(SELECTION_COLUMN_ID)) {
        start.unshift(SELECTION_COLUMN_ID)
      }
    }
    return {
      start,
      end: columnPinning.end,
    }
  }, [columnPinning.end, columnPinning.start, hasExpandableRows, hasRowSelection])

  return { resolvedColumns, effectivePinning }
}
