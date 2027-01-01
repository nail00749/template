import { SearchIcon, XIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import type { ColumnFiltersState, RowData, Table } from '@tanstack/react-table'
import { DATE_FORMATS, formatDate } from '@/shared/lib/formatDate'
import { useAppLocale } from '@/shared/lib/i18n'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import type { DateRange } from '@/shared/ui/date-range-picker'
import { getColumnLabel, type DataGridFeatures } from './types'

export function isDateRangeValue(value: unknown): value is DateRange {
  return typeof value === 'object' && value !== null && ('from' in value || 'to' in value)
}

export interface DataGridActiveFiltersProps<T extends RowData> {
  table: Table<DataGridFeatures, T>
  columnFilters: ColumnFiltersState
  globalFilter: string
  onClearGlobalFilter: () => void
  onResetAll: () => void
}

export function DataGridActiveFilters<T extends RowData>({
  table,
  columnFilters,
  globalFilter,
  onClearGlobalFilter,
  onResetAll,
}: DataGridActiveFiltersProps<T>) {
  const { locale } = useAppLocale()
  const content = useIntlayer('shared-ui-data-grid')

  const hasGlobal = globalFilter.trim().length > 0
  if (!hasGlobal && columnFilters.length === 0) {
    return null
  }

  return (
    <div
      data-slot="data-grid-active-filters"
      className="flex flex-wrap items-center gap-1.5"
    >
      {hasGlobal && (
        <Badge
          variant="secondary"
          className="gap-1.5 pr-1 font-normal"
        >
          <SearchIcon className="size-3 text-muted-foreground" />
          <span className="max-w-44 truncate">{globalFilter}</span>
          <button
            type="button"
            aria-label={content.clearSearch.value}
            onClick={onClearGlobalFilter}
            className="rounded-sm p-0.5 text-muted-foreground transition-colors hover:bg-muted-foreground/20 hover:text-foreground"
          >
            <XIcon className="size-3" />
          </button>
        </Badge>
      )}

      {columnFilters.map((filter) => {
        const column = table.getColumn(filter.id)
        if (!column) {
          return null
        }

        const label = getColumnLabel(column)
        const config = column.columnDef.meta?.filter
        let displayValue = String(filter.value)

        if (Array.isArray(filter.value)) {
          displayValue = filter.value
            .map((val) => {
              const option = config?.options?.find((opt) => opt.value === String(val))
              return option?.label ?? String(val)
            })
            .join(', ')
        } else if (isDateRangeValue(filter.value)) {
          const from = filter.value.from
            ? formatDate(filter.value.from, DATE_FORMATS.SHORT_DATE, undefined, locale)
            : '…'
          const to = filter.value.to
            ? formatDate(filter.value.to, DATE_FORMATS.SHORT_DATE, undefined, locale)
            : '…'
          displayValue = `${from} — ${to}`
        } else if (config?.options) {
          const option = config.options.find((opt) => opt.value === String(filter.value))
          if (option) {
            displayValue = option.label
          }
        }

        return (
          <Badge
            key={filter.id}
            variant="secondary"
            className="gap-1.5 pr-1 font-normal"
          >
            <span className="text-muted-foreground">{label}:</span>
            <span className="max-w-48 truncate font-medium text-foreground">{displayValue}</span>
            <button
              type="button"
              aria-label={`${content.clearFilter.value}: ${label}`}
              onClick={() => column.setFilterValue(undefined)}
              className="rounded-sm p-0.5 text-muted-foreground transition-colors hover:bg-muted-foreground/20 hover:text-foreground"
            >
              <XIcon className="size-3" />
            </button>
          </Badge>
        )
      })}

      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onResetAll}
        className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
      >
        {content.resetFilters}
      </Button>
    </div>
  )
}
