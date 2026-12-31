import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useIsMobile } from '@/shared/lib/hooks/use-mobile'
import { Dialog } from '@/shared/ui/dialog'
import { Drawer } from '@/shared/ui/drawer'
import { DialogLoadingContext, type DialogSurface } from './DialogLoadingContext'
import type { DialogCloseReason, DialogConfig, DialogMobileVariant } from './useDialog'

interface DialogRendererProps {
  dialogs: Array<DialogConfig>
  onClose: (id: string, reason?: DialogCloseReason) => void
  onRemove: (id: string) => void
  defaultMobileVariant?: DialogMobileVariant
  forceMobile?: boolean
}

interface DialogItemProps {
  config: DialogConfig
  onClose: (id: string, reason?: DialogCloseReason) => void
  onRemove: (id: string) => void
  surface: DialogSurface
}

function DialogItem({ config, onClose, onRemove, surface }: DialogItemProps) {
  const isLoadingRef = useRef(false)
  const [isLoading, setIsLoading] = useState(false)

  const setLoading = useCallback((loading: boolean) => {
    isLoadingRef.current = loading
    setIsLoading(loading)
  }, [])

  const loadingContext = useMemo(() => ({ setLoading, surface }), [setLoading, surface])

  const handleClose = useCallback(
    (reason?: DialogCloseReason) => {
      const closeReason = reason === 'confirmed' || reason === 'cancelled' ? reason : 'dismissed'
      onClose(config.id, closeReason)
    },
    [config.id, onClose],
  )

  useEffect(() => {
    if (!config.open) {
      // Safety net if viewport resize switches surfaces mid-exit before onOpenChangeComplete fires.
      const timer = window.setTimeout(() => onRemove(config.id), 500)
      return () => window.clearTimeout(timer)
    }
    return undefined
  }, [config.id, config.open, onRemove, surface])

  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      if (!isOpen && !isLoadingRef.current) {
        onClose(config.id, 'dismissed')
      }
    },
    [config.id, onClose],
  )

  const handleOpenChangeComplete = useCallback(
    (isOpen: boolean) => {
      if (!isOpen) {
        onRemove(config.id)
      }
    },
    [config.id, onRemove],
  )

  if (surface === 'drawer') {
    return (
      <DialogLoadingContext.Provider value={loadingContext}>
        <Drawer
          direction="bottom"
          open={config.open}
          disablePointerDismissal={isLoading}
          onOpenChange={handleOpenChange}
          onOpenChangeComplete={handleOpenChangeComplete}
        >
          {config.render(handleClose)}
        </Drawer>
      </DialogLoadingContext.Provider>
    )
  }

  return (
    <DialogLoadingContext.Provider value={loadingContext}>
      <Dialog
        open={config.open}
        disablePointerDismissal={isLoading}
        onOpenChange={handleOpenChange}
        onOpenChangeComplete={handleOpenChangeComplete}
      >
        {config.render(handleClose)}
      </Dialog>
    </DialogLoadingContext.Provider>
  )
}

export function DialogRenderer({
  dialogs,
  onClose,
  onRemove,
  defaultMobileVariant = 'bottom-sheet',
  forceMobile,
}: DialogRendererProps) {
  const detectedMobile = useIsMobile()
  const isMobile = forceMobile ?? detectedMobile

  return (
    <>
      {dialogs.map((config) => {
        const mobileVariant = config.mobileVariant ?? defaultMobileVariant
        const surface: DialogSurface =
          isMobile && mobileVariant === 'bottom-sheet' ? 'drawer' : 'dialog'

        return (
          <DialogItem
            key={config.id}
            config={config}
            onClose={onClose}
            onRemove={onRemove}
            surface={surface}
          />
        )
      })}
    </>
  )
}
