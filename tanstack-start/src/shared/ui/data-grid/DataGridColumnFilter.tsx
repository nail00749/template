import { CheckIcon, FilterIcon, PlusCircleIcon, SearchIcon, XIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useIntlayer } from 'react-intlayer'
import type { Column, ColumnFiltersState, RowData, Table } from '@tanstack/react-table'
import { DATE_FORMATS, formatDate } from '@/shared/lib/formatDate'
import { useAppLocale } from '@/shared/lib/i18n'
import { cn } from '@/shared/lib/utils'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { DateRangePicker, type DateRange } from '@/shared/ui/date-range-picker'
import { Input } from '@/shared/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover'
import { Separator } from '@/shared/ui/separator'
import { getColumnLabel, type DataGridFeatures } from './types'

interface DataGridColumnFilterProps<T extends RowData> {
  column: Column<DataGridFeatures, T, unknown>
  variant?: 'icon' | 'pill'
  clientSide?: boolean
}

function normalizeSelectedValues(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map(String)
  }
  if (typeof value === 'string' && value.length > 0) {
    return [value]
  }
  return []
}

function isDateRangeValue(value: unknown): value is DateRange {
  return typeof value === 'object' && value !== null && ('from' in value || 'to' in value)
}

const EMPTY_OPTIONS: ReadonlyArray<{ value: string; label: string }> = []

export function DataGridColumnFilter<T extends RowData>({
  column,
  variant = 'icon',
  clientSide = false,
}: DataGridColumnFilterProps<T>) {
  const content = useIntlayer('shared-ui-data-grid')
  const [optionQuery, setOptionQuery] = useState('')
  const filterConfig = column.columnDef.meta?.filter

  const filterValue = column.getFilterValue()
  const label = getColumnLabel(column)
  const facetedUniqueValues = clientSide ? column.getFacetedUniqueValues() : undefined

  const selectedValues = useMemo(() => normalizeSelectedValues(filterValue), [filterValue])
  const isFiltered = column.getIsFiltered()

  const options = filterConfig?.options ?? EMPTY_OPTIONS
  const filteredOptions = useMemo(() => {
    const query = optionQuery.trim().toLowerCase()
    if (!query) {
      return options
    }
    return options.filter((opt) => opt.label.toLowerCase().includes(query))
  }, [optionQuery, options])

  if (!filterConfig) {
    return null
  }

  const isMultiple = filterConfig.multiple !== false

  const toggleSelectOption = (optionValue: string) => {
    if (!isMultiple) {
      const next = selectedValues[0] === optionValue ? undefined : optionValue
      column.setFilterValue(next)
      return
    }
    const next = selectedValues.includes(optionValue)
      ? selectedValues.filter((item) => item !== optionValue)
      : [...selectedValues, optionValue]
    column.setFilterValue(next.length > 0 ? next : undefined)
  }

  return (
    <Popover>
      <PopoverTrigger
        render={
          variant === 'pill' ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 border-dashed px-2.5 text-xs font-medium"
            >
              <PlusCircleIcon className="size-3.5 text-muted-foreground" />
              <span>{label}</span>
              {selectedValues.length > 0 && (
                <>
                  <Separator
                    orientation="vertical"
                    className="mx-0.5 h-3.5"
                  />
                  {selectedValues.length > 2 ? (
                    <Badge
                      variant="secondary"
                      className="rounded-sm px-1.5 py-0 text-[11px] font-normal tabular-nums"
                    >
                      {selectedValues.length}
                    </Badge>
                  ) : (
                    <span className="flex items-center gap-1">
                      {selectedValues.map((val) => {
                        const match = options.find((opt) => opt.value === val)
                        return (
                          <Badge
                            key={val}
                            variant="secondary"
                            className="rounded-sm px-1.5 py-0 text-[11px] font-normal"
                          >
                            {match?.label ?? val}
                          </Badge>
                        )
                      })}
                    </span>
                  )}
                </>
              )}
            </Button>
          ) : (
            <button
              type="button"
              aria-label={`${content.filterColumn.value}: ${label}`}
              className={cn(
                'relative inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isFiltered ? 'text-primary' : 'text-muted-foreground/60 hover:text-foreground',
              )}
            >
              <FilterIcon className="size-3" />
              {isFiltered && (
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 right-0.5 size-1.5 rounded-full bg-primary"
                />
              )}
            </button>
          )
        }
      />

      <PopoverContent
        align="start"
        className={cn('p-2.5', filterConfig.type === 'date-range' ? 'w-72' : 'w-56')}
      >
        {filterConfig.type === 'text' && (
          <div className="space-y-2">
            <div className="relative">
              <Input
                value={typeof filterValue === 'string' ? filterValue : ''}
                onChange={(event) => {
                  const next = event.target.value
                  column.setFilterValue(next.length > 0 ? next : undefined)
                }}
                placeholder={filterConfig.placeholder ?? content.filterPlaceholder.value}
                aria-label={`${content.filterColumn.value}: ${label}`}
                className="h-8 pr-7 text-xs"
              />
              {typeof filterValue === 'string' && filterValue.length > 0 && (
                <button
                  type="button"
                  aria-label={content.clearFilter.value}
                  onClick={() => column.setFilterValue(undefined)}
                  className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <XIcon className="size-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {filterConfig.type === 'select' && (
          <div className="space-y-2">
            {options.length > 5 && (
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={optionQuery}
                  onChange={(event) => setOptionQuery(event.target.value)}
                  placeholder={content.filterSearchPlaceholder.value}
                  className="h-7 pl-7 text-xs"
                />
              </div>
            )}

            <div className="max-h-56 space-y-0.5 overflow-y-auto">
              {filteredOptions.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  {content.filterEmpty}
                </p>
              ) : (
                filteredOptions.map((option) => {
                  const isSelected = selectedValues.includes(option.value)
                  const facetCount = facetedUniqueValues?.get(option.value)

                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => toggleSelectOption(option.value)}
                      className={cn(
                        'flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent hover:text-accent-foreground',
                        isSelected && 'bg-accent/60 font-medium text-foreground',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex size-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors',
                          isSelected
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-input bg-background',
                        )}
                      >
                        {isSelected && <CheckIcon className="size-3" />}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{option.label}</span>
                      {facetCount !== undefined && (
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {facetCount}
                        </span>
                      )}
                    </button>
                  )
                })
              )}
            </div>

            {isFiltered && (
              <>
                <Separator />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => column.setFilterValue(undefined)}
                  className="h-7 w-full justify-center text-xs"
                >
                  {content.clearFilter}
                </Button>
              </>
            )}
          </div>
        )}

        {filterConfig.type === 'date-range' && (
          <div className="space-y-2">
            <DateRangePicker
              value={isDateRangeValue(filterValue) ? filterValue : undefined}
              onChange={(range) => {
                column.setFilterValue(range?.from || range?.to ? range : undefined)
              }}
              placeholder={filterConfig.placeholder}
            />
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

interface DataGridActiveFiltersProps<T extends RowData> {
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
