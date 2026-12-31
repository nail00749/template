import { Link, useNavigate } from '@tanstack/react-router'
import { flexRender, useTable } from '@tanstack/react-table'
import { ChevronRightIcon, InboxIcon } from 'lucide-react'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useIntlayer } from 'react-intlayer'
import type { MouseEvent } from 'react'
import type {
  ColumnFiltersState,
  ColumnPinningState,
  ColumnVisibilityState,
  ExpandedState,
  OnChangeFn,
  PaginationState,
  RowData,
  RowSelectionState,
  SortingState,
} from '@tanstack/react-table'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import { Skeleton } from '@/shared/ui/skeleton'
import { TableBody, TableCell, TableHeader, TableRow } from '@/shared/ui/table'
import { DataGridColumnHeader } from './data-grid/DataGridColumnHeader'
import { DataGridPagination } from './data-grid/DataGridPagination'
import { DataGridToolbar } from './data-grid/DataGridToolbar'
import {
  DENSITY_CELL_CLASSES,
  EMPTY_PINNING_STATE,
  EXPAND_COLUMN_ID,
  SELECTION_COLUMN_ID,
  dataGridFeatures,
  getPinnedCellStyles,
  getPinnedEdgeClass,
  type DataGridColumnDef,
  type DataGridColumnFilterConfig,
  type DataGridDensity,
  type DataGridFeatures,
  type DataGridFilterOption,
  type DataGridProps,
  type DataGridRowLink,
} from './data-grid/types'

export type {
  DataGridColumnDef,
  DataGridColumnFilterConfig,
  DataGridDensity,
  DataGridFilterOption,
  DataGridProps,
  DataGridRowLink,
}

const DEFAULT_COLUMN_SIZE = 150
const DEFAULT_MAX_HEIGHT = 600

function getColumnSize<T extends RowData>(column: DataGridColumnDef<T>): number {
  const size = column.size
  return typeof size === 'number' ? size : DEFAULT_COLUMN_SIZE
}

function getTableMinWidth<T extends RowData>(columns: Array<DataGridColumnDef<T>>): number {
  return columns.reduce<number>((sum, column) => sum + getColumnSize(column), 0)
}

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

