import { useEffect, useMemo, useRef, useState } from 'react'
import { EyeIcon, HistoryIcon, LockIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useIntlayer, useLocale } from 'react-intlayer'
import type { z } from 'zod'
import { useAbac } from '@/shared/lib/abac'
import { DATE_FORMATS, formatDate } from '@/shared/lib/formatDate'
import { isAppLocale, type AppLocale } from '@/shared/lib/i18n'
import { useRecordLockState, useRecordLockStore, useResourceLocks } from '@/shared/lib/record-lock'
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
import {
  AuditLog,
  AuditLogSheet,
  type AuditLogEntry,
  type AuditLogLoader,
} from '@/shared/ui/audit-log'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { TruncatedCell } from '@/shared/ui/cells/TruncatedCell'
import { DataGrid, type DataGridColumnDef } from '@/shared/ui/DataGrid'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { PreviewCard, PreviewCardContent, PreviewCardTrigger } from '@/shared/ui/preview-card'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/shared/ui/sheet'
import { StatusBadge } from '@/shared/ui/status-badge'
import { toast } from '@/shared/ui/toast'
import { ZodForm } from './ZodForm'
import {
  introspectZodObject,
  parseSafeDate,
  resolveRelationOption,
  type CrudFieldOverride,
  type ResolvedCrudField,
} from './zod-introspect'

export interface CrudResourceProps<
  TSchema extends z.ZodObject<z.ZodRawShape>,
  TRow extends z.infer<TSchema> & { id: string },
> {
  schema: TSchema
  rows: TRow[]
  fields?: Partial<Record<keyof z.infer<TSchema>, CrudFieldOverride>>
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
  onCreate?: (values: z.infer<TSchema>) => void | Promise<void>
  onUpdate?: (id: string, values: z.infer<TSchema>) => void | Promise<void>
  onDelete?: (row: TRow) => void | Promise<void>
  onBulkDelete?: (rows: TRow[]) => void | Promise<void>
}

function formatNumber(val: number, locale: AppLocale, format?: Intl.NumberFormatOptions): string {
  if (!format) {
    return String(val)
  }
  try {
    return new Intl.NumberFormat(locale, format).format(val)
  } catch {
    return String(val)
  }
}

function formatSafeDate(value: unknown, locale: AppLocale): string | null {
  const parsed = parseSafeDate(value)
  if (!parsed) {
    return null
  }
  return formatDate(parsed, DATE_FORMATS.SHORT_DATE, undefined, locale)
}

