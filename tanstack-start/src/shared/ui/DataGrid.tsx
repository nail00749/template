import { useTable } from '@tanstack/react-table'
import { useIntlayer } from 'react-intlayer'
import type { RowData } from '@tanstack/react-table'
import { Button } from '@/shared/ui/button'
import { DataGridPagination } from './data-grid/DataGridPagination'
import { DataGridTable } from './data-grid/DataGridTable'
import { DataGridToolbar } from './data-grid/DataGridToolbar'
import {
  DENSITY_CELL_CLASSES,
  dataGridFeatures,
  type DataGridColumnDef,
  type DataGridColumnFilterConfig,
  type DataGridDensity,
  type DataGridFeatures,
  type DataGridFilterOption,
  type DataGridProps,
  type DataGridRowLink,
} from './data-grid/types'
import { useDataGridColumns } from './data-grid/useDataGridColumns'
import { useDataGridState } from './data-grid/useDataGridState'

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
    defaultDensity = 'default',
    enableDensityToggle = false,
    enableSorting = true,
    enableMultiSort = false,
    enableGlobalFilter: enableGlobalFilterProp,
    searchPlaceholder,
    enableColumnVisibility = false,
    enableColumnPinning = false,
    enableRowSelection: enableRowSelectionProp,
    getRowId,
    bulkActions,
    bulkActionsPosition = 'toolbar',
    renderSubRow,
    hidePagination = false,
    pageSizeOptions,
    toolbar,
    rowLink,
  } = props

  const hasRowSelection = Boolean(enableRowSelectionProp)
  const hasExpandableRows = Boolean(renderSubRow)
  const showGlobalSearch = Boolean(enableGlobalFilterProp)

  const state = useDataGridState({
    ...props,
    clientSide,
    defaultDensity,
  })

  const { resolvedColumns, effectivePinning } = useDataGridColumns({
    columns: columnsProp,
    clientSide,
    hasRowSelection,
    hasExpandableRows,
    columnPinning: state.columnPinning,
  })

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
      pagination: state.pagination,
      sorting: state.sorting,
      columnFilters: state.columnFilters,
      globalFilter: state.globalFilter,
      columnVisibility: state.columnVisibility,
      columnPinning: effectivePinning,
      rowSelection: state.rowSelection,
      expanded: state.expanded,
    },
    onSortingChange: state.handleSortingChange,
    onPaginationChange: state.handlePaginationChange,
    onColumnFiltersChange: state.handleColumnFiltersChange,
    onGlobalFilterChange: (updater) => {
      const next = typeof updater === 'function' ? updater(state.globalFilter) : updater
      state.handleGlobalFilterChange(typeof next === 'string' ? next : '')
    },
    onColumnVisibilityChange: state.handleColumnVisibilityChange,
    onColumnPinningChange: state.handleColumnPinningChange,
    onRowSelectionChange: state.handleRowSelectionChange,
    onExpandedChange: state.handleExpandedChange,
  })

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
    isEmpty || effectiveTotalCount === 0
      ? 0
      : state.pagination.pageIndex * state.pagination.pageSize + 1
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

  const hasActiveFilters = state.columnFilters.length > 0 || state.globalFilter.trim().length > 0
  const selectedRows = hasRowSelection
    ? table.getSelectedRowModel().rows.map((row) => row.original)
    : []

  const cellDensityClass = DENSITY_CELL_CLASSES[state.density]
  const resolvedMaxHeight =
    maxHeight === 'none' ? undefined : typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight

  return (
    <div className="w-full space-y-3">
      <DataGridToolbar
        table={table}
        columnFilters={state.columnFilters}
        toolbar={toolbar}
        enableGlobalFilter={showGlobalSearch}
        globalFilter={state.globalFilter}
        onGlobalFilterChange={state.handleGlobalFilterChange}
        searchPlaceholder={searchPlaceholder}
        enableColumnVisibility={enableColumnVisibility}
        enableDensityToggle={enableDensityToggle}
        density={state.density}
        onDensityChange={state.handleDensityChange}
        clientSide={clientSide}
        selectedRows={selectedRows}
        bulkActions={bulkActions}
        bulkActionsPosition={bulkActionsPosition}
        onClearSelection={state.handleClearSelection}
        onResetFilters={state.handleResetFilters}
      />

      <DataGridTable
        table={table}
        resolvedColumns={resolvedColumns}
        visibleRows={visibleRows}
        rowCount={rows.length}
        isLoading={isLoading}
        isFetching={isFetching}
        showSkeleton={showSkeleton}
        isEmpty={isEmpty}
        emptyContent={emptyContentProp}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={state.handleResetFilters}
        resolvedMaxHeight={resolvedMaxHeight}
        stickyHeader={stickyHeader}
        sortingCount={state.sorting.length}
        resizeDeltaOffset={table.state.columnResizing.deltaOffset}
        density={state.density}
        cellDensityClass={cellDensityClass}
        clientSide={clientSide}
        enableColumnPinning={enableColumnPinning}
        enableColumnVisibility={enableColumnVisibility}
        pageSize={state.pagination.pageSize}
        hasExpandableRows={hasExpandableRows}
        renderSubRow={renderSubRow}
        rowLink={rowLink}
      />

      {effectiveTotalCount > 0 && (
        <DataGridPagination
          table={table}
          pagination={state.pagination}
          onPaginationChange={state.handlePaginationChange}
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
            {bulkActions?.(selectedRows, state.handleClearSelection)}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={state.handleClearSelection}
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
