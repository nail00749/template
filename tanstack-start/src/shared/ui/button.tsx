import type { ReactNode } from 'react'
import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'

import { cn } from '@/shared/lib/utils'
import { MorphWidth } from '@/shared/ui/morph-size'
import { Spinner } from '@/shared/ui/spinner'
import styles from './button.module.css'

const buttonVariants = cva(
  "relative cursor-pointer focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 rounded-md border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-[3px] aria-invalid:ring-[3px] [&_svg:not([class*='size-'])]:size-4 inline-flex items-center justify-center whitespace-nowrap transition-[color,background-color,border-color,box-shadow,scale,opacity] duration-150 ease-out active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50 disabled:active:scale-100 [&_svg]:pointer-events-none shrink-0 [&_svg]:shrink-0 outline-none group/button select-none",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/80',
        outline:
          'border-input bg-background hover:bg-muted hover:text-muted-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground shadow-xs',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-secondary/80 aria-expanded:bg-secondary aria-expanded:text-secondary-foreground',
        ghost:
          'hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground',
        destructive:
          'bg-destructive/10 hover:bg-destructive/20 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 dark:bg-destructive/20 text-destructive focus-visible:border-destructive/40 dark:hover:bg-destructive/30',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default:
          'h-9 gap-1.5 px-2.5 in-data-[slot=button-group]:rounded-md has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2',
        xs: "h-6 gap-1 rounded-[min(var(--radius-md),8px)] px-2 text-xs in-data-[slot=button-group]:rounded-md has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: 'h-8 gap-1 rounded-[min(var(--radius-md),10px)] px-2.5 in-data-[slot=button-group]:rounded-md has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5',
        lg: 'h-14 gap-1.5 px-2.5 py-2 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3',
        icon: 'size-9',
        'icon-xs':
          "size-6 rounded-[min(var(--radius-md),8px)] in-data-[slot=button-group]:rounded-md [&_svg:not([class*='size-'])]:size-3",
        'icon-sm':
          'size-8 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-md',
        'icon-lg': 'size-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

type ButtonVariants = VariantProps<typeof buttonVariants>

export type ButtonLoadingMode = 'expand' | 'slot' | 'circle' | 'beam'

export type ButtonProps = ButtonPrimitive.Props &
  ButtonVariants & {
    loading?: boolean
    loadingMode?: ButtonLoadingMode
    loadingText?: ReactNode
  }

const contentGapBySize = {
  default: 'gap-1.5',
  xs: 'gap-1',
  sm: 'gap-1',
  lg: 'gap-1.5',
  icon: '',
  'icon-xs': '',
  'icon-sm': '',
  'icon-lg': '',
} satisfies Record<NonNullable<ButtonVariants['size']>, string>

function isIconSize(size?: ButtonVariants['size']): boolean {
  return size === 'icon' || size === 'icon-xs' || size === 'icon-sm' || size === 'icon-lg'
}

function Button({
  className,
  variant = 'default',
  size = 'default',
  loading,
  loadingMode = 'expand',
  loadingText,
  children,
  disabled,
  ...props
}: ButtonProps) {
  const isLoading = Boolean(loading)
  const hasLoadingProp = loading !== undefined
  const iconOnly = isIconSize(size)
  const effectiveMode: ButtonLoadingMode = iconOnly ? 'slot' : loadingMode
  const gapClass = contentGapBySize[size ?? 'default']

  return (
    <ButtonPrimitive
      data-slot="button"
      data-loading={isLoading ? 'true' : undefined}
      data-loading-mode={isLoading ? effectiveMode : undefined}
      className={cn(
        buttonVariants({ variant, size, className }),
        hasLoadingProp && styles.loadingBase,
        isLoading && effectiveMode === 'circle' && styles.circleLoading,
      )}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading && effectiveMode === 'expand' && (
        <span
          aria-hidden="true"
          className={styles.shimmerOverlay}
        />
      )}

      {isLoading && effectiveMode === 'beam' && (
        <>
          <span
            aria-hidden="true"
            className={styles.beamOverlay}
          />
          <span
            aria-hidden="true"
            className={styles.beamBar}
          />
        </>
      )}

      {!hasLoadingProp ? (
        <span className={cn('inline-flex items-center justify-center', gapClass)}>{children}</span>
      ) : effectiveMode === 'slot' ? (
        <>
          <span
            aria-hidden={!isLoading || undefined}
            className={cn(styles.slotLoader, isLoading && styles.slotLoaderIn)}
          >
            <Spinner />
            {!iconOnly && loadingText ? <span>{loadingText}</span> : null}
          </span>
          <span
            className={cn(
              'inline-flex items-center justify-center',
              gapClass,
              styles.slotContent,
              isLoading && styles.slotContentOut,
            )}
          >
            {children}
          </span>
        </>
      ) : effectiveMode === 'circle' ? (
        <MorphWidth contentKey={isLoading}>
          {isLoading ? (
            <span className={cn('inline-flex items-center justify-center', styles.spinnerPop)}>
              <Spinner />
            </span>
          ) : (
            <span className={cn('inline-flex items-center justify-center', gapClass)}>
              {children}
            </span>
          )}
        </MorphWidth>
      ) : (
        <MorphWidth contentKey={isLoading ? 'loading' : 'idle'}>
          <span className={cn('inline-flex items-center justify-center', gapClass)}>
            {isLoading && (
              <span className={cn('inline-flex shrink-0', styles.spinnerPop)}>
                <Spinner />
              </span>
            )}
            {isLoading && loadingText ? <span>{loadingText}</span> : children}
          </span>
        </MorphWidth>
      )}
    </ButtonPrimitive>
  )
}

export { Button, buttonVariants }
