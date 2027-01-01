import { InboxIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useIntlayer } from 'react-intlayer'
import type { ReactNode } from 'react'
import type { Row, RowData, Table } from '@tanstack/react-table'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { TableHeader, TableRow } from '@/shared/ui/table'
import { DataGridBody } from './DataGridBody'
import { DataGridColumnHeader } from './DataGridColumnHeader'
import type { DataGridColumnDef, DataGridDensity, DataGridFeatures, DataGridRowLink } from './types'

const DEFAULT_COLUMN_SIZE = 150

function getColumnSize<T extends RowData>(column: DataGridColumnDef<T>): number {
  const size = column.size
  return typeof size === 'number' ? size : DEFAULT_COLUMN_SIZE
}

function getTableMinWidth<T extends RowData>(columns: Array<DataGridColumnDef<T>>): number {
  return columns.reduce<number>((sum, column) => sum + getColumnSize(column), 0)
}

export interface DataGridTableProps<T extends RowData> {
  table: Table<DataGridFeatures, T>
  resolvedColumns: Array<DataGridColumnDef<T>>
  visibleRows: Array<Row<DataGridFeatures, T>>
  rowCount: number
  isLoading?: boolean
  isFetching?: boolean
  showSkeleton: boolean
  isEmpty: boolean
  emptyContent?: ReactNode
  hasActiveFilters: boolean
  onResetFilters: () => void
  resolvedMaxHeight?: string
  stickyHeader: boolean
  sortingCount: number
  resizeDeltaOffset: number | null
  density: DataGridDensity
  cellDensityClass: string
  clientSide: boolean
  enableColumnPinning: boolean
  enableColumnVisibility: boolean
  pageSize: number
  hasExpandableRows: boolean
  renderSubRow?: (row: T) => ReactNode
  rowLink?: DataGridRowLink<T>
}

export function DataGridTable<T extends RowData>({
  table,
  resolvedColumns,
  visibleRows,
  rowCount,
  isLoading,
  isFetching,
  showSkeleton,
  isEmpty,
  emptyContent,
  hasActiveFilters,
  onResetFilters,
  resolvedMaxHeight,
  stickyHeader,
  sortingCount,
  resizeDeltaOffset,
  density,
  cellDensityClass,
  clientSide,
  enableColumnPinning,
  enableColumnVisibility,
  pageSize,
  hasExpandableRows,
  renderSubRow,
  rowLink,
}: DataGridTableProps<T>) {
  const content = useIntlayer('shared-ui-data-grid')
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = scrollContainerRef.current
    if (!el) {
      return
    }

    const syncScrollAttributes = () => {
      el.dataset.scrolledY = el.scrollTop > 1 ? 'true' : 'false'
      el.dataset.scrolledXStart = el.scrollLeft > 1 ? 'true' : 'false'
      el.dataset.scrolledXEnd =
        el.scrollWidth - el.clientWidth - el.scrollLeft > 1 ? 'true' : 'false'
    }

    syncScrollAttributes()
    el.addEventListener('scroll', syncScrollAttributes, { passive: true })

    let observer: ResizeObserver | undefined
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(syncScrollAttributes)
      observer.observe(el)
    }

    return () => {
      el.removeEventListener('scroll', syncScrollAttributes)
      observer?.disconnect()
    }
  }, [rowCount, resolvedColumns.length])

  const emptyMessage =
    emptyContent ??
    (hasActiveFilters ? (
      <div className="flex flex-col items-center gap-2.5">
        <span>{content.noFilteredData}</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onResetFilters}
        >
          {content.resetFilters}
        </Button>
      </div>
    ) : (
      content.noData.value
    ))

  return (
    <div
      className="relative isolate grid min-h-[200px] overflow-hidden rounded-xl border border-border bg-card/95 text-card-foreground shadow-sm"
      aria-busy={Boolean(isLoading || isFetching)}
    >
      {isFetching && !showSkeleton && (
        <>
          <span
            className="sr-only"
            role="status"
          >
            {content.updating}
          </span>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-40 h-0.5 overflow-hidden bg-primary/15"
          >
            <div className="h-full w-1/3 animate-[datagrid-indeterminate_1.1s_ease-in-out_infinite] bg-primary" />
          </div>
        </>
      )}

      {isEmpty ? (
        <div
          className="flex min-w-0 flex-col items-center justify-center gap-3 px-6 py-12 text-center text-sm text-muted-foreground"
          role="status"
        >
          <InboxIcon
            className="size-10"
            aria-hidden="true"
          />
          <div>{emptyMessage}</div>
        </div>
      ) : (
        <div
          ref={scrollContainerRef}
          data-slot="table-container"
          className="group/grid-scroll relative w-full min-w-0 overflow-auto"
          style={resolvedMaxHeight ? { maxHeight: resolvedMaxHeight } : undefined}
        >
          <table
            data-slot="table"
            className="w-full table-fixed caption-bottom text-sm"
            style={{
              minWidth: getTableMinWidth(resolvedColumns),
            }}
          >
            <TableHeader
              className={cn(
                stickyHeader &&
                  'sticky top-0 z-20 [&_tr]:border-b-0 after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-border group-data-[scrolled-y=true]/grid-scroll:shadow-sm',
              )}
            >
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow
                  key={headerGroup.id}
                  className="hover:bg-transparent"
                >
                  {headerGroup.headers.map((header) => (
                    <DataGridColumnHeader
                      key={header.id}
                      header={header}
                      table={table}
                      sortingCount={sortingCount}
                      resizeDeltaOffset={resizeDeltaOffset}
                      density={density}
                      stickyHeader={stickyHeader}
                      clientSide={clientSide}
                      enableColumnPinning={enableColumnPinning}
                      enableColumnVisibility={enableColumnVisibility}
                    />
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <DataGridBody
              table={table}
              visibleRows={visibleRows}
              showSkeleton={showSkeleton}
              isEmpty={isEmpty}
              pageSize={pageSize}
              cellDensityClass={cellDensityClass}
              hasExpandableRows={hasExpandableRows}
              renderSubRow={renderSubRow}
              rowLink={rowLink}
            />
          </table>
        </div>
      )}
    </div>
  )
}
