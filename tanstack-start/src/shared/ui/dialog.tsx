import * as React from 'react'
import { useEffect, useLayoutEffect } from 'react'
import { useIntlayer } from 'react-intlayer'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { XIcon } from 'lucide-react'
import { useDialogLoadingContext } from './dialog-provider/DialogLoadingContext'

import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { DrawerClose, DrawerContent, DrawerDescription, DrawerTitle } from '@/shared/ui/drawer'

function Dialog({ ...props }: DialogPrimitive.Root.Props) {
  return (
    <DialogPrimitive.Root
      data-slot="dialog"
      {...props}
    />
  )
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return (
    <DialogPrimitive.Trigger
      data-slot="dialog-trigger"
      {...props}
    />
  )
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return (
    <DialogPrimitive.Portal
      data-slot="dialog-portal"
      {...props}
    />
  )
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  const surface = useDialogLoadingContext()?.surface
  if (surface === 'drawer') {
    return (
      <DrawerClose
        data-slot="dialog-close"
        {...(props as React.ComponentProps<typeof DrawerClose>)}
      />
    )
  }

  return (
    <DialogPrimitive.Close
      data-slot="dialog-close"
      {...props}
    />
  )
}

function DialogOverlay({ className, ...props }: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        'fixed inset-0 isolate z-50 bg-black/40 transition-opacity duration-200 ease-out supports-backdrop-filter:backdrop-blur-[2px] data-starting-style:opacity-0 data-ending-style:opacity-0',
        className,
      )}
      {...props}
    />
  )
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  loading = false,
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean
  loading?: boolean
}) {
  const content = useIntlayer('shared-ui-dialog')
  const loadingContext = useDialogLoadingContext()
  const surface = loadingContext?.surface

  useLayoutEffect(() => {
    loadingContext?.setLoading(loading)
  }, [loading, loadingContext])
  useEffect(() => {
    return () => loadingContext?.setLoading(false)
  }, [loadingContext])

  if (surface === 'drawer') {
    return (
      <DrawerContent
        aria-busy={loading || undefined}
        data-responsive-dialog="bottom-sheet"
        className="w-full max-w-none"
        {...(props as React.ComponentProps<typeof DrawerContent>)}
      >
        <div
          className={cn(
            'grid min-w-0 gap-5 px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] [&>*]:min-w-0',
            className,
            'max-w-none sm:max-w-none',
          )}
        >
          {children}
        </div>

        {showCloseButton && !loading && (
          <DrawerClose
            data-slot="dialog-close"
            render={
              <Button
                variant="ghost"
                className="absolute top-3 right-3"
                size="icon-sm"
              />
            }
          >
            <XIcon />

            <span className="sr-only">{content.close}</span>
          </DrawerClose>
        )}
      </DrawerContent>
    )
  }

  return (
    <DialogPortal>
      <DialogOverlay />

      <DialogPrimitive.Popup
        data-slot="dialog-content"
        aria-busy={loading || undefined}
        className={cn(
          'fixed top-1/2 left-1/2 z-50 grid w-full max-w-[95vw] min-w-0 -translate-x-1/2 -translate-y-1/2 gap-6 rounded-xl bg-background p-6 text-sm shadow-lg ring-1 ring-foreground/10 outline-none [&>*]:min-w-0',
          'transition-[opacity,scale,translate] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] data-starting-style:translate-y-[calc(-50%+8px)] data-starting-style:scale-[0.96] data-starting-style:opacity-0 data-ending-style:translate-y-[calc(-50%+4px)] data-ending-style:scale-[0.96] data-ending-style:opacity-0',
          className,
        )}
        {...props}
      >
        {children}

        {showCloseButton && !loading && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            render={
              <Button
                variant="ghost"
                className="absolute top-4 right-4"
                size="icon-sm"
              />
            }
          >
            <XIcon />

            <span className="sr-only">{content.close}</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-header"
      className={cn('flex flex-col gap-2', className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<'div'> & {
  showCloseButton?: boolean
}) {
  const content = useIntlayer('shared-ui-dialog')
  return (
    <div
      data-slot="dialog-footer"
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    >
      {children}

      {showCloseButton && (
        <DialogClose render={<Button variant="outline" />}>{content.close}</DialogClose>
      )}
    </div>
  )
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  const surface = useDialogLoadingContext()?.surface
  if (surface === 'drawer') {
    return (
      <DrawerTitle
        data-slot="dialog-title"
        className={cn('leading-none font-medium', className)}
        {...(props as React.ComponentProps<typeof DrawerTitle>)}
      />
    )
  }

  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('leading-none font-medium', className)}
      {...props}
    />
  )
}

function DialogDescription({ className, ...props }: DialogPrimitive.Description.Props) {
  const surface = useDialogLoadingContext()?.surface
  if (surface === 'drawer') {
    return (
      <DrawerDescription
        data-slot="dialog-description"
        className={cn(
          'text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground',
          className,
        )}
        {...(props as React.ComponentProps<typeof DrawerDescription>)}
      />
    )
  }

  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        'text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground',
        className,
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
