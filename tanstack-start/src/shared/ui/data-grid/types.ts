import {
  columnFacetingFeature,
  columnFilteringFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createExpandedRowModel,
  createFacetedRowModel,
  createFacetedUniqueValues,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFns,
  globalFilteringFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
} from '@tanstack/react-table'
import type { LinkOptions } from '@tanstack/react-router'
import type { CSSProperties, ReactNode } from 'react'
import type {
  Column,
  ColumnDef,
  ColumnFiltersState,
  ColumnPinningState,
  ColumnVisibilityState,
  ExpandedState,
  FilterFn,
  OnChangeFn,
  PaginationState,
  Row,
  RowData,
  RowSelectionState,
  SortingState,
  Table,
  TableFeatures,
} from '@tanstack/react-table'
import type { DateRange } from '@/shared/ui/date-range-picker'

export const SELECTION_COLUMN_ID = '__datagrid_select__'
export const EXPAND_COLUMN_ID = '__datagrid_expand__'

const multiSelectFilterFn: FilterFn<TableFeatures, RowData> = (row, columnId, filterValue) => {
  if (filterValue === undefined || filterValue === null || filterValue === '') {
    return true
  }
  const cellValue = row.getValue(columnId)
  const normalizedCell =
    typeof cellValue === 'string' || typeof cellValue === 'number' || typeof cellValue === 'boolean'
      ? String(cellValue)
      : ''

  if (Array.isArray(filterValue)) {
    if (filterValue.length === 0) {
      return true
    }
    return filterValue.map(String).includes(normalizedCell)
  }

  return normalizedCell === String(filterValue)
}

multiSelectFilterFn.autoRemove = (value: unknown) =>
  value === undefined ||
  value === null ||
  value === '' ||
  (Array.isArray(value) && value.length === 0)

const dateRangeFilterFn: FilterFn<TableFeatures, RowData> = (row, columnId, filterValue) => {
  const range = filterValue as DateRange | undefined
  if (!range?.from && !range?.to) {
    return true
  }
  const raw = row.getValue(columnId)
  let date: Date
  if (raw instanceof Date) {
    date = raw
  } else if (typeof raw === 'string' || typeof raw === 'number') {
    date = new Date(raw)
  } else {
    return false
  }
  if (Number.isNaN(date.getTime())) {
    return false
  }

  if (range.from) {
    const start = new Date(range.from)
    start.setHours(0, 0, 0, 0)
    if (date < start) {
      return false
    }
  }

  if (range.to) {
    const end = new Date(range.to)
    end.setHours(23, 59, 59, 999)
    if (date > end) {
      return false
    }
  }

  return true
}

dateRangeFilterFn.autoRemove = (value: unknown) => {
  const range = value as DateRange | undefined
  return !range?.from && !range?.to
}

export const dataGridFeatures = tableFeatures({
  rowSortingFeature,
  rowPaginationFeature,
  columnSizingFeature,
  columnResizingFeature,
  columnVisibilityFeature,
  columnPinningFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  columnFacetingFeature,
  rowSelectionFeature,
  rowExpandingFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  facetedRowModel: createFacetedRowModel(),
  facetedUniqueValues: createFacetedUniqueValues(),
  sortFns,
  filterFns: {
    ...filterFns,
    multiSelect: multiSelectFilterFn,
    dateRange: dateRangeFilterFn,
  },
})

export type DataGridFeatures = typeof dataGridFeatures

export type DataGridColumnDef<T extends RowData> = ColumnDef<DataGridFeatures, T>

export type DataGridDensity = 'compact' | 'default' | 'comfortable'

export interface DataGridFilterOption {
  value: string
  label: string
}

export interface DataGridColumnFilterConfig {
  type: 'text' | 'select' | 'date-range'
  placeholder?: string
  multiple?: boolean
  options?: ReadonlyArray<DataGridFilterOption>
}

export type DataGridRowLink<T extends RowData> =
  | {
      kind: 'href'
      href: (row: T) => LinkOptions
    }
  | {
      kind: 'callback'
      onClick: (row: T) => void
    }

