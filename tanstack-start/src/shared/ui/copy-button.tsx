import { useEffect, useRef, useState } from 'react'
import { CheckIcon, CopyIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { toast } from './toast'

import { cn } from '@/shared/lib/utils'
import { Button, type ButtonProps } from '@/shared/ui/button'

export interface CopyButtonProps extends Omit<ButtonProps, 'onClick' | 'children'> {
  value: string
  copiedMessage?: string
  showToast?: boolean
  resetDelay?: number
  label?: string
}

export function CopyButton({
  value,
  copiedMessage,
  showToast = true,
  resetDelay = 1800,
  label,
  variant = 'ghost',
  size = 'icon-sm',
  className,
  'aria-label': ariaLabelProp,
  ...props
}: CopyButtonProps) {
  const content = useIntlayer('shared-ui-copy-button')
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  const handleCopy = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value)
      } else {
        throw new Error('Clipboard API unavailable')
      }

      setCopied(true)
      if (showToast) {
        toast.success(copiedMessage ?? content.copied.value)
      }
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
      timerRef.current = window.setTimeout(() => {
        setCopied(false)
        timerRef.current = null
      }, resetDelay)
    } catch {
      if (showToast) {
        toast.error(content.failed.value)
      }
    }
  }

  const ariaLabel = ariaLabelProp ?? (copied ? content.copied.value : content.copy.value)

  return (
    <Button
      type="button"
      variant={variant}
      size={label ? (size === 'icon-sm' ? 'sm' : size) : size}
      aria-label={ariaLabel}
      title={ariaLabel}
      onClick={() => void handleCopy()}
      className={cn(className)}
      {...props}
    >
      <span
        aria-hidden="true"
        className="relative flex size-4 items-center justify-center"
      >
        <CopyIcon
          className={cn(
            'size-4 transition-[opacity,scale,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)]',
            copied ? 'scale-[0.25] opacity-0 blur-[4px]' : 'scale-100 opacity-100 blur-0',
          )}
        />
        <CheckIcon
          className={cn(
            'absolute size-4 text-success transition-[opacity,scale,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)]',
            copied ? 'scale-100 opacity-100 blur-0' : 'scale-[0.25] opacity-0 blur-[4px]',
          )}
        />
      </span>
      {label && <span>{copied ? content.copied : label}</span>}
    </Button>
  )
}
