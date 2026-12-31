import { createContext, useContext } from 'react'

export type DialogSurface = 'dialog' | 'drawer'

export interface DialogLoadingContextValue {
  /** Called by DialogContent when its `loading` prop changes. */
  setLoading: (loading: boolean) => void
  /** Active presentation surface chosen by DialogRenderer ('dialog' on desktop, 'drawer' on mobile). */
  surface?: DialogSurface
}

export const DialogLoadingContext = createContext<DialogLoadingContextValue | null>(null)

/** Consumed by Dialog primitives to sync loading state and active surface with DialogRenderer. */
export const useDialogLoadingContext = () => useContext(DialogLoadingContext)
