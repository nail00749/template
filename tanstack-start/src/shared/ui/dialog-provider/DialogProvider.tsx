import { createContext, useContext } from 'react'
import { useDialogManager } from './useDialog'
import type { ReactNode } from 'react'
import type { DialogManagerReturn, DialogMobileVariant } from './useDialog'
import { DialogRenderer } from './DialogRenderer'

const DialogContext = createContext<DialogManagerReturn | undefined>(undefined)

export interface DialogProviderProps {
  children: ReactNode
  /** Default presentation on mobile viewports (< 768px). Defaults to 'bottom-sheet'. */
  mobileVariant?: DialogMobileVariant
  /** Force mobile or desktop presentation (useful in previews/tests). */
  forceMobile?: boolean
}

export function DialogProvider({
  children,
  mobileVariant = 'bottom-sheet',
  forceMobile,
}: DialogProviderProps) {
  const dialogManager = useDialogManager()

  return (
    <DialogContext.Provider value={dialogManager}>
      {children}

      <DialogRenderer
        dialogs={dialogManager.dialogs}
        onClose={dialogManager.close}
        onRemove={dialogManager.remove}
        defaultMobileVariant={mobileVariant}
        forceMobile={forceMobile}
      />
    </DialogContext.Provider>
  )
}

export function useDialog(): DialogManagerReturn {
  const context = useContext(DialogContext)
  if (!context) {
    throw new Error('useDialog must be used within DialogProvider')
  }
  return context
}
