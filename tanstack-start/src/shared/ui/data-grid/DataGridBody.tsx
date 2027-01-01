import { Link, useNavigate } from '@tanstack/react-router'
import { flexRender } from '@tanstack/react-table'
import { Fragment } from 'react'
import { useIntlayer } from 'react-intlayer'
import type { MouseEvent, ReactNode } from 'react'
import type { Row, RowData, Table } from '@tanstack/react-table'
import { cn } from '@/shared/lib/utils'
import { Skeleton } from '@/shared/ui/skeleton'
import { TableBody, TableCell, TableRow } from '@/shared/ui/table'
import {
  EXPAND_COLUMN_ID,
  SELECTION_COLUMN_ID,
  getPinnedCellStyles,
  getPinnedEdgeClass,
  type DataGridFeatures,
  type DataGridRowLink,
} from './types'

interface DataGridSkeletonRowsProps {
  columnCount: number
  rowCount: number
  cellClassName: string
}

function DataGridSkeletonRows({ columnCount, rowCount, cellClassName }: DataGridSkeletonRowsProps) {
  return Array.from({ length: rowCount }, (_, rowIndex) => (
    <TableRow key={rowIndex}>
      {Array.from({ length: columnCount }, (_, columnIndex) => (
        <TableCell
          key={columnIndex}
          className={cellClassName}
        >
          <Skeleton className="h-4 w-full" />
        </TableCell>
      ))}
    </TableRow>
  ))
}

function isInteractiveTarget(event: MouseEvent): boolean {
  const target = event.target
  if (!(target instanceof Element)) {
    return false
  }

  const interactiveElement = target.closest(
    'a, button, input, select, textarea, [role="button"], [role="link"], [role="checkbox"]',
  )
  return interactiveElement !== null && interactiveElement !== event.currentTarget
}

export interface DataGridBodyProps<T extends RowData> {
  table: Table<DataGridFeatures, T>
  visibleRows: Array<Row<DataGridFeatures, T>>
  showSkeleton: boolean
  isEmpty: boolean
  pageSize: number
  cellDensityClass: string
  hasExpandableRows: boolean
  renderSubRow?: (row: T) => ReactNode
  rowLink?: DataGridRowLink<T>
}

export function DataGridBody<T extends RowData>({
  table,
  visibleRows,
  showSkeleton,
  isEmpty,
  pageSize,
  cellDensityClass,
  hasExpandableRows,
  renderSubRow,
  rowLink,
}: DataGridBodyProps<T>) {
  const content = useIntlayer('shared-ui-data-grid')
  const navigate = useNavigate()

  return (
    <TableBody>
      {showSkeleton && (
        <DataGridSkeletonRows
          columnCount={table.getVisibleLeafColumns().length}
          rowCount={Math.min(pageSize, 5)}
          cellClassName={cellDensityClass}
        />
      )}

      {!showSkeleton &&
        !isEmpty &&
        visibleRows.map((row) => {
          const linkProps = rowLink?.kind === 'href' ? rowLink.href(row.original) : null
          const isClickable = linkProps !== null || rowLink?.kind === 'callback'
          const isSelected = row.getIsSelected()
          const isExpanded = hasExpandableRows && row.getIsExpanded()
          const visibleCells = row.getVisibleCells()

          const handleRowClick = (event: MouseEvent<HTMLTableRowElement>) => {
            if (isInteractiveTarget(event)) {
              return
            }

            if (rowLink?.kind === 'callback') {
              rowLink.onClick(row.original)
              return
            }

            if (linkProps !== null) {
              void navigate(linkProps)
            }
          }

          return (
            <Fragment key={row.id}>
              <TableRow
                data-state={isSelected ? 'selected' : undefined}
                onClick={isClickable ? handleRowClick : undefined}
                className={cn(
                  'group/row',
                  isClickable && 'relative cursor-pointer',
                  isSelected && 'bg-primary/5 hover:bg-primary/10',
                )}
              >
                {visibleCells.map((cell, cellIndex) => {
                  const isFirstDataCell =
                    cellIndex ===
                    visibleCells.findIndex(
                      (candidate) =>
                        candidate.column.id !== SELECTION_COLUMN_ID &&
                        candidate.column.id !== EXPAND_COLUMN_ID,
                    )
                  const noTruncate = cell.column.columnDef.meta?.noTruncate
                  const align = cell.column.columnDef.meta?.align
                  const pinned = cell.column.getIsPinned()
                  const pinnedStyles = getPinnedCellStyles(cell.column)
                  const pinnedEdgeClass = getPinnedEdgeClass(cell.column, table)

                  return (
                    <TableCell
                      key={cell.id}
                      data-pinned={pinned || undefined}
                      className={cn(
                        'box-border overflow-hidden',
                        cellDensityClass,
                        align === 'right' && 'text-right tabular-nums',
                        align === 'center' && 'text-center',
                        pinned &&
                          (isSelected
                            ? 'bg-card group-hover/row:bg-muted/80'
                            : 'bg-card group-hover/row:bg-muted/50'),
                        pinnedEdgeClass,
                      )}
                      style={pinnedStyles}
                    >
                      {isFirstDataCell && linkProps && (
                        <Link
                          {...linkProps}
                          aria-label={content.open.value}
                          className="absolute inset-0 z-0 rounded-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
                        />
                      )}
                      {isFirstDataCell && rowLink?.kind === 'callback' && (
                        <button
                          type="button"
                          aria-label={content.open.value}
                          className="absolute inset-0 z-0 rounded-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
                          onClick={() => rowLink.onClick(row.original)}
                        />
                      )}
                      <div
                        className={cn(
                          'relative',
                          !noTruncate && 'truncate',
                          isClickable &&
                            'z-10 pointer-events-none [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_input]:pointer-events-auto [&_select]:pointer-events-auto [&_textarea]:pointer-events-auto [&_[role=checkbox]]:pointer-events-auto',
                        )}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </div>
                    </TableCell>
                  )
                })}
              </TableRow>

              {isExpanded && renderSubRow && (
                <TableRow className="bg-muted/25 hover:bg-muted/25">
                  <TableCell
                    colSpan={visibleCells.length}
                    className="p-4 whitespace-normal"
                  >
                    {renderSubRow(row.original)}
                  </TableCell>
                </TableRow>
              )}
            </Fragment>
          )
        })}
    </TableBody>
  )
}
