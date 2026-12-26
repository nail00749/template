import { flexRender } from '@tanstack/react-table'
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronsUpDownIcon,
  EyeOffIcon,
  MoreVerticalIcon,
  PinIcon,
  PinOffIcon,
  XIcon,
} from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import type { Header, RowData, Table } from '@tanstack/react-table'
import { cn } from '@/shared/lib/utils'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import { TableHead } from '@/shared/ui/table'
import { DataGridColumnFilter } from './DataGridColumnFilter'
import {
  DENSITY_HEADER_CLASSES,
  EXPAND_COLUMN_ID,
  getColumnLabel,
  getPinnedCellStyles,
  getPinnedEdgeClass,
  SELECTION_COLUMN_ID,
  type DataGridDensity,
  type DataGridFeatures,
} from './types'

interface DataGridColumnHeaderProps<T extends RowData> {
  header: Header<DataGridFeatures, T, unknown>
  table: Table<DataGridFeatures, T>
  sortingCount: number
  resizeDeltaOffset: number | null | undefined
  density: DataGridDensity
  stickyHeader: boolean
  clientSide: boolean
  enableColumnPinning: boolean
  enableColumnVisibility: boolean
}

function getResizeTransform(
  isResizing: boolean,
  direction: 'ltr' | 'rtl' | undefined,
  deltaOffset: number | null | undefined,
): string {
  if (!isResizing) {
    return ''
  }

  const directionMultiplier = direction === 'rtl' ? -1 : 1
  return `translateX(${directionMultiplier * (deltaOffset ?? 0)}px)`
}

