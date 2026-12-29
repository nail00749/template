import { Rows3Icon, SearchIcon, SlidersHorizontalIcon, XIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import type { ReactNode } from 'react'
import type { ColumnFiltersState, RowData, Table } from '@tanstack/react-table'
import { Button } from '@/shared/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import { Input } from '@/shared/ui/input'
import { DataGridActiveFilters, DataGridColumnFilter } from './DataGridColumnFilter'
import {
  EXPAND_COLUMN_ID,
  getColumnLabel,
  SELECTION_COLUMN_ID,
  type DataGridDensity,
  type DataGridFeatures,
} from './types'

interface DataGridToolbarProps<T extends RowData> {
  table: Table<DataGridFeatures, T>
  columnFilters: ColumnFiltersState
  toolbar?: ReactNode
  enableGlobalFilter: boolean
  globalFilter: string
  onGlobalFilterChange: (value: string) => void
  searchPlaceholder?: string
  enableColumnVisibility: boolean
  enableDensityToggle: boolean
  density: DataGridDensity
  onDensityChange: (density: DataGridDensity) => void
  clientSide: boolean
  selectedRows: Array<T>
  bulkActions?: (selectedRows: Array<T>, clearSelection: () => void) => ReactNode
  bulkActionsPosition?: 'toolbar' | 'floating'
  onClearSelection: () => void
  onResetFilters: () => void
}

export function DataGridToolbar<T extends RowData>({
  table,
  columnFilters,
  toolbar,
  enableGlobalFilter,
  globalFilter,
  onGlobalFilterChange,
  searchPlaceholder,
  enableColumnVisibility,
  enableDensityToggle,
  density,
  onDensityChange,
  clientSide,
  selectedRows,
  bulkActions,
  bulkActionsPosition = 'toolbar',
  onClearSelection,
  onResetFilters,
}: DataGridToolbarProps<T>) {
  const content = useIntlayer('shared-ui-data-grid')

  const facetedFilterColumns = table
    .getAllLeafColumns()
    .filter(
      (column) =>
        column.columnDef.meta?.filter?.type === 'select' &&
        Boolean(column.columnDef.meta.filter.options?.length),
    )

  const hideableColumns = table
    .getAllLeafColumns()
    .filter(
      (column) =>
        column.id !== SELECTION_COLUMN_ID && column.id !== EXPAND_COLUMN_ID && column.getCanHide(),
    )

  const hasHiddenColumns = hideableColumns.some((column) => !column.getIsVisible())
  const hasMainRow =
    Boolean(toolbar) ||
    enableGlobalFilter ||
    facetedFilterColumns.length > 0 ||
    (enableColumnVisibility && hideableColumns.length > 0) ||
    enableDensityToggle

  const hasActiveFilters = globalFilter.trim().length > 0 || columnFilters.length > 0
  const hasSelection = selectedRows.length > 0 && bulkActionsPosition === 'toolbar'

  if (!hasMainRow && !hasActiveFilters && !hasSelection) {
    return null
  }

  return (
    <div
      data-slot="data-grid-toolbar"
      className="space-y-2.5"
    >
      {hasMainRow && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {enableGlobalFilter && (
            <div className="relative w-full sm:w-64">
              <SearchIcon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={globalFilter}
                onChange={(event) => onGlobalFilterChange(event.target.value)}
                placeholder={searchPlaceholder ?? content.searchPlaceholder.value}
                aria-label={searchPlaceholder ?? content.searchPlaceholder.value}
                className="h-8 pl-8 pr-7 text-sm"
              />
              {globalFilter.length > 0 && (
                <button
                  type="button"
                  aria-label={content.clearSearch.value}
                  onClick={() => onGlobalFilterChange('')}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground transition-colors hover:text-foreground"
                >
                  <XIcon className="size-3.5" />
                </button>
              )}
            </div>
          )}

          {(facetedFilterColumns.length > 0 || Boolean(toolbar)) && (
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              {facetedFilterColumns.map((column) => (
                <DataGridColumnFilter
                  key={column.id}
                  column={column}
                  variant="pill"
                  clientSide={clientSide}
                />
              ))}

              {toolbar}
            </div>
          )}

          {(enableDensityToggle || (enableColumnVisibility && hideableColumns.length > 0)) && (
            <div className="ml-auto flex shrink-0 items-center gap-1.5">
              {enableDensityToggle && (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 px-2.5 text-xs"
                        aria-label={content.density.value}
                      >
                        <Rows3Icon className="size-3.5" />
                        <span className="hidden sm:inline">{content.density}</span>
                      </Button>
                    }
                  />
                  <DropdownMenuContent
                    align="end"
                    className="w-40"
                  >
                    <DropdownMenuRadioGroup
                      value={density}
                      onValueChange={(value) => {
                        if (value === 'compact' || value === 'default' || value === 'comfortable') {
                          onDensityChange(value)
                        }
                      }}
                    >
                      <DropdownMenuRadioItem value="compact">
                        {content.densityCompact}
                      </DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="default">
                        {content.densityDefault}
                      </DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="comfortable">
                        {content.densityComfortable}
                      </DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              {enableColumnVisibility && hideableColumns.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 px-2.5 text-xs"
                      >
                        <SlidersHorizontalIcon className="size-3.5" />
                        <span>{content.columns}</span>
                      </Button>
                    }
                  />
                  <DropdownMenuContent
                    align="end"
                    className="w-48"
                  >
                    {hideableColumns.map((column) => (
                      <DropdownMenuCheckboxItem
                        key={column.id}
                        checked={column.getIsVisible()}
                        onCheckedChange={(checked) => column.toggleVisibility(Boolean(checked))}
                      >
                        {getColumnLabel(column)}
                      </DropdownMenuCheckboxItem>
                    ))}
                    {hasHiddenColumns && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => table.resetColumnVisibility()}>
                          {content.resetColumns}
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          )}
        </div>
      )}

      {hasActiveFilters && (
        <DataGridActiveFilters
          table={table}
          columnFilters={columnFilters}
          globalFilter={globalFilter}
          onClearGlobalFilter={() => onGlobalFilterChange('')}
          onResetAll={onResetFilters}
        />
      )}

      {hasSelection && (
        <div
          data-slot="data-grid-bulk-bar"
          role="region"
          aria-label={content.selectedCount.value.replace('{{count}}', String(selectedRows.length))}
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-sm"
        >
          <span className="font-medium text-foreground tabular-nums">
            {content.selectedCount.value.replace('{{count}}', String(selectedRows.length))}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {bulkActions?.(selectedRows, onClearSelection)}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClearSelection}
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