export interface DataGridProps<T extends RowData> {
  columns: Array<DataGridColumnDef<T>>
  rows: Array<T> | undefined
  totalCount?: number | undefined
  isLoading?: boolean
  isFetching?: boolean
  emptyContent?: ReactNode
  clientSide?: boolean
  maxHeight?: number | string
  stickyHeader?: boolean
  density?: DataGridDensity
  defaultDensity?: DataGridDensity
  onDensityChange?: (density: DataGridDensity) => void
  enableDensityToggle?: boolean
  pagination?: PaginationState
  onPaginationChange?: OnChangeFn<PaginationState>
  sorting?: SortingState
  onSortingChange?: OnChangeFn<SortingState>
  enableSorting?: boolean
  enableMultiSort?: boolean
  columnFilters?: ColumnFiltersState
  onColumnFiltersChange?: OnChangeFn<ColumnFiltersState>
  globalFilter?: string
  onGlobalFilterChange?: (value: string) => void
  enableGlobalFilter?: boolean
  searchPlaceholder?: string
  columnVisibility?: ColumnVisibilityState
  onColumnVisibilityChange?: OnChangeFn<ColumnVisibilityState>
  enableColumnVisibility?: boolean
  columnPinning?: ColumnPinningState
  initialColumnPinning?: ColumnPinningState
  onColumnPinningChange?: OnChangeFn<ColumnPinningState>
  enableColumnPinning?: boolean
  enableRowSelection?: boolean | ((row: Row<DataGridFeatures, T>) => boolean)
  rowSelection?: RowSelectionState
  onRowSelectionChange?: OnChangeFn<RowSelectionState>
  getRowId?: (originalRow: T, index: number) => string
  bulkActions?: (selectedRows: Array<T>, clearSelection: () => void) => ReactNode
  bulkActionsPosition?: 'toolbar' | 'floating'
  storageKey?: string
  renderSubRow?: (row: T) => ReactNode
  expanded?: ExpandedState
  onExpandedChange?: OnChangeFn<ExpandedState>
  hidePagination?: boolean
  pageSizeOptions?: ReadonlyArray<number>
  toolbar?: ReactNode
  rowLink?: DataGridRowLink<T>
}

export const DENSITY_CELL_CLASSES: Record<DataGridDensity, string> = {
  compact: 'px-2.5 py-1.5 text-xs',
  default: 'px-3 py-2.5 text-sm',
  comfortable: 'px-3.5 py-3.5 text-sm',
}

export const DENSITY_HEADER_CLASSES: Record<DataGridDensity, string> = {
  compact: 'h-9 px-2.5 text-xs',
  default: 'h-10 px-3 text-xs',
  comfortable: 'h-11 px-3.5 text-sm',
}

export function getColumnLabel<T extends RowData>(
  column: Column<DataGridFeatures, T, unknown>,
): string {
  if (column.columnDef.meta?.headerLabel) {
    return column.columnDef.meta.headerLabel
  }
  if (typeof column.columnDef.header === 'string') {
    return column.columnDef.header
  }
  return column.id
}

export const EMPTY_PINNING_STATE: ColumnPinningState = { start: [], end: [] }

export function getPinnedCellStyles<T extends RowData>(
  column: Column<DataGridFeatures, T, unknown>,
  options: { isHeader?: boolean } = {},
): CSSProperties {
  const pinned = column.getIsPinned()
  if (!pinned) {
    return { width: column.getSize() }
  }

  return {
    width: column.getSize(),
    position: 'sticky',
    left: pinned === 'start' ? `${column.getStart('start')}px` : undefined,
    right: pinned === 'end' ? `${column.getAfter('end')}px` : undefined,
    zIndex: options.isHeader ? 30 : 10,
  }
}

export function getPinnedEdgeClass<T extends RowData>(
  column: Column<DataGridFeatures, T, unknown>,
  table: Table<DataGridFeatures, T>,
): string | undefined {
  const pinned = column.getIsPinned()
  if (pinned === 'start') {
    const startCols = table.getStartVisibleLeafColumns()
    if (column.getPinnedIndex() === startCols.length - 1) {
      return 'group-data-[scrolled-x-start=true]/grid-scroll:shadow-[4px_0_8px_-4px_rgba(0,0,0,0.16)] dark:group-data-[scrolled-x-start=true]/grid-scroll:shadow-[4px_0_10px_-4px_rgba(0,0,0,0.5)]'
    }
  }
  if (pinned === 'end' && column.getPinnedIndex() === 0) {
    return 'group-data-[scrolled-x-end=true]/grid-scroll:shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.16)] dark:group-data-[scrolled-x-end=true]/grid-scroll:shadow-[-4px_0_10px_-4px_rgba(0,0,0,0.5)]'
  }
  return undefined
}
