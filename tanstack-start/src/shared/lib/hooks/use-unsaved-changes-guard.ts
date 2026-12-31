import { useBlocker } from '@tanstack/react-router'
import { useIntlayer } from 'react-intlayer'

export interface UseUnsavedChangesGuardOptions {
  /** Whether the form or editor currently has unsaved changes. */
  when: boolean
  /** Custom confirmation prompt message (used with default browser confirm). */
  message?: string
  /** Optional custom async/sync confirmation handler (e.g. ConfirmDialog). Return true to allow leaving. */
  onConfirmLeave?: () => boolean | Promise<boolean>
  /** Also guard browser tab close/reload via beforeunload. Defaults to true. */
  enableBeforeUnload?: boolean
}

/**
 * Blocks TanStack Router navigation and browser tab unload when there are unsaved changes.
 */
export function useUnsavedChangesGuard({
  when,
  message,
  onConfirmLeave,
  enableBeforeUnload = true,
}: UseUnsavedChangesGuardOptions) {
  const content = useIntlayer('shared-hooks-unsaved-changes')
  const promptMessage = message ?? content.confirmMessage.value

  return useBlocker({
    disabled: !when,
    enableBeforeUnload: () => when && enableBeforeUnload,
    shouldBlockFn: async () => {
      if (!when) {
        return false
      }
      if (onConfirmLeave) {
        const allowLeave = await onConfirmLeave()
        return !allowLeave
      }
      if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
        return !window.confirm(promptMessage)
      }
      return false
    },
  })
}
