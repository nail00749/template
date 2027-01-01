import { useMemo } from 'react'
import { EyeIcon, PencilIcon, Trash2Icon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import type { AppLocale } from '@/shared/lib/i18n'
import type { RecordLockInfo } from '@/shared/lib/record-lock'
import { Button } from '@/shared/ui/button'
import { TruncatedCell } from '@/shared/ui/cells/TruncatedCell'
import type { DataGridColumnDef } from '@/shared/ui/DataGrid'
import { StatusBadge } from '@/shared/ui/status-badge'
import { CrudFieldValue } from './CrudFieldValue'
import type { ResolvedCrudField } from './schema-introspect'

export interface UseCrudColumnsOptions<TRow extends { id: string }> {
  resolvedFields: readonly ResolvedCrudField[]
  locale: AppLocale
  enableDetails: boolean
  hasUpdate: boolean
  hasDelete: boolean
  lockResource?: string
  activeLocks: ReadonlyMap<string, RecordLockInfo>
  isRowLockedByOther: (row: TRow) => boolean
  canEditRow: (row: TRow) => boolean
  canDeleteRow: (row: TRow) => boolean
  onView: (row: TRow) => void
  onEdit: (row: TRow) => void
  onDelete: (row: TRow) => void
}

export function useCrudColumns<TRow extends { id: string }>({
  resolvedFields,
  locale,
  enableDetails,
  hasUpdate,
  hasDelete,
  lockResource,
  activeLocks,
  isRowLockedByOther,
  canEditRow,
  canDeleteRow,
  onView,
  onEdit,
  onDelete,
}: UseCrudColumnsOptions<TRow>): Array<DataGridColumnDef<TRow>> {
  const content = useIntlayer('shared-ui-crud')

  return useMemo<Array<DataGridColumnDef<TRow>>>(() => {
    const dataCols: Array<DataGridColumnDef<TRow>> = resolvedFields
      .filter((field) => !field.hidden && !field.hideInTable)
      .map((field) => ({
        id: field.name,
        accessorFn: (row) => (row as Record<string, unknown>)[field.name],
        header: field.label,
        meta: field.widget === 'number' ? { align: 'right' as const } : undefined,
        cell: ({ getValue }) => (
          <CrudFieldValue
            field={field}
            value={getValue()}
            locale={locale}
            yesLabel={content.yes}
            noLabel={content.no}
            compact
          />
        ),
      }))

    if (enableDetails || hasUpdate || hasDelete) {
      dataCols.push({
        id: '__crud_actions__',
        header: content.actions.value,
        size: lockResource ? 280 : 124,
        enableSorting: false,
        enableHiding: false,
        meta: { align: 'right', noTruncate: true },
        cell: ({ row }) => {
          const item = row.original
          const allowEdit = canEditRow(item)
          const allowDelete = canDeleteRow(item)
          const rowLock = activeLocks.get(item.id)
          const lockedByOther = isRowLockedByOther(item)
          const lockLabel = rowLock
            ? `${content.lockedRowPrefix.value}: ${rowLock.holder.name}`
            : ''

          return (
            <div className="flex min-w-0 items-center justify-end gap-1.5">
              {lockedByOther && rowLock && (
                <StatusBadge
                  tone="warning"
                  pulse
                  className="min-w-0 shrink"
                >
                  <TruncatedCell
                    value={lockLabel}
                    className="max-w-40"
                  />
                </StatusBadge>
              )}
              {enableDetails && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={content.details.value}
                  onClick={() => onView(item)}
                >
                  <EyeIcon className="size-3.5" />
                </Button>
              )}
              {allowEdit && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={content.edit.value}
                  onClick={() => onEdit(item)}
                >
                  <PencilIcon className="size-3.5" />
                </Button>
              )}
              {allowDelete && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={content.delete.value}
                  onClick={() => onDelete(item)}
                >
                  <Trash2Icon className="size-3.5 text-destructive" />
                </Button>
              )}
            </div>
          )
        },
      })
    }

    return dataCols
  }, [
    activeLocks,
    canDeleteRow,
    canEditRow,
    content,
    enableDetails,
    hasDelete,
    hasUpdate,
    isRowLockedByOther,
    locale,
    lockResource,
    onDelete,
    onEdit,
    onView,
    resolvedFields,
  ])
}
