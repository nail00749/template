import { useEffect, useRef, useState } from 'react'
import { CopyIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { toast } from './toast'

import { cn } from '@/shared/lib/utils'
import { Button, type ButtonProps } from '@/shared/ui/button'
import { MorphWidth } from '@/shared/ui/morph-size'
import styles from './copy-button.module.css'

export interface CopyButtonProps extends Omit<ButtonProps, 'onClick' | 'children'> {
  value: string
  copiedMessage?: string
  showToast?: boolean
  resetDelay?: number
  label?: string
}

const SPARK_CLASSES = [
  styles.spark1,
  styles.spark2,
  styles.spark3,
  styles.spark4,
  styles.spark5,
  styles.spark6,
] as const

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
  const [burstKey, setBurstKey] = useState(0)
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
      setBurstKey((prev) => prev + 1)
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
      data-copied={copied ? 'true' : undefined}
      onClick={() => void handleCopy()}
      className={cn(styles.button, copied && styles.copied, className)}
      {...props}
    >
      {copied && (
        <span
          key={`shimmer-${burstKey}`}
          aria-hidden="true"
          className={styles.shimmer}
        />
      )}

      <span
        aria-hidden="true"
        className="relative flex size-4 items-center justify-center"
      >
        {copied &&
          SPARK_CLASSES.map((sparkClass, index) => (
            <span
              key={`spark-${burstKey}-${index}`}
              className={cn(styles.spark, sparkClass)}
            />
          ))}

        <CopyIcon className={cn('size-4', styles.copyIcon, copied && styles.copyIconHidden)} />

        <svg
          viewBox="0 0 16 16"
          fill="none"
          className={cn(
            'size-4 text-emerald-600 dark:text-emerald-400',
            styles.checkIcon,
            copied ? styles.checkIconVisible : styles.checkIconHidden,
          )}
        >
          <path
            key={`check-${burstKey}`}
            d="M3.5 8.5L6.5 11.5L12.5 4.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={copied ? styles.checkPath : undefined}
          />
        </svg>
      </span>

      {label && <MorphWidth contentKey={copied}>{copied ? content.copied : label}</MorphWidth>}
    </Button>
  )
}
