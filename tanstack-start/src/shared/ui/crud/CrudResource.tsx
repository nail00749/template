import { useEffect, useMemo, useRef, useState } from 'react'
import { HistoryIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useIntlayer, useLocale } from 'react-intlayer'
import { useAbac } from '@/shared/lib/abac'
import { isAppLocale, type AppLocale } from '@/shared/lib/i18n'
import { useRecordLockState, useRecordLockStore, useResourceLocks } from '@/shared/lib/record-lock'
import { AuditLogSheet, type AuditLogEntry, type AuditLogLoader } from '@/shared/ui/audit-log'
import { Button } from '@/shared/ui/button'
import { DataGrid } from '@/shared/ui/DataGrid'
import { toast } from '@/shared/ui/toast'
import { CrudDetailsSheet } from './CrudDetailsSheet'
import { CrudFormDialogs } from './CrudFormDialogs'
import {
  introspectSchema,
  type CrudFieldOverride,
  type CrudObjectSchema,
} from './schema-introspect'
import { useCrudColumns } from './useCrudColumns'

export interface CrudResourceProps<
  TSchema extends CrudObjectSchema,
  TRow extends TSchema['Type'] & { id: string },
> {
  schema: TSchema
  rows: TRow[]
  fields?: Partial<Record<keyof TSchema['Type'], CrudFieldOverride>>
  title?: string
  description?: string
  storageKey?: string
  abacResource?: string
  lockResource?: string
  enableDetails?: boolean
  getAuditLog?: (row: TRow) => readonly AuditLogEntry[]
  loadAuditLog?: AuditLogLoader
  auditLogTitle?: string
  isLoading?: boolean
  onCreate?: (values: TSchema['Type']) => void | Promise<void>
  onUpdate?: (id: string, values: TSchema['Type']) => void | Promise<void>
  onDelete?: (row: TRow) => void | Promise<void>
  onBulkDelete?: (rows: TRow[]) => void | Promise<void>
}

export function CrudResource<
  TSchema extends CrudObjectSchema,
  TRow extends TSchema['Type'] & { id: string },
