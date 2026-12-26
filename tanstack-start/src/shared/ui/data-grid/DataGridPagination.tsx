import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
} from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import type { OnChangeFn, PaginationState, RowData, Table } from '@tanstack/react-table'
import { cn } from '@/shared/lib/utils'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import type { DataGridFeatures } from './types'

interface DataGridPaginationProps<T extends RowData> {
  table: Table<DataGridFeatures, T>
  pagination: PaginationState
  onPaginationChange: OnChangeFn<PaginationState>
  dataSummary: string
  hasPagination: boolean
  pageSizeOptions?: ReadonlyArray<number>
  showPageSizeSelect: boolean
}

const pagerButtonClass =
  'inline-flex size-6.5 cursor-pointer items-center justify-center rounded-[5px] text-muted-foreground transition-[color,background-color,box-shadow,scale,opacity] duration-150 ease-out hover:bg-background hover:text-foreground hover:shadow-2xs active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 aria-disabled:pointer-events-none aria-disabled:opacity-35 dark:hover:bg-card'

export function DataGridPagination<T extends RowData>({
  table,
  pagination,
  onPaginationChange,
  dataSummary,
  hasPagination,
  pageSizeOptions,
  showPageSizeSelect,
}: DataGridPaginationProps<T>) {
  const content = useIntlayer('shared-ui-data-grid')
  const paginationContent = useIntlayer('shared-ui-pagination')
  const pageCount = table.getPageCount()
  const currentPage = pageCount === 0 ? 0 : pagination.pageIndex + 1
  const canPrevious = table.getCanPreviousPage()
  const canNext = table.getCanNextPage()
  const showFirstLast = pageCount > 2
  const showSelect = Boolean(showPageSizeSelect && pageSizeOptions)

  return (
    <div
      data-slot="data-grid-footer"
      className="flex flex-col gap-2.5 px-0.5 pt-1 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
        {dataSummary}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-end">
        {showSelect && pageSizeOptions && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{content.rowsPerPage}</span>
            <Select
              value={String(pagination.pageSize)}
              onValueChange={(value) => {
                if (!value) {
                  return
                }
                const nextPageSize = Number(value)
                if (!Number.isNaN(nextPageSize) && nextPageSize > 0) {
                  onPaginationChange({
                    pageIndex: 0,
                    pageSize: nextPageSize,
                  })
                }
              }}
            >
              <SelectTrigger
                size="sm"
                aria-label={content.rowsPerPage.value}
                className="h-8 w-[68px] rounded-lg border-border/80 bg-muted/35 text-xs font-medium shadow-none tabular-nums transition-[color,background-color,border-color] duration-150 hover:bg-muted/65 dark:bg-muted/25 dark:hover:bg-muted/45 [&_svg]:size-3.5"
              >
                <SelectValue>{pagination.pageSize}</SelectValue>
              </SelectTrigger>
              <SelectContent align="end">
                {pageSizeOptions.map((size) => (
                  <SelectItem
                    key={size}
                    value={String(size)}
                    className="text-xs tabular-nums"
                  >
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {showSelect && hasPagination && (
          <div
            aria-hidden="true"
            className="hidden h-4 w-px bg-border/80 sm:block"
          />
        )}

        {hasPagination && (
          <nav
            role="navigation"
            aria-label={paginationContent.pagination.value}
            data-slot="pagination"
            className="inline-flex h-8 items-center gap-0.5 rounded-lg border border-border/80 bg-muted/35 p-0.5 dark:bg-muted/25"
          >
            {showFirstLast && (
              <button
                type="button"
                aria-label={content.firstPage.value}
                aria-disabled={!canPrevious}
                tabIndex={canPrevious ? 0 : -1}
                className={pagerButtonClass}
                onClick={() => {
                  if (canPrevious) {
                    table.firstPage()
                  }
                }}
              >
                <ChevronsLeftIcon className="size-3.5" />
              </button>
            )}

            <button
              type="button"
              aria-label={paginationContent.previousPage.value}
              aria-disabled={!canPrevious}
              tabIndex={canPrevious ? 0 : -1}
              className={pagerButtonClass}
              onClick={() => {
                if (canPrevious) {
                  table.previousPage()
                }
              }}
            >
              <ChevronLeftIcon className="size-3.5" />
            </button>

            <span
              aria-current="page"
              className={cn(
                'min-w-[3.25rem] px-2 text-center text-xs font-medium text-foreground tabular-nums select-none',
              )}
            >
              {currentPage} / {pageCount}
            </span>

            <button
              type="button"
              aria-label={paginationContent.nextPage.value}
              aria-disabled={!canNext}
              tabIndex={canNext ? 0 : -1}
              className={pagerButtonClass}
              onClick={() => {
                if (canNext) {
                  table.nextPage()
                }
              }}
            >
              <ChevronRightIcon className="size-3.5" />
            </button>

            {showFirstLast && (
              <button
                type="button"
                aria-label={content.lastPage.value}
                aria-disabled={!canNext}
                tabIndex={canNext ? 0 : -1}
                className={pagerButtonClass}
                onClick={() => {
                  if (canNext) {
                    table.lastPage()
                  }
                }}
              >
                <ChevronsRightIcon className="size-3.5" />
              </button>
            )}
          </nav>
        )}
      </div>
    </div>
  )
}
