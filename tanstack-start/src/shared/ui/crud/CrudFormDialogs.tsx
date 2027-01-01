import { LockIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { toast } from '@/shared/ui/toast'
import { SchemaForm } from './schema-form/SchemaForm'
import type { CrudFieldOverride, CrudObjectSchema } from './schema-introspect'

export interface CrudFormDialogsProps<
  TSchema extends CrudObjectSchema,
  TRow extends TSchema['Type'] & { id: string },
> {
  schema: TSchema
  fieldOverrides?: Partial<Record<keyof TSchema['Type'], CrudFieldOverride>>
  createOpen: boolean
  editingRow: TRow | null
  deletingRow: TRow | null
  isEditReadOnly: boolean
  isEditLockedByOther: boolean
  editLockHolderName?: string
  onCreateOpenChange: (open: boolean) => void
  onCloseEdit: () => void
  onCloseDelete: () => void
  onCreate?: (values: TSchema['Type']) => void | Promise<void>
  onUpdate?: (id: string, values: TSchema['Type']) => void | Promise<void>
  onDelete?: (row: TRow) => void | Promise<void>
}

export function CrudFormDialogs<
  TSchema extends CrudObjectSchema,
  TRow extends TSchema['Type'] & { id: string },
>({
  schema,
  fieldOverrides,
  createOpen,
  editingRow,
  deletingRow,
  isEditReadOnly,
  isEditLockedByOther,
  editLockHolderName,
  onCreateOpenChange,
  onCloseEdit,
  onCloseDelete,
  onCreate,
  onUpdate,
  onDelete,
}: CrudFormDialogsProps<TSchema, TRow>) {
  const content = useIntlayer('shared-ui-crud')

  return (
    <>
      <Dialog
        open={createOpen}
        onOpenChange={onCreateOpenChange}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{content.createTitle}</DialogTitle>
          </DialogHeader>
          {createOpen && (
            <SchemaForm
              schema={schema}
              fields={fieldOverrides}
              onCancel={() => onCreateOpenChange(false)}
              onSubmit={async (values) => {
                await onCreate?.(values)
                toast.success(content.createdToast.value)
                onCreateOpenChange(false)
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editingRow)}
        onOpenChange={(open) => {
          if (!open) {
            onCloseEdit()
          }
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{content.editTitle}</DialogTitle>
          </DialogHeader>
          {editingRow && (
            <div className="flex flex-col gap-4">
              {isEditLockedByOther && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300"
                >
                  <LockIcon className="mt-0.5 size-4 shrink-0" />
                  <div className="space-y-0.5">
                    <div className="font-semibold">
                      {content.lockedBannerTitle}
                      {editLockHolderName ? `: ${editLockHolderName}` : ''}
                    </div>
                    <p className="opacity-90">{content.lockedBannerHint}</p>
                  </div>
                </div>
              )}
              <SchemaForm
                key={editingRow.id}
                schema={schema}
                fields={fieldOverrides}
                initialValues={editingRow}
                readOnly={isEditReadOnly}
                onCancel={onCloseEdit}
                onSubmit={async (values) => {
                  await onUpdate?.(editingRow.id, values)
                  toast.success(content.updatedToast.value)
                  onCloseEdit()
                }}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingRow)}
        onOpenChange={(open) => {
          if (!open) {
            onCloseDelete()
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{content.deleteTitle}</AlertDialogTitle>
            <AlertDialogDescription>{content.deleteDescription}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{content.cancel}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (!deletingRow) {
                  return
                }
                const target = deletingRow
                void Promise.resolve(onDelete?.(target))
                  .then(() => {
                    toast.success(content.deletedToast.value)
                    onCloseDelete()
                  })
                  .catch(() => undefined)
              }}
            >
              {content.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
