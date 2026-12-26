import type * as React from 'react'
import { cn } from '@/shared/lib/utils'

export interface ContainerProps extends React.ComponentProps<'div'> {
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full'
}

const maxWidthClasses = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  full: 'max-w-full',
} as const

export function Container({ className, maxWidth = '2xl', ...props }: ContainerProps) {
  return (
    <div
      className={cn('mx-auto w-full px-4', maxWidthClasses[maxWidth], className)}
      {...props}
    />
  )
}
