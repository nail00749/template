import { NumberField as NumberFieldPrimitive } from '@base-ui/react/number-field'
import { MinusIcon, MoveHorizontalIcon, PlusIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { cn } from '@/shared/lib/utils'

function NumberField({ className, ...props }: NumberFieldPrimitive.Root.Props) {
  return (
    <NumberFieldPrimitive.Root
      data-slot="number-field"
      className={cn('flex flex-col gap-1.5', className)}
      {...props}
    />
  )
}

function NumberFieldScrubArea({
  className,
  children,
  ...props
}: NumberFieldPrimitive.ScrubArea.Props) {
  return (
    <NumberFieldPrimitive.ScrubArea
      data-slot="number-field-scrub-area"
      className={cn(
        'inline-flex w-fit cursor-ew-resize items-center gap-1.5 select-none',
        className,
      )}
      {...props}
    >
      {children}
      <NumberFieldPrimitive.ScrubAreaCursor
        data-slot="number-field-scrub-cursor"
        className="pointer-events-none drop-shadow-sm"
      >
        <MoveHorizontalIcon className="size-4 text-foreground" />
      </NumberFieldPrimitive.ScrubAreaCursor>
    </NumberFieldPrimitive.ScrubArea>
  )
}

function NumberFieldGroup({ className, ...props }: NumberFieldPrimitive.Group.Props) {
  return (
    <NumberFieldPrimitive.Group
      data-slot="number-field-group"
      className={cn(
        'flex h-9 w-full items-stretch overflow-hidden rounded-md border border-input bg-transparent shadow-xs transition-[color,box-shadow,border-color] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:bg-input/30 dark:aria-invalid:ring-destructive/40',
        className,
      )}
      {...props}
    />
  )
}

function NumberFieldDecrement({
  className,
  children,
  'aria-label': ariaLabelProp,
  ...props
}: NumberFieldPrimitive.Decrement.Props) {
  const content = useIntlayer('shared-ui-number-field')
  return (
    <NumberFieldPrimitive.Decrement
      data-slot="number-field-decrement"
      aria-label={ariaLabelProp ?? content.decrement.value}
      className={cn(
        'flex w-9 shrink-0 items-center justify-center border-r border-input bg-muted/40 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40',
        className,
      )}
      {...props}
    >
      {children ?? <MinusIcon className="size-3.5" />}
    </NumberFieldPrimitive.Decrement>
  )
}

function NumberFieldIncrement({
  className,
  children,
  'aria-label': ariaLabelProp,
  ...props
}: NumberFieldPrimitive.Increment.Props) {
  const content = useIntlayer('shared-ui-number-field')
  return (
    <NumberFieldPrimitive.Increment
      data-slot="number-field-increment"
      aria-label={ariaLabelProp ?? content.increment.value}
      className={cn(
        'flex w-9 shrink-0 items-center justify-center border-l border-input bg-muted/40 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40',
        className,
      )}
      {...props}
    >
      {children ?? <PlusIcon className="size-3.5" />}
    </NumberFieldPrimitive.Increment>
  )
}

function NumberFieldInput({ className, ...props }: NumberFieldPrimitive.Input.Props) {
  return (
    <NumberFieldPrimitive.Input
      data-slot="number-field-input"
      className={cn(
        'min-w-0 flex-1 bg-transparent px-3 text-center text-sm font-medium text-foreground tabular-nums outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}

export {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldScrubArea,
}
