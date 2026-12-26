import * as React from 'react'
import { Toggle as TogglePrimitive } from '@base-ui/react/toggle'
import { ToggleGroup as ToggleGroupPrimitive } from '@base-ui/react/toggle-group'
import type { VariantProps } from 'class-variance-authority'

import { cn } from '@/shared/lib/utils'
import { toggleVariants } from '@/shared/ui/toggle'

const ToggleGroupContext = React.createContext<
  VariantProps<typeof toggleVariants> & { spacing?: number }
>({
  size: 'default',
  variant: 'default',
  spacing: 0,
})

type ToggleGroupProps<Value extends string = string> = ToggleGroupPrimitive.Props<Value> &
  VariantProps<typeof toggleVariants> & {
    spacing?: number
  }

function ToggleGroup<Value extends string = string>({
  className,
  variant = 'default',
  size = 'default',
  spacing = 0,
  children,
  ...props
}: ToggleGroupProps<Value>) {
  const contextValue = React.useMemo(() => ({ variant, size, spacing }), [variant, size, spacing])

  return (
    <ToggleGroupPrimitive
      data-slot="toggle-group"
      data-variant={variant}
      data-size={size}
      data-spacing={spacing}
      style={{ '--gap': spacing } as React.CSSProperties}
      className={cn(
        'group/toggle-group flex w-fit items-center rounded-md data-[spacing=0]:data-[variant=outline]:shadow-xs',
        spacing > 0 && 'gap-[calc(var(--spacing)*var(--gap))]',
        className,
      )}
      {...props}
    >
      <ToggleGroupContext.Provider value={contextValue}>{children}</ToggleGroupContext.Provider>
    </ToggleGroupPrimitive>
  )
}

type ToggleGroupItemProps<Value extends string = string> = TogglePrimitive.Props<Value> &
  VariantProps<typeof toggleVariants>

function ToggleGroupItem<Value extends string = string>({
  className,
  children,
  variant,
  size,
  ...props
}: ToggleGroupItemProps<Value>) {
  const context = React.useContext(ToggleGroupContext)
  const resolvedVariant = context.variant ?? variant ?? 'default'
  const resolvedSize = context.size ?? size ?? 'default'

  return (
    <TogglePrimitive
      data-slot="toggle-group-item"
      data-variant={resolvedVariant}
      data-size={resolvedSize}
      className={cn(
        toggleVariants({ variant: resolvedVariant, size: resolvedSize }),
        'min-w-0 shrink-0 shadow-none focus:z-10 focus-visible:z-10',
        context.spacing === 0 &&
          'rounded-none first:rounded-l-md last:rounded-r-md data-[variant=outline]:border-l-0 data-[variant=outline]:first:border-l',
        className,
      )}
      {...props}
    >
      {children}
    </TogglePrimitive>
  )
}

export { ToggleGroup, ToggleGroupItem }
