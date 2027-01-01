import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Toast } from '@base-ui/react/toast'
import { CheckIcon, CopyIcon, XIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'

import { cn } from '@/shared/lib/utils'
import styles from '../toast.module.css'
import { toastManager } from './toast-manager'
import type { ToastPosition, ToastRichData } from './toast-manager'
import { getToastTheme } from './toast-theme'

function CopyDetailsButton({ details }: { details: string }) {
  const content = useIntlayer('shared-ui-toast')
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
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        return
      }
      await navigator.clipboard.writeText(details)
      setCopied(true)
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
      timerRef.current = window.setTimeout(() => {
        setCopied(false)
        timerRef.current = null
      }, 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={copied ? content.copiedDetails.value : content.copyDetails.value}
      title={copied ? content.copiedDetails.value : content.copyDetails.value}
      className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background/80 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {copied ? (
        <CheckIcon className="size-3.5 text-emerald-500" />
      ) : (
        <CopyIcon className="size-3.5" />
      )}
    </button>
  )
}

export function ToastList({
  position,
  defaultTimeout,
}: {
  position: ToastPosition
  defaultTimeout: number
}) {
  const { toasts } = Toast.useToastManager()
  const content = useIntlayer('shared-ui-toast')
  const isTop = position.startsWith('top')
  const swipeDirection: ('up' | 'down' | 'left' | 'right')[] = isTop
    ? ['up', 'right']
    : ['down', 'right']

  return (
    <>
      {toasts.map((item) => {
        const theme = getToastTheme(item.type)
        const rich = (item.data as ToastRichData | undefined) ?? {}
        const durationMs = rich.durationMs ?? item.timeout ?? defaultTimeout
        const showProgress = item.type !== 'loading' && durationMs > 0
        const hasActions = Boolean(item.actionProps || rich.secondaryAction)

        return (
          <Toast.Root
            key={item.id}
            toast={item}
            swipeDirection={swipeDirection}
            data-slot="toast"
            data-toast-type={item.type ?? 'default'}
            className={cn(
              styles.toast,
              isTop ? styles.topToast : styles.bottomToast,
              'relative overflow-hidden rounded-xl border p-3.5 shadow-xl shadow-black/10 backdrop-blur-md dark:shadow-black/40',
              theme.surface,
            )}
          >
            {/* Subtle top-left semantic glow */}
            <div
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute inset-0 bg-gradient-to-br opacity-90',
                theme.glow,
              )}
            />

            <Toast.Content className={cn(styles.content, 'relative flex items-start gap-3')}>
              <span
                aria-hidden="true"
                className={cn(
                  'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border',
                  theme.iconWrap,
                )}
              >
                {theme.icon}
              </span>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    {item.title ? (
                      <Toast.Title className="text-sm font-semibold leading-snug tracking-tight">
                        {item.title}
                      </Toast.Title>
                    ) : null}

                    {rich.badge ? (
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full border px-1.5 py-0.25 font-mono text-[10px] font-medium leading-4',
                          theme.badge,
                        )}
                      >
                        {rich.badge}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {rich.meta ? (
                      <span className="text-[11px] tabular-nums text-muted-foreground/80">
                        {rich.meta}
                      </span>
                    ) : null}

                    <Toast.Close
                      aria-label={content.closeLabel.value}
                      className="-mr-1 -mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground/75 transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                      <XIcon className="size-3.5" />
                    </Toast.Close>
                  </div>
                </div>

                {item.description ? (
                  <Toast.Description className="text-xs leading-relaxed text-muted-foreground">
                    {item.description}
                  </Toast.Description>
                ) : null}

                {rich.details ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/50 px-2.5 py-1.5">
                    <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-foreground/85">
                      {rich.details}
                    </code>
                    <CopyDetailsButton details={rich.details} />
                  </div>
                ) : null}

                {hasActions ? (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {item.actionProps ? (
                      <Toast.Action
                        className={cn(
                          'inline-flex h-7 items-center justify-center rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
                          theme.action,
                        )}
                      />
                    ) : null}

                    {rich.secondaryAction ? (
                      <button
                        type="button"
                        onClick={() => {
                          rich.secondaryAction?.onClick()
                          toastManager.close(item.id)
                        }}
                        className="inline-flex h-7 items-center justify-center rounded-md border border-border bg-background/60 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2"
                      >
                        {rich.secondaryAction.label}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </Toast.Content>

            {showProgress ? (
              <div
                aria-hidden="true"
                className={styles.progressTrack}
              >
                <div
                  className={cn(styles.progressBar, theme.progress)}
                  style={{ '--toast-duration': `${durationMs}ms` } as CSSProperties}
                />
              </div>
            ) : null}
          </Toast.Root>
        )
      })}
    </>
  )
}
