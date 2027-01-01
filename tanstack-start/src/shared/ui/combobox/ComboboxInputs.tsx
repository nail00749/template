import * as React from 'react'
import { Combobox as ComboboxPrimitive } from '@base-ui/react'
import { ChevronDownIcon, XIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'

import { cn } from '@/shared/lib/utils'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/shared/ui/input-group'

const Combobox = ComboboxPrimitive.Root

function ComboboxValue({
  className,
  ...props
}: ComboboxPrimitive.Value.Props & { className?: string }) {
  return (
    <span
      data-slot="combobox-value"
      className={cn('min-w-0 flex-1 overflow-hidden truncate text-left', className)}
    >
      <ComboboxPrimitive.Value {...props} />
    </span>
  )
}

function ComboboxSelectTrigger({ className, children, ...props }: ComboboxPrimitive.Trigger.Props) {
  return (
    <ComboboxPrimitive.Trigger
      data-slot="combobox-select-trigger"
      className={cn(
        'group/combobox-trigger border-input dark:bg-input/30 dark:hover:bg-input/50 focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 flex h-9 w-full min-w-0 items-center justify-between gap-2 overflow-hidden rounded-md border bg-transparent py-2 pr-2.5 pl-3 text-sm shadow-xs transition-[color,box-shadow,border-color,background-color] duration-150 outline-none focus-visible:ring-[3px] aria-invalid:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
        className,
      )}
      {...props}
    >
      {children}
      <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-data-popup-open/combobox-trigger:rotate-180" />
    </ComboboxPrimitive.Trigger>
  )
}

function ComboboxTrigger({
  className,
  children,
  'aria-label': ariaLabelProp,
  ...props
}: ComboboxPrimitive.Trigger.Props) {
  const content = useIntlayer('shared-ui-combobox')
  const ariaLabel = ariaLabelProp ?? content.openList.value
  return (
    <ComboboxPrimitive.Trigger
      data-slot="combobox-trigger"
      aria-label={ariaLabel}
      className={cn("group/combobox-trigger [&_svg:not([class*='size-'])]:size-4", className)}
      {...props}
    >
      {children}

      <ChevronDownIcon className="pointer-events-none size-4 text-muted-foreground transition-transform duration-200 ease-out group-data-popup-open/combobox-trigger:rotate-180" />
    </ComboboxPrimitive.Trigger>
  )
}

function ComboboxClear({
  className,
  'aria-label': ariaLabelProp,
  ...props
}: ComboboxPrimitive.Clear.Props) {
  const content = useIntlayer('shared-ui-combobox')
  const ariaLabel = ariaLabelProp ?? content.clearValue.value
  return (
    <ComboboxPrimitive.Clear
      data-slot="combobox-clear"
      aria-label={ariaLabel}
      render={
        <InputGroupButton
          variant="ghost"
          size="icon-xs"
        />
      }
      className={cn(className)}
      {...props}
    >
      <XIcon className="pointer-events-none" />
    </ComboboxPrimitive.Clear>
  )
}

function ComboboxInput({
  className,
  anchorRef,
  children,
  disabled = false,
  showTrigger = true,
  showClear = false,
  ...props
}: ComboboxPrimitive.Input.Props & {
  anchorRef?: React.Ref<HTMLDivElement>
  showTrigger?: boolean
  showClear?: boolean
}) {
  const hasAddon = showTrigger || showClear

  return (
    <InputGroup
      ref={anchorRef}
      className={cn('w-auto', className)}
    >
      <ComboboxPrimitive.Input
        render={<InputGroupInput disabled={disabled} />}
        {...props}
      />

      {hasAddon && (
        <InputGroupAddon align="inline-end">
          {showTrigger && (
            <InputGroupButton
              size="icon-xs"
              variant="ghost"
              render={<ComboboxTrigger />}
              data-slot="input-group-button"
              className="group-has-data-[slot=combobox-clear]/input-group:hidden data-pressed:bg-transparent"
              disabled={disabled}
            />
          )}

          {showClear && <ComboboxClear disabled={disabled} />}
        </InputGroupAddon>
      )}

      {children}
    </InputGroup>
  )
}

function useComboboxAnchor() {
  return React.useRef<HTMLDivElement | null>(null)
}

export {
  Combobox,
  ComboboxClear,
  ComboboxInput,
  ComboboxSelectTrigger,
  ComboboxTrigger,
  ComboboxValue,
  useComboboxAnchor,
}