export function CrudResource<
  TSchema extends z.ZodObject<z.ZodRawShape>,
  TRow extends z.infer<TSchema> & { id: string },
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
    () => introspectZodObject(schema, fieldOverrides),
    [fieldOverrides, schema],
  )

  const canCreate = Boolean(onCreate) && (!abacResource || abac.can('create', abacResource))

  const renderFieldValue = (field: ResolvedCrudField, val: unknown, compact = true) => {
    if (field.widget === 'switch') {
      return (
        <StatusBadge tone={val ? 'success' : 'neutral'}>
          {val ? content.yes : content.no}
        </StatusBadge>
      )
    }

    if (field.widget === 'relation') {
      const resolved = resolveRelationOption(field.relation, val)
      if (!resolved) {
        return (
          <span className="text-muted-foreground">
            {typeof val === 'string' && val ? val : '—'}
          </span>
        )
      }
      if (compact && resolved.description) {
        return (
          <PreviewCard>
            <PreviewCardTrigger
              render={
                <span className="cursor-default underline decoration-muted-foreground/40 decoration-dotted underline-offset-4">
                  {resolved.label}
                </span>
              }
            />
            <PreviewCardContent className="w-64 space-y-1.5 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">{resolved.label}</span>
                {resolved.badge && <Badge variant="secondary">{resolved.badge}</Badge>}
              </div>
              <p className="text-xs text-muted-foreground">{resolved.description}</p>
            </PreviewCardContent>
          </PreviewCard>
        )
      }
      return (
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex min-w-0 items-center gap-1.5">
            {compact ? (
              <TruncatedCell
                value={resolved.label}
                className="font-medium"
              />
            ) : (
              <span className="font-medium">{resolved.label}</span>
            )}
            {resolved.badge && (
              <Badge
                variant="secondary"
                className="text-[10px]"
              >
                {resolved.badge}
              </Badge>
            )}
          </div>
          {!compact && resolved.description && (
            <span className="text-xs text-muted-foreground">{resolved.description}</span>
          )}
        </div>
      )
    }

    if (field.widget === 'relation-multi' && Array.isArray(val)) {
      if (val.length === 0) {
        return <span className="text-muted-foreground">—</span>
      }
      return (
        <div className="flex flex-wrap gap-1">
          {val.map((itemId) => {
            const resolved = resolveRelationOption(field.relation, itemId)
            return (
              <Badge
                key={String(itemId)}
                variant="secondary"
                className="text-[11px] font-normal"
              >
                {resolved?.label ?? String(itemId)}
              </Badge>
            )
          })}
        </div>
      )
    }

    if ((field.widget === 'number' || field.widget === 'slider') && typeof val === 'number') {
      return <span className="tabular-nums">{formatNumber(val, locale, field.numberFormat)}</span>
    }

    if (field.widget === 'date-range' && val && typeof val === 'object') {
      const range = val as { from?: unknown; to?: unknown }
      const fromText = formatSafeDate(range.from, locale)
      const toText = formatSafeDate(range.to, locale)
      if (!fromText && !toText) {
        return <span className="text-muted-foreground">—</span>
      }
      const rangeText = `${fromText ?? '…'} — ${toText ?? '…'}`
      return compact ? (
        <TruncatedCell
          value={rangeText}
          className="tabular-nums"
        />
      ) : (
        <span className="tabular-nums">{rangeText}</span>
      )
    }

    if (field.widget === 'record' && val && typeof val === 'object' && !Array.isArray(val)) {
      const entries = Object.entries(val as Record<string, unknown>)
      if (entries.length === 0) {
        return <span className="text-muted-foreground">—</span>
      }
      return (
        <div className="flex flex-wrap gap-1.5">
          {entries.map(([k, v]) => (
            <Badge
              key={k}
              variant="outline"
              className="font-mono text-[11px]"
            >
              {`${k}: ${typeof v === 'string' || typeof v === 'number' ? String(v) : JSON.stringify(v)}`}
            </Badge>
          ))}
        </div>
      )
    }

    if (
      field.widget === 'discriminated-union' &&
      val &&
      typeof val === 'object' &&
      field.discriminator &&
      field.unionBranches
    ) {
      const record = val as Record<string, unknown>
      const rawDisc = record[field.discriminator]
      const discVal = typeof rawDisc === 'string' ? rawDisc : ''
      const branch = field.unionBranches.find((b) => b.value === discVal)
      return (
        <div className="flex flex-col gap-2 rounded-lg border bg-muted/25 p-2.5 text-xs">
          <Badge
            variant="secondary"
            className="w-fit"
          >
            {branch?.label ?? discVal}
          </Badge>
          {branch && (
            <div className="grid grid-cols-2 gap-2">
              {branch.fields.map((child) => (
                <div
                  key={child.name}
                  className="space-y-0.5"
                >
                  <div className="text-[11px] text-muted-foreground">{child.label}</div>
                  <div>{renderFieldValue(child, record[child.name], false)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )
    }

    if (field.widget === 'file' && val instanceof File) {
      return (
        <Badge
          variant="outline"
          className="max-w-full"
        >
          {compact ? (
            <TruncatedCell
              value={val.name}
              className="max-w-36"
            />
          ) : (
            val.name
          )}
        </Badge>
      )
    }

    if (field.widget === 'files' && Array.isArray(val)) {
      if (val.length === 0) {
        return <span className="text-muted-foreground">—</span>
      }
      return (
        <div className="flex flex-wrap gap-1">
          {val.map((file, idx) => (
            <Badge
              key={idx}
              variant="outline"
            >
              {file instanceof File ? file.name : String(file)}
            </Badge>
          ))}
        </div>
      )
    }

    if (field.widget === 'number-list' && Array.isArray(val)) {
      if (val.length === 0) {
        return <span className="text-muted-foreground">—</span>
      }
      return (
        <div className="flex flex-wrap gap-1">
          {val.map((num, idx) => (
            <Badge
              key={idx}
              variant="outline"
              className="font-mono text-[11px] tabular-nums"
            >
              {typeof num === 'number' ? String(num) : JSON.stringify(num)}
            </Badge>
          ))}
        </div>
      )
    }

    if (field.widget === 'tags' && Array.isArray(val)) {
      if (val.length === 0) {
        return <span className="text-muted-foreground">—</span>
      }
      return (
        <div className="flex flex-wrap gap-1">
          {val.map((tag) => (
            <Badge
              key={String(tag)}
              variant="secondary"
              className="text-[11px] font-normal"
            >
              {String(tag)}
            </Badge>
          ))}
        </div>
      )
    }

    if (field.widget === 'select' && typeof val === 'string') {
      const label = field.options?.find((opt) => opt.value === val)?.label ?? val
      return <Badge variant="outline">{label}</Badge>
    }

    if (field.widget === 'object' && val && typeof val === 'object' && field.nestedFields) {
      const record = val as Record<string, unknown>
      return (
        <div className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/25 p-2.5 text-xs">
          {field.nestedFields.map((child) => (
            <div
              key={child.name}
              className="space-y-0.5"
            >
              <div className="text-[11px] text-muted-foreground">{child.label}</div>
              <div>{renderFieldValue(child, record[child.name], false)}</div>
            </div>
          ))}
        </div>
      )
    }

    if (field.widget === 'object-list' && Array.isArray(val) && field.nestedFields) {
      if (val.length === 0) {
        return <span className="text-muted-foreground">—</span>
      }
      return (
        <div className="flex flex-col gap-2">
          {val.map((item, idx) => {
            const record = item && typeof item === 'object' ? (item as Record<string, unknown>) : {}
            return (
              <div
                key={idx}
                className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/25 p-2.5 text-xs"
              >
                {field.nestedFields!.map((child) => (
                  <div
                    key={child.name}
                    className="space-y-0.5"
                  >
                    <div className="text-[11px] text-muted-foreground">{child.label}</div>
                    <div>{renderFieldValue(child, record[child.name], false)}</div>
                  </div>
                ))}
              </div>
            )
          })}
        </div>
      )
    }

    if (val instanceof Date || field.widget === 'date') {
      const formatted = formatSafeDate(val, locale)
      if (formatted) {
        return compact ? (
          <TruncatedCell
            value={formatted}
            className="tabular-nums"
          />
        ) : (
          <span className="tabular-nums">{formatted}</span>
        )
      }
    }

    if (val === undefined || val === null || val === '') {
      return <span className="text-muted-foreground">—</span>
    }

    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
      const text = String(val)
      return compact ? (
        <TruncatedCell
          value={text}
          className={typeof val === 'number' ? 'tabular-nums' : undefined}
        />
      ) : (
        <span>{text}</span>
      )
    }

    const serialized = JSON.stringify(val)
    return compact ? <TruncatedCell value={serialized} /> : <span>{serialized}</span>
  }

  const columns = useMemo<Array<DataGridColumnDef<TRow>>>(() => {
    const dataCols: Array<DataGridColumnDef<TRow>> = resolvedFields
      .filter((field) => !field.hidden && !field.hideInTable)
      .map((field) => ({
        id: field.name,
        accessorFn: (row) => (row as Record<string, unknown>)[field.name],
        header: field.label,
        meta: field.widget === 'number' ? { align: 'right' as const } : undefined,
        cell: ({ getValue }) => renderFieldValue(field, getValue(), true),
      }))

    if (enableDetails || onUpdate || onDelete) {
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
                  onClick={() => setViewingRow(item)}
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
                  onClick={() => openEdit(item)}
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
                  onClick={() => setDeletingRow(item)}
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    abac,
    abacResource,
    activeLocks,
    content,
    enableDetails,
    lockStore,
    lockResource,
    onDelete,
    onUpdate,
    resolvedFields,
  ])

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

      {/* Details Sheet (Show view) */}
      <Sheet
        open={Boolean(viewingRow)}
        onOpenChange={(open) => {
          if (!open) {
            setViewingRow(null)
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
                      {renderFieldValue(
                        field,
                        (viewingRow as Record<string, unknown>)[field.name],
                        false,
                      )}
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

              {(canEditRow(viewingRow) || canDeleteRow(viewingRow)) && (
                <div className="flex items-center gap-2 pt-2">
                  {canEditRow(viewingRow) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const row = viewingRow
                        setViewingRow(null)
                        openEdit(row)
                      }}
                    >
                      <PencilIcon className="size-3.5" />
                      <span>{content.edit}</span>
                    </Button>
                  )}
                  {canDeleteRow(viewingRow) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        const row = viewingRow
                        setViewingRow(null)
                        setDeletingRow(row)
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

      {/* Create Dialog */}
      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{content.createTitle}</DialogTitle>
          </DialogHeader>
          {createOpen && (
            <ZodForm
              schema={schema}
              fields={fieldOverrides}
              onCancel={() => setCreateOpen(false)}
              onSubmit={async (values) => {
                await onCreate?.(values)
                toast.success(content.createdToast.value)
                setCreateOpen(false)
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog
        open={Boolean(editingRow)}
        onOpenChange={(open) => {
          if (!open) {
            closeEdit()
          }
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{content.editTitle}</DialogTitle>
          </DialogHeader>
          {editingRow && (
            <div className="flex flex-col gap-4">
              {editLock.isLockedByOther && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300"
                >
                  <LockIcon className="mt-0.5 size-4 shrink-0" />
                  <div className="space-y-0.5">
                    <div className="font-semibold">
                      {content.lockedBannerTitle}
                      {editLock.holder?.name ? `: ${editLock.holder.name}` : ''}
                    </div>
                    <p className="opacity-90">{content.lockedBannerHint}</p>
                  </div>
                </div>
              )}
              <ZodForm
                key={editingRow.id}
                schema={schema}
                fields={fieldOverrides}
                initialValues={editingRow}
                readOnly={isEditReadOnly}
                onCancel={closeEdit}
                onSubmit={async (values) => {
                  await onUpdate?.(editingRow.id, values)
                  toast.success(content.updatedToast.value)
                  closeEdit()
                }}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog
        open={Boolean(deletingRow)}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingRow(null)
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
                    setDeletingRow(null)
                  })
                  .catch(() => undefined)
              }}
            >
              {content.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
