import { Toast } from '@base-ui/react/toast'
import { useIntlayer } from 'react-intlayer'

import { cn } from '@/shared/lib/utils'
import styles from './toast.module.css'
import { DEFAULT_TIMEOUT_MS, toast, toastManager } from './toast/toast-manager'
import type {
  ToastAction,
  ToastApi,
  ToastOptions,
  ToastPosition,
  ToastPromiseOptions,
  ToastPromiseResult,
  ToastType,
} from './toast/toast-manager'
import { ToastList } from './toast/ToastList'

export type {
  ToastAction,
  ToastApi,
  ToastOptions,
  ToastPosition,
  ToastPromiseOptions,
  ToastPromiseResult,
  ToastType,
}
export { toast, toastManager }

const POSITION_CLASS: Record<ToastPosition, string> = {
  'top-right': styles.topRight,
  'top-left': styles.topLeft,
  'top-center': styles.topCenter,
  'bottom-right': styles.bottomRight,
  'bottom-left': styles.bottomLeft,
  'bottom-center': styles.bottomCenter,
}

export interface ToasterProps {
  position?: ToastPosition
  limit?: number
  timeout?: number
}

export function Toaster({
  position = 'top-right',
  limit = 4,
  timeout = DEFAULT_TIMEOUT_MS,
}: ToasterProps) {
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
          <ToastList
            position={position}
            defaultTimeout={timeout}
          />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  )
}
