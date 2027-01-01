import { PencilIcon, Trash2Icon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import type { AppLocale } from '@/shared/lib/i18n'
import { AuditLog, type AuditLogEntry } from '@/shared/ui/audit-log'
import { Button } from '@/shared/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/shared/ui/sheet'
import { CrudFieldValue } from './CrudFieldValue'
import type { ResolvedCrudField } from './schema-introspect'

export interface CrudDetailsSheetProps<TRow extends { id: string }> {
  viewingRow: TRow | null
  resolvedFields: readonly ResolvedCrudField[]
  locale: AppLocale
  auditLogTitle?: string
  getAuditLog?: (row: TRow) => readonly AuditLogEntry[]
  canEdit: boolean
  canDelete: boolean
  onClose: () => void
  onEdit: (row: TRow) => void
  onDelete: (row: TRow) => void
}

export function CrudDetailsSheet<TRow extends { id: string }>({
  viewingRow,
  resolvedFields,
  locale,
  auditLogTitle,
  getAuditLog,
  canEdit,
  canDelete,
  onClose,
  onEdit,
  onDelete,
}: CrudDetailsSheetProps<TRow>) {
  const content = useIntlayer('shared-ui-crud')

  return (
    <Sheet
      open={Boolean(viewingRow)}
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
    >
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{content.detailsTitle}</SheetTitle>
          {viewingRow && (
            <SheetDescription className="font-mono text-xs">{viewingRow.id}</SheetDescription>
          )}
        </SheetHeader>

        {viewingRow && (
          <div className="mt-4 flex flex-col gap-4 px-4 pb-6">
            {resolvedFields
              .filter((field) => !field.hidden)
              .map((field) => (
                <div
                  key={field.name}
                  className="flex flex-col gap-1 border-b border-border/60 pb-3 last:border-b-0"
                >
                  <span className="text-xs font-medium text-muted-foreground">{field.label}</span>
                  <div className="text-sm">
                    <CrudFieldValue
                      field={field}
                      value={(viewingRow as Record<string, unknown>)[field.name]}
                      locale={locale}
                      yesLabel={content.yes}
                      noLabel={content.no}
                      compact={false}
                    />
                  </div>
                </div>
              ))}

            {getAuditLog && (
              <div className="border-t border-border/70 pt-4">
                <AuditLog
                  title={auditLogTitle}
                  entries={getAuditLog(viewingRow)}
                  maxVisible={4}
                />
              </div>
            )}

            {(canEdit || canDelete) && (
              <div className="flex items-center gap-2 pt-2">
                {canEdit && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const row = viewingRow
                      onClose()
                      onEdit(row)
                    }}
                  >
                    <PencilIcon className="size-3.5" />
                    <span>{content.edit}</span>
                  </Button>
                )}
                {canDelete && (
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      const row = viewingRow
                      onClose()
                      onDelete(row)
                    }}
                  >
                    <Trash2Icon className="size-3.5" />
                    <span>{content.delete}</span>
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
