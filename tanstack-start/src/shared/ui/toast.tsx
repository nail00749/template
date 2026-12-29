import type { ReactNode } from 'react'
import { Toast } from '@base-ui/react/toast'
import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
  XIcon,
} from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { cn } from '@/shared/lib/utils'
import styles from './toast.module.css'

export type ToastType = 'default' | 'success' | 'error' | 'info' | 'warning' | 'loading'

export type ToastPosition =
  | 'top-right'
  | 'top-left'
  | 'top-center'
  | 'bottom-right'
  | 'bottom-left'
  | 'bottom-center'

export interface ToastOptions {
  id?: string
  description?: ReactNode
  duration?: number
  action?: {
    label: string
    onClick: () => void
  }
  onClose?: () => void
}

export interface ToastPromiseOptions<T> {
  loading: ReactNode
  success: ReactNode | ((value: T) => ReactNode)
  error: ReactNode | ((error: unknown) => ReactNode)
}

export const toastManager = Toast.createToastManager()

function addToast(type: ToastType, title: ReactNode, options?: ToastOptions): string {
  return toastManager.add({
    id: options?.id,
    title,
    description: options?.description,
    type,
    timeout: options?.duration ?? (type === 'loading' ? 0 : undefined),
    priority: type === 'error' ? 'high' : 'low',
    onClose: options?.onClose,
    actionProps: options?.action
      ? {
          children: options.action.label,
          onClick: options.action.onClick,
        }
      : undefined,
  })
}

export interface ToastApi {
  (title: ReactNode, options?: ToastOptions): string
  success: (title: ReactNode, options?: ToastOptions) => string
  error: (title: ReactNode, options?: ToastOptions) => string
  info: (title: ReactNode, options?: ToastOptions) => string
  warning: (title: ReactNode, options?: ToastOptions) => string
  loading: (title: ReactNode, options?: ToastOptions) => string
  dismiss: (id?: string) => void
  promise: <T>(promise: Promise<T>, options: ToastPromiseOptions<T>) => Promise<T>
}

export const toast: ToastApi = Object.assign(
  (title: ReactNode, options?: ToastOptions) => addToast('default', title, options),
  {
    success: (title: ReactNode, options?: ToastOptions) => addToast('success', title, options),
    error: (title: ReactNode, options?: ToastOptions) => addToast('error', title, options),
    info: (title: ReactNode, options?: ToastOptions) => addToast('info', title, options),
    warning: (title: ReactNode, options?: ToastOptions) => addToast('warning', title, options),
    loading: (title: ReactNode, options?: ToastOptions) => addToast('loading', title, options),
    dismiss: (id?: string) => {
      toastManager.close(id)
    },
    promise: <T,>(promise: Promise<T>, options: ToastPromiseOptions<T>): Promise<T> => {
      return toastManager.promise(promise, {
        loading: { title: options.loading, type: 'loading', timeout: 0 },
        success: (value) => ({
          title: typeof options.success === 'function' ? options.success(value) : options.success,
          type: 'success',
        }),
        error: (err: unknown) => ({
          title: typeof options.error === 'function' ? options.error(err) : options.error,
          type: 'error',
          priority: 'high',
        }),
      })
    },
  },
)

const POSITION_CLASS: Record<ToastPosition, string> = {
  'top-right': styles.topRight,
  'top-left': styles.topLeft,
  'top-center': styles.topCenter,
  'bottom-right': styles.bottomRight,
  'bottom-left': styles.bottomLeft,
  'bottom-center': styles.bottomCenter,
}

function getToastIcon(type?: string) {
  switch (type) {
    case 'success':
      return <CircleCheckIcon className="size-4 shrink-0" />
    case 'error':
      return <OctagonXIcon className="size-4 shrink-0 text-destructive-foreground" />
    case 'warning':
      return <TriangleAlertIcon className="size-4 shrink-0 text-amber-500" />
    case 'info':
      return <InfoIcon className="size-4 shrink-0 text-muted-foreground" />
    case 'loading':
      return <Loader2Icon className="size-4 shrink-0 animate-spin text-muted-foreground" />
    default:
      return null
  }
}

function getToastSurfaceClass(type?: string): string {
  switch (type) {
    case 'error':
      return 'border-destructive bg-destructive text-destructive-foreground'
    case 'success':
      return 'border-success bg-success text-white'
    default:
      return 'border-border bg-popover text-popover-foreground'
  }
}

function ToastList({ position }: { position: ToastPosition }) {
  const { toasts } = Toast.useToastManager()
  const content = useIntlayer('shared-ui-toast')
  const isTop = position.startsWith('top')
  const swipeDirection: ('up' | 'down' | 'left' | 'right')[] = isTop
    ? ['up', 'right']
    : ['down', 'right']

  return (
    <>
      {toasts.map((item) => {
        const icon = getToastIcon(item.type)
        const isSemanticFill = item.type === 'error' || item.type === 'success'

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
              'rounded-lg border px-3.5 py-3 shadow-lg',
              getToastSurfaceClass(item.type),
            )}
          >
            <Toast.Content className={cn(styles.content, 'flex items-start gap-2.5')}>
              {icon ? <span className="mt-0.5 flex shrink-0">{icon}</span> : null}

              <div className="min-w-0 flex-1 space-y-0.5">
                {item.title ? (
                  <Toast.Title className="text-sm font-medium leading-snug">
                    {item.title}
                  </Toast.Title>
                ) : null}
                {item.description ? (
                  <Toast.Description
                    className={cn(
                      'text-xs leading-relaxed',
                      isSemanticFill ? 'opacity-90' : 'text-muted-foreground',
                    )}
                  >
                    {item.description}
                  </Toast.Description>
                ) : null}
              </div>

              {item.actionProps ? (
                <Toast.Action
                  className={cn(
                    'shrink-0 rounded-md px-2 py-1 text-xs font-medium transition-opacity hover:opacity-85',
                    isSemanticFill
                      ? 'bg-white/15 text-current'
                      : 'bg-primary text-primary-foreground',
                  )}
                />
              ) : null}

              <Toast.Close
                aria-label={content.closeLabel.value}
                className={cn(
                  '-mr-1 -mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md opacity-70 transition-opacity hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2',
                  isSemanticFill ? 'text-current' : 'text-muted-foreground',
                )}
              >
                <XIcon className="size-3.5" />
              </Toast.Close>
            </Toast.Content>
          </Toast.Root>
        )
      })}
    </>
  )
}

export interface ToasterProps {
  position?: ToastPosition
  limit?: number
  timeout?: number
}

export function Toaster({ position = 'top-right', limit = 4, timeout = 4500 }: ToasterProps) {
  const content = useIntlayer('shared-ui-toast')

  return (
    <Toast.Provider
      toastManager={toastManager}
      limit={limit}
      timeout={timeout}
    >
      <Toast.Portal>
        <Toast.Viewport
          aria-label={content.viewportLabel.value}
          data-slot="toast-viewport"
          className={cn(styles.viewport, POSITION_CLASS[position])}
        >
          <ToastList position={position} />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  )
}