export function DataGridColumnHeader<T extends RowData>({
  header,
  table,
  sortingCount,
  resizeDeltaOffset,
  density,
  stickyHeader,
  clientSide,
  enableColumnPinning,
  enableColumnVisibility,
}: DataGridColumnHeaderProps<T>) {
  const content = useIntlayer('shared-ui-data-grid')
  const column = header.column
  const isUtilityColumn = column.id === SELECTION_COLUMN_ID || column.id === EXPAND_COLUMN_ID
  const sorted = column.getIsSorted()
  const sortIndex = column.getSortIndex()
  const multiSortActive = sortingCount > 1
  const canSort = column.getCanSort()
  const canPin = enableColumnPinning && !isUtilityColumn && column.getCanPin()
  const canHide = enableColumnVisibility && !isUtilityColumn && column.getCanHide()
  const hasFilter = Boolean(column.columnDef.meta?.filter)
  const hasMenu = canPin || canHide
  const pinned = column.getIsPinned()
  const align = column.columnDef.meta?.align

  let ariaSort: 'ascending' | 'descending' | 'none' | undefined
  if (canSort) {
    if (sorted === 'asc') {
      ariaSort = 'ascending'
    } else if (sorted === 'desc') {
      ariaSort = 'descending'
    } else {
      ariaSort = 'none'
    }
  }

  const pinnedStyles = getPinnedCellStyles(column, { isHeader: true })
  const pinnedEdgeClass = getPinnedEdgeClass(column, table)
  const columnLabel = getColumnLabel(column)

  return (
    <TableHead
      key={header.id}
      colSpan={header.colSpan}
      aria-sort={ariaSort}
      data-pinned={pinned || undefined}
      className={cn(
        'group/th relative box-border select-none',
        DENSITY_HEADER_CLASSES[density],
        stickyHeader && 'sticky top-0 z-20 bg-muted/95 backdrop-blur-md',
        !stickyHeader && 'bg-muted/70',
        pinned && 'bg-muted/98 backdrop-blur-md',
        pinnedEdgeClass,
      )}
      style={pinnedStyles}
    >
      {header.isPlaceholder ? null : isUtilityColumn ? (
        <div className="flex items-center justify-center">
          {flexRender(column.columnDef.header, header.getContext())}
        </div>
      ) : (
        <div
          className={cn(
            'flex w-full min-w-0 items-center gap-1',
            align === 'right' && 'justify-end',
            align === 'center' && 'justify-center',
          )}
        >
          {canSort ? (
            <button
              type="button"
              onClick={column.getToggleSortingHandler()}
              className={cn(
                'flex min-w-0 flex-1 cursor-pointer items-center gap-1 text-left transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm',
                sorted ? 'font-semibold text-foreground' : 'text-muted-foreground',
                align === 'right' && 'justify-end text-right',
                align === 'center' && 'justify-center text-center',
              )}
            >
              <span className="truncate">
                {flexRender(column.columnDef.header, header.getContext())}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  'inline-flex shrink-0 items-center gap-0.5',
                  sorted ? 'text-primary' : 'text-muted-foreground/50',
                )}
              >
                {sorted === 'asc' && <ArrowUpIcon className="size-3.5" />}
                {sorted === 'desc' && <ArrowDownIcon className="size-3.5" />}
                {!sorted && <ChevronsUpDownIcon className="size-3.5" />}
                {multiSortActive && sortIndex >= 0 && (
                  <span className="text-[10px] font-semibold tabular-nums">{sortIndex + 1}</span>
                )}
              </span>
            </button>
          ) : (
            <span
              className={cn(
                'min-w-0 flex-1 truncate text-muted-foreground',
                align === 'right' && 'text-right',
                align === 'center' && 'text-center',
              )}
            >
              {flexRender(column.columnDef.header, header.getContext())}
            </span>
          )}

          {hasFilter && (
            <DataGridColumnFilter
              column={column}
              variant="icon"
              clientSide={clientSide}
            />
          )}

          {hasMenu && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    aria-label={`${content.columnMenu.value}: ${columnLabel}`}
                    className={cn(
                      'inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground transition-opacity hover:bg-accent hover:text-accent-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      pinned
                        ? 'opacity-100 text-primary'
                        : 'pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 bg-muted/95 opacity-0 shadow-[-6px_0_8px_var(--color-muted)] group-hover/th:pointer-events-auto group-hover/th:opacity-100 focus-visible:pointer-events-auto',
                    )}
                  >
                    {pinned ? (
                      <PinIcon className="size-3" />
                    ) : (
                      <MoreVerticalIcon className="size-3.5" />
                    )}
                  </button>
                }
              />
              <DropdownMenuContent
                align="end"
                className="w-48"
              >
                {canSort && (
                  <>
                    <DropdownMenuItem onClick={() => column.toggleSorting(false)}>
                      <ArrowUpIcon className="size-4" />
                      {content.sortAsc}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => column.toggleSorting(true)}>
                      <ArrowDownIcon className="size-4" />
                      {content.sortDesc}
                    </DropdownMenuItem>
                    {sorted && (
                      <DropdownMenuItem onClick={() => column.clearSorting()}>
                        <XIcon className="size-4" />
                        {content.clearSort}
                      </DropdownMenuItem>
                    )}
                    {(canPin || canHide) && <DropdownMenuSeparator />}
                  </>
                )}

                {canPin && (
                  <>
                    {pinned !== 'start' && (
                      <DropdownMenuItem onClick={() => column.pin('start')}>
                        <PinIcon className="size-4" />
                        {content.pinLeft}
                      </DropdownMenuItem>
                    )}
                    {pinned !== 'end' && (
                      <DropdownMenuItem onClick={() => column.pin('end')}>
                        <PinIcon className="size-4" />
                        {content.pinRight}
                      </DropdownMenuItem>
                    )}
                    {pinned && (
                      <DropdownMenuItem onClick={() => column.pin(false)}>
                        <PinOffIcon className="size-4" />
                        {content.unpin}
                      </DropdownMenuItem>
                    )}
                    {canHide && <DropdownMenuSeparator />}
                  </>
                )}

                {canHide && (
                  <DropdownMenuItem onClick={() => column.toggleVisibility(false)}>
                    <EyeOffIcon className="size-4" />
                    {content.hideColumn}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )}

      {column.getCanResize() && !isUtilityColumn && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onDoubleClick={() => column.resetSize()}
          onMouseDown={header.getResizeHandler()}
          onTouchStart={header.getResizeHandler()}
          className={cn(
            'absolute top-0 right-0 h-full w-1.5 cursor-col-resize touch-none border-0 bg-transparent p-0 select-none transition-colors hover:bg-ring/50',
            column.getIsResizing() && 'bg-primary/60',
          )}
          style={{
            transform: getResizeTransform(
              column.getIsResizing(),
              table.options.columnResizeDirection,
              resizeDeltaOffset,
            ),
          }}
        />
      )}
    </TableHead>
  )
}
