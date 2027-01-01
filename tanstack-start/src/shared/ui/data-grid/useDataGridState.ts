import { useCallback, useState } from 'react'
import type {
  ColumnFiltersState,
  ColumnPinningState,
  ColumnVisibilityState,
  ExpandedState,
  OnChangeFn,
  PaginationState,
  RowSelectionState,
  SortingState,
} from '@tanstack/react-table'
import { EMPTY_PINNING_STATE, type DataGridDensity } from './types'

export interface UseDataGridStateOptions {
  clientSide: boolean
  defaultDensity: DataGridDensity
  density?: DataGridDensity
  onDensityChange?: (density: DataGridDensity) => void
  pagination?: PaginationState
  onPaginationChange?: OnChangeFn<PaginationState>
  pageSizeOptions?: ReadonlyArray<number>
  sorting?: SortingState
  onSortingChange?: OnChangeFn<SortingState>
  columnFilters?: ColumnFiltersState
  onColumnFiltersChange?: OnChangeFn<ColumnFiltersState>
  globalFilter?: string
  onGlobalFilterChange?: (value: string) => void
  columnVisibility?: ColumnVisibilityState
  onColumnVisibilityChange?: OnChangeFn<ColumnVisibilityState>
  columnPinning?: ColumnPinningState
  initialColumnPinning?: ColumnPinningState
  onColumnPinningChange?: OnChangeFn<ColumnPinningState>
  rowSelection?: RowSelectionState
  onRowSelectionChange?: OnChangeFn<RowSelectionState>
  expanded?: ExpandedState
  onExpandedChange?: OnChangeFn<ExpandedState>
  storageKey?: string
}

function readStoredVisibility(storageKey: string | undefined): ColumnVisibilityState {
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
}

function readStoredDensity(
  storageKey: string | undefined,
  defaultDensity: DataGridDensity,
): DataGridDensity {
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
}

export function useDataGridState(options: UseDataGridStateOptions) {
  const {
    clientSide,
    defaultDensity,
    density: densityProp,
    onDensityChange,
    pagination: paginationProp,
    onPaginationChange: onPaginationChangeProp,
    pageSizeOptions,
    sorting: sortingProp,
    onSortingChange: onSortingChangeProp,
    columnFilters: columnFiltersProp,
    onColumnFiltersChange: onColumnFiltersChangeProp,
    globalFilter: globalFilterProp,
    onGlobalFilterChange: onGlobalFilterChangeProp,
    columnVisibility: columnVisibilityProp,
    onColumnVisibilityChange: onColumnVisibilityChangeProp,
    columnPinning: columnPinningProp,
    initialColumnPinning,
    onColumnPinningChange: onColumnPinningChangeProp,
    rowSelection: rowSelectionProp,
    onRowSelectionChange: onRowSelectionChangeProp,
    expanded: expandedProp,
    onExpandedChange: onExpandedChangeProp,
    storageKey,
  } = options

  const [sortingState, setSortingState] = useState<SortingState>([])
  const [paginationState, setPaginationState] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: pageSizeOptions?.[0] ?? 10,
  })
  const [columnFiltersState, setColumnFiltersState] = useState<ColumnFiltersState>([])
  const [globalFilterState, setGlobalFilterState] = useState('')
  const [columnVisibilityState, setColumnVisibilityState] = useState<ColumnVisibilityState>(() =>
    readStoredVisibility(storageKey),
  )
  const [columnPinningState, setColumnPinningState] = useState<ColumnPinningState>(
    () => initialColumnPinning ?? EMPTY_PINNING_STATE,
  )
  const [rowSelectionState, setRowSelectionState] = useState<RowSelectionState>({})
  const [expandedState, setExpandedState] = useState<ExpandedState>({})
  const [densityState, setDensityState] = useState<DataGridDensity>(() =>
    readStoredDensity(storageKey, defaultDensity),
  )

  const sorting = sortingProp ?? sortingState
  const pagination = paginationProp ?? paginationState
  const columnFilters = columnFiltersProp ?? columnFiltersState
  const globalFilter = globalFilterProp ?? globalFilterState
  const columnVisibility = columnVisibilityProp ?? columnVisibilityState
  const columnPinning = columnPinningProp ?? columnPinningState
  const rowSelection = rowSelectionProp ?? rowSelectionState
  const expanded = expandedProp ?? expandedState
  const density = densityProp ?? densityState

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

  const handleResetFilters = useCallback(() => {
    handleColumnFiltersChange([])
    handleGlobalFilterChange('')
  }, [handleColumnFiltersChange, handleGlobalFilterChange])

  const handleClearSelection = useCallback(() => {
    handleRowSelectionChange({})
  }, [handleRowSelectionChange])

  return {
    sorting,
    pagination,
    columnFilters,
    globalFilter,
    columnVisibility,
    columnPinning,
    rowSelection,
    expanded,
    density,
    handleDensityChange,
    handleSortingChange,
    handlePaginationChange,
    handleColumnFiltersChange,
    handleGlobalFilterChange,
    handleColumnVisibilityChange,
    handleColumnPinningChange,
    handleRowSelectionChange,
    handleExpandedChange,
    handleResetFilters,
    handleClearSelection,
  }
}