>({
  schema,
  rows,
  fields: fieldOverrides,
  title,
  description,
  storageKey,
  abacResource,
  lockResource,
  enableDetails = true,
  getAuditLog,
  loadAuditLog,
  auditLogTitle,
  isLoading,
  onCreate,
  onUpdate,
  onDelete,
  onBulkDelete,
}: CrudResourceProps<TSchema, TRow>) {
  const content = useIntlayer('shared-ui-crud')
  const { locale: rawLocale } = useLocale()
  const locale: AppLocale = isAppLocale(rawLocale) ? rawLocale : 'ru'
  const abac = useAbac()
  const lockStore = useRecordLockStore()
  const activeLocks = useResourceLocks(lockResource)

  const [createOpen, setCreateOpen] = useState(false)
  const [auditOpen, setAuditOpen] = useState(false)
  const [viewingRow, setViewingRow] = useState<TRow | null>(null)
  const [editingRow, setEditingRow] = useState<TRow | null>(null)
  const [deletingRow, setDeletingRow] = useState<TRow | null>(null)
  const editingRowRef = useRef<TRow | null>(null)

  const editLock = useRecordLockState(lockResource, editingRow?.id)
  const isEditReadOnly = Boolean(lockResource) && (!lockStore || !editLock.isAcquired)

  useEffect(() => {
    editingRowRef.current = editingRow
  }, [editingRow])

  useEffect(() => {
    return () => {
      if (editingRowRef.current && lockResource && lockStore) {
        void lockStore.release(lockResource, editingRowRef.current.id)
      }
    }
  }, [lockResource, lockStore])

  const isRowLockedByOther = (row: TRow): boolean => {
    const rowLock = activeLocks.get(row.id)
    return Boolean(rowLock && (!lockStore || rowLock.holder.tabId !== lockStore.holder.tabId))
  }

  const canEditRow = (row: TRow): boolean => {
    const rowAttrs = row as unknown as Record<string, unknown>
    return Boolean(onUpdate) && (!abacResource || abac.can('update', abacResource, rowAttrs))
  }

  const canDeleteRow = (row: TRow): boolean => {
    const rowAttrs = row as unknown as Record<string, unknown>
    return (
      Boolean(onDelete) &&
      (!abacResource || abac.can('delete', abacResource, rowAttrs)) &&
      !isRowLockedByOther(row)
    )
  }

  const openEdit = (row: TRow) => {
    setEditingRow(row)
    if (lockResource && lockStore) {
      void lockStore.acquire(lockResource, row.id)
    }
  }

  const closeEdit = () => {
    if (editingRow && lockResource && lockStore) {
      void lockStore.release(lockResource, editingRow.id)
    }
    setEditingRow(null)
  }

  const resolvedFields = useMemo(
    () => introspectSchema(schema, fieldOverrides),
    [fieldOverrides, schema],
  )

  const canCreate = Boolean(onCreate) && (!abacResource || abac.can('create', abacResource))

  const columns = useCrudColumns({
    resolvedFields,
    locale,
    enableDetails,
    hasUpdate: Boolean(onUpdate),
    hasDelete: Boolean(onDelete),
    lockResource,
    activeLocks,
    isRowLockedByOther,
    canEditRow,
    canDeleteRow,
    onView: setViewingRow,
    onEdit: openEdit,
    onDelete: setDeletingRow,
  })

  return (
    <div
      data-slot="crud-resource"
      className="flex flex-col gap-4"
    >
      {(title || description || canCreate || loadAuditLog) && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            {title && <h2 className="text-lg font-semibold tracking-tight">{title}</h2>}
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
          </div>

          <div className="flex items-center gap-2">
            {loadAuditLog && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setAuditOpen(true)}
              >
                <HistoryIcon className="size-4" />
                <span>{auditLogTitle ?? 'История'}</span>
              </Button>
            )}
            {canCreate && (
              <Button
                type="button"
                size="sm"
                onClick={() => setCreateOpen(true)}
              >
                <PlusIcon className="size-4" />
                <span>{content.create}</span>
              </Button>
            )}
          </div>
        </div>
      )}

      <DataGrid
        columns={columns}
        rows={rows}
        getRowId={(row) => row.id}
        clientSide
        isLoading={isLoading}
        enableGlobalFilter
        enableColumnVisibility
        enableDensityToggle
        enableRowSelection={Boolean(onBulkDelete)}
        bulkActionsPosition="floating"
        storageKey={storageKey}
        bulkActions={
          onBulkDelete
            ? (selected, clearSelection) => {
                const deletable = selected.filter((row) => canDeleteRow(row))
                return (
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={deletable.length === 0}
                    onClick={() => {
                      void Promise.resolve(onBulkDelete(deletable))
                        .then(() => {
                          toast.success(content.deletedToast.value)
                          clearSelection()
                        })
                        .catch(() => undefined)
                    }}
                  >
                    <Trash2Icon className="size-3.5" />
                    <span>{content.deleteSelected}</span>
                  </Button>
                )
              }
            : undefined
        }
      />

      {loadAuditLog && (
        <AuditLogSheet
          open={auditOpen}
          onOpenChange={setAuditOpen}
          loadPage={loadAuditLog}
          title={auditLogTitle}
        />
      )}

      <CrudDetailsSheet
        viewingRow={viewingRow}
        resolvedFields={resolvedFields}
        locale={locale}
        auditLogTitle={auditLogTitle}
        getAuditLog={getAuditLog}
        canEdit={viewingRow ? canEditRow(viewingRow) : false}
        canDelete={viewingRow ? canDeleteRow(viewingRow) : false}
        onClose={() => setViewingRow(null)}
        onEdit={openEdit}
        onDelete={setDeletingRow}
      />

      <CrudFormDialogs
        schema={schema}
        fieldOverrides={fieldOverrides}
        createOpen={createOpen}
        editingRow={editingRow}
        deletingRow={deletingRow}
        isEditReadOnly={isEditReadOnly}
        isEditLockedByOther={editLock.isLockedByOther}
        editLockHolderName={editLock.holder?.name}
        onCreateOpenChange={setCreateOpen}
        onCloseEdit={closeEdit}
        onCloseDelete={() => setDeletingRow(null)}
        onCreate={onCreate}
        onUpdate={onUpdate}
        onDelete={onDelete}
      />
    </div>
  )
}
