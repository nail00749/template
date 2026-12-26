import * as React from 'react'
import { CalendarIcon, XIcon } from 'lucide-react'
import type { DateRange } from 'react-day-picker'
import { useIntlayer } from 'react-intlayer'

import { DATE_FORMATS, formatDate } from '@/shared/lib/formatDate'
import { useIsMobile } from '@/shared/lib/hooks/use-mobile'
import { useAppLocale } from '@/shared/lib/i18n'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Calendar } from '@/shared/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover'

export type { DateRange }

export interface DateRangePickerProps {
  value?: DateRange | undefined
  onChange?: (range: DateRange | undefined) => void
  onBlur?: () => void
  disabled?: boolean
  placeholder?: string
  className?: string
  id?: string
  name?: string
  'aria-invalid'?: boolean
}

export function DateRangePicker({
  value,
  onChange,
  onBlur,
  disabled,
  placeholder: placeholderProp,
  className,
  id,
  name,
  'aria-invalid': ariaInvalid,
}: DateRangePickerProps) {
  const { locale } = useAppLocale()
  const isMobile = useIsMobile()
  const content = useIntlayer('shared-ui-date-range-picker')
  const [open, setOpen] = React.useState(false)
  const placeholder = placeholderProp ?? content.chooseRange.value

  const hasValue = Boolean(value?.from)

  const displayLabel = React.useMemo(() => {
    if (!value?.from) {
      return placeholder
    }
    const fromText = formatDate(value.from, DATE_FORMATS.SHORT_DATE, undefined, locale)
    if (!value.to) {
      return fromText
    }
    const toText = formatDate(value.to, DATE_FORMATS.SHORT_DATE, undefined, locale)
    return `${fromText} — ${toText}`
  }, [value, placeholder, locale])

  return (
    <div className="relative w-full">
      <Popover
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen)
          if (!nextOpen) {
            onBlur?.()
          }
        }}
      >
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="outline"
              disabled={disabled}
              id={id}
              name={name}
              aria-invalid={ariaInvalid}
              className={cn(
                'w-full justify-start text-left font-normal tabular-nums',
                hasValue && 'pr-8',
                !hasValue && 'text-muted-foreground',
                className,
              )}
            >
              <CalendarIcon className="size-4 shrink-0" />
              <span className="truncate">{displayLabel}</span>
            </Button>
          }
        />

        <PopoverContent
          className="w-auto p-0"
          align="start"
        >
          <Calendar
            mode="range"
            defaultMonth={value?.from}
            selected={value}
            numberOfMonths={isMobile ? 1 : 2}
            onSelect={(range) => {
              onChange?.(range)
            }}
          />
        </PopoverContent>
      </Popover>

      {hasValue && !disabled && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute top-1/2 right-1 size-7 -translate-y-1/2"
          aria-label={content.clearRange.value}
          onClick={() => onChange?.(undefined)}
        >
          <XIcon className="size-3.5" />
        </Button>
      )}
    </div>
  )
}