export function DataGrid<T extends RowData>(props: DataGridProps<T>) {
  const content = useIntlayer('shared-ui-data-grid')
  const {
    columns: columnsProp,
    rows = [],
    totalCount: totalCountProp,
    isLoading,
    isFetching,
    emptyContent: emptyContentProp,
    clientSide = false,
    maxHeight = DEFAULT_MAX_HEIGHT,
    stickyHeader = true,
    density: densityProp,
    defaultDensity = 'default',
    onDensityChange,
    enableDensityToggle = false,
    pagination: paginationProp,
    onPaginationChange: onPaginationChangeProp,
    sorting: sortingProp,
    onSortingChange: onSortingChangeProp,
    enableSorting = true,
    enableMultiSort = false,
    columnFilters: columnFiltersProp,
    onColumnFiltersChange: onColumnFiltersChangeProp,
    globalFilter: globalFilterProp,
    onGlobalFilterChange: onGlobalFilterChangeProp,
    enableGlobalFilter: enableGlobalFilterProp,
    searchPlaceholder,
    columnVisibility: columnVisibilityProp,
    onColumnVisibilityChange: onColumnVisibilityChangeProp,
    enableColumnVisibility = false,
    columnPinning: columnPinningProp,
    initialColumnPinning,
    onColumnPinningChange: onColumnPinningChangeProp,
    enableColumnPinning = false,
    enableRowSelection: enableRowSelectionProp,
    rowSelection: rowSelectionProp,
    onRowSelectionChange: onRowSelectionChangeProp,
    getRowId,
    bulkActions,
    bulkActionsPosition = 'toolbar',
    storageKey,
    renderSubRow,
    expanded: expandedProp,
    onExpandedChange: onExpandedChangeProp,
    hidePagination = false,
    pageSizeOptions,
    toolbar,
    rowLink,
  } = props

  const navigate = useNavigate()
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  const [sortingState, setSortingState] = useState<SortingState>([])
  const [paginationState, setPaginationState] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: pageSizeOptions?.[0] ?? 10,
  })
  const [columnFiltersState, setColumnFiltersState] = useState<ColumnFiltersState>([])
  const [globalFilterState, setGlobalFilterState] = useState('')
  const [columnVisibilityState, setColumnVisibilityState] = useState<ColumnVisibilityState>(() => {
    if (!storageKey || typeof window === 'undefined') {
      return {}
    }
    try {
      const raw = window.localStorage.getItem(`datagrid:${storageKey}:visibility`)
      if (raw) {
        const parsed: unknown = JSON.parse(raw)
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as ColumnVisibilityState
        }
      }
    } catch {
      // Ignore storage read errors
    }
    return {}
  })
  const [columnPinningState, setColumnPinningState] = useState<ColumnPinningState>(
    () => initialColumnPinning ?? EMPTY_PINNING_STATE,
  )
  const [rowSelectionState, setRowSelectionState] = useState<RowSelectionState>({})
  const [expandedState, setExpandedState] = useState<ExpandedState>({})
  const [densityState, setDensityState] = useState<DataGridDensity>(() => {
    if (!storageKey || typeof window === 'undefined') {
      return defaultDensity
    }
    try {
      const raw = window.localStorage.getItem(`datagrid:${storageKey}:density`)
      if (raw === 'compact' || raw === 'default' || raw === 'comfortable') {
        return raw
      }
    } catch {
      // Ignore storage read errors
    }
    return defaultDensity
  })

  const sorting = sortingProp ?? sortingState
  const pagination = paginationProp ?? paginationState
  const columnFilters = columnFiltersProp ?? columnFiltersState
  const globalFilter = globalFilterProp ?? globalFilterState
  const columnVisibility = columnVisibilityProp ?? columnVisibilityState
  const columnPinning = columnPinningProp ?? columnPinningState
  const rowSelection = rowSelectionProp ?? rowSelectionState
  const expanded = expandedProp ?? expandedState
  const density = densityProp ?? densityState

  const hasRowSelection = Boolean(enableRowSelectionProp)
  const hasExpandableRows = Boolean(renderSubRow)
  const showGlobalSearch = Boolean(enableGlobalFilterProp)

  const handleDensityChange = useCallback(
    (next: DataGridDensity) => {
      if (storageKey && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(`datagrid:${storageKey}:density`, next)
        } catch {
          // Ignore storage write errors
        }
      }
      if (onDensityChange) {
        onDensityChange(next)
        return
      }
      setDensityState(next)
    },
    [onDensityChange, storageKey],
  )

  const handleSortingChange = useCallback<OnChangeFn<SortingState>>(
    (updater) => {
      const nextSorting = typeof updater === 'function' ? updater(sorting) : updater
      if (onSortingChangeProp) {
        onSortingChangeProp(nextSorting)
        return
      }
      setSortingState(nextSorting)
    },
    [onSortingChangeProp, sorting],
  )

  const handlePaginationChange = useCallback<OnChangeFn<PaginationState>>(
    (updater) => {
      if (onPaginationChangeProp) {
        onPaginationChangeProp(updater)
        return
      }
      setPaginationState(updater)
    },
    [onPaginationChangeProp],
  )

  const handleColumnFiltersChange = useCallback<OnChangeFn<ColumnFiltersState>>(
    (updater) => {
      const nextFilters = typeof updater === 'function' ? updater(columnFilters) : updater
      if (onColumnFiltersChangeProp) {
        onColumnFiltersChangeProp(nextFilters)
      } else {
        setColumnFiltersState(nextFilters)
      }
      if (clientSide) {
        handlePaginationChange((prev) => ({ ...prev, pageIndex: 0 }))
      }
    },
    [clientSide, columnFilters, handlePaginationChange, onColumnFiltersChangeProp],
  )

  const handleGlobalFilterChange = useCallback(
    (value: string) => {
      if (onGlobalFilterChangeProp) {
        onGlobalFilterChangeProp(value)
      } else {
        setGlobalFilterState(value)
      }
      if (clientSide) {
        handlePaginationChange((prev) => ({ ...prev, pageIndex: 0 }))
      }
    },
    [clientSide, handlePaginationChange, onGlobalFilterChangeProp],
  )

  const handleColumnVisibilityChange = useCallback<OnChangeFn<ColumnVisibilityState>>(
    (updater) => {
      const next = typeof updater === 'function' ? updater(columnVisibility) : updater
      if (storageKey && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(`datagrid:${storageKey}:visibility`, JSON.stringify(next))
        } catch {
          // Ignore storage write errors
        }
      }
      if (onColumnVisibilityChangeProp) {
        onColumnVisibilityChangeProp(next)
        return
      }
      setColumnVisibilityState(next)
    },
    [columnVisibility, onColumnVisibilityChangeProp, storageKey],
  )

  const handleColumnPinningChange = useCallback<OnChangeFn<ColumnPinningState>>(
    (updater) => {
      const next = typeof updater === 'function' ? updater(columnPinning) : updater
      if (onColumnPinningChangeProp) {
        onColumnPinningChangeProp(next)
        return
      }
      setColumnPinningState(next)
    },
    [columnPinning, onColumnPinningChangeProp],
  )

  const handleRowSelectionChange = useCallback<OnChangeFn<RowSelectionState>>(
    (updater) => {
      const next = typeof updater === 'function' ? updater(rowSelection) : updater
      if (onRowSelectionChangeProp) {
        onRowSelectionChangeProp(next)
        return
      }
      setRowSelectionState(next)
    },
    [onRowSelectionChangeProp, rowSelection],
  )

  const handleExpandedChange = useCallback<OnChangeFn<ExpandedState>>(
    (updater) => {
      const next = typeof updater === 'function' ? updater(expanded) : updater
      if (onExpandedChangeProp) {
        onExpandedChangeProp(next)
        return
      }
      setExpandedState(next)
    },
    [expanded, onExpandedChangeProp],
  )

  const resolvedColumns = useMemo<Array<DataGridColumnDef<T>>>(() => {
    const enhanced = columnsProp.map((column) => {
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
    columnsProp,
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

  const table = useTable<DataGridFeatures, T>({
    features: dataGridFeatures,
    columns: resolvedColumns,
    data: rows,
    rowCount: clientSide ? undefined : (totalCountProp ?? rows.length),
    getRowId,
    manualPagination: !clientSide,
    manualSorting: !clientSide,
    manualFiltering: !clientSide,
    enableMultiSort,
    enableRowSelection: enableRowSelectionProp ?? hasRowSelection,
    getRowCanExpand: hasExpandableRows ? () => true : undefined,
    columnResizeMode: 'onChange',
    defaultColumn: {
      minSize: 50,
      maxSize: 1000,
      enableResizing: true,
      size: DEFAULT_COLUMN_SIZE,
      enableSorting,
    },
    state: {
      pagination,
      sorting,
      columnFilters,
      globalFilter,
      columnVisibility,
      columnPinning: effectivePinning,
      rowSelection,
      expanded,
    },
    onSortingChange: handleSortingChange,
    onPaginationChange: handlePaginationChange,
    onColumnFiltersChange: handleColumnFiltersChange,
    onGlobalFilterChange: (updater) => {
      const next = typeof updater === 'function' ? updater(globalFilter) : updater
      handleGlobalFilterChange(typeof next === 'string' ? next : '')
    },
    onColumnVisibilityChange: handleColumnVisibilityChange,
    onColumnPinningChange: handleColumnPinningChange,
    onRowSelectionChange: handleRowSelectionChange,
    onExpandedChange: handleExpandedChange,
  })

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
  }, [rows.length, resolvedColumns.length])

  const effectiveTotalCount = clientSide
    ? table.getFilteredRowModel().rows.length
    : (totalCountProp ?? 0)
  const visibleRows = table.getRowModel().rows
  const showSkeleton = Boolean(isLoading && rows.length === 0)
  const isEmpty = visibleRows.length === 0 && !showSkeleton
  const pageCount = table.getPageCount()
  const hasPagination =
    !hidePagination && effectiveTotalCount > 0 && (pageCount > 1 || table.getCanPreviousPage())
  const pageStart =
    isEmpty || effectiveTotalCount === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1
  const pageEnd =
    isEmpty || effectiveTotalCount === 0
      ? 0
      : Math.min(pageStart + visibleRows.length - 1, effectiveTotalCount)

  let dataSummary = content.summary.value
    .replace('{{start}}', String(pageStart))
    .replace('{{end}}', String(pageEnd))
    .replace('{{total}}', String(effectiveTotalCount))
  if (showSkeleton) {
    dataSummary = content.loading.value
  } else if (effectiveTotalCount === 0) {
    dataSummary = content.noData.value
  }

  const showPageSizeSelect =
    !hidePagination &&
    effectiveTotalCount > 0 &&
    Boolean(pageSizeOptions && pageSizeOptions.length > 0)

  const hasActiveFilters = columnFilters.length > 0 || globalFilter.trim().length > 0

  const handleResetFilters = useCallback(() => {
    handleColumnFiltersChange([])
    handleGlobalFilterChange('')
  }, [handleColumnFiltersChange, handleGlobalFilterChange])

  const selectedRows = hasRowSelection
    ? table.getSelectedRowModel().rows.map((row) => row.original)
    : []

  const handleClearSelection = useCallback(() => {
    handleRowSelectionChange({})
  }, [handleRowSelectionChange])

  const cellDensityClass = DENSITY_CELL_CLASSES[density]
  const resolvedMaxHeight =
    maxHeight === 'none' ? undefined : typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight

  const emptyMessage =
    emptyContentProp ??
    (hasActiveFilters ? (
      <div className="flex flex-col items-center gap-2.5">
        <span>{content.noFilteredData}</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleResetFilters}
        >
          {content.resetFilters}
        </Button>
      </div>
    ) : (
      content.noData.value
    ))

  return (
    <div className="w-full space-y-3">
      <DataGridToolbar
        table={table}
        columnFilters={columnFilters}
        toolbar={toolbar}
        enableGlobalFilter={showGlobalSearch}
        globalFilter={globalFilter}
        onGlobalFilterChange={handleGlobalFilterChange}
        searchPlaceholder={searchPlaceholder}
        enableColumnVisibility={enableColumnVisibility}
        enableDensityToggle={enableDensityToggle}
        density={density}
        onDensityChange={handleDensityChange}
        clientSide={clientSide}
        selectedRows={selectedRows}
        bulkActions={bulkActions}
        bulkActionsPosition={bulkActionsPosition}
        onClearSelection={handleClearSelection}
        onResetFilters={handleResetFilters}
      />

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
                        sortingCount={sorting.length}
                        resizeDeltaOffset={table.state.columnResizing.deltaOffset}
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
              <TableBody>
                {showSkeleton && (
                  <DataGridSkeletonRows
                    columnCount={table.getVisibleLeafColumns().length}
                    rowCount={Math.min(pagination.pageSize, 5)}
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
            </table>
          </div>
        )}
      </div>

      {effectiveTotalCount > 0 && (
        <DataGridPagination
          table={table}
          pagination={pagination}
          onPaginationChange={handlePaginationChange}
          dataSummary={dataSummary}
          hasPagination={hasPagination}
          pageSizeOptions={pageSizeOptions}
          showPageSizeSelect={showPageSizeSelect}
        />
      )}

      {bulkActionsPosition === 'floating' && selectedRows.length > 0 && (
        <div
          data-slot="data-grid-floating-bulk-bar"
          role="region"
          aria-label={content.selectedCount.value.replace('{{count}}', String(selectedRows.length))}
          className="fixed bottom-5 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center gap-3 rounded-xl border border-border bg-popover/95 px-4 py-2.5 text-sm text-popover-foreground shadow-xl backdrop-blur-md"
        >
          <span className="font-medium tabular-nums">
            {content.selectedCount.value.replace('{{count}}', String(selectedRows.length))}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {bulkActions?.(selectedRows, handleClearSelection)}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearSelection}
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              {content.clearSelection}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
