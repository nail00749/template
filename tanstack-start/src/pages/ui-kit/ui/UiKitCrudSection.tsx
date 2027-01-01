import { useEffect, useRef, useState } from 'react'
import { useIntlayer } from 'react-intlayer'
import { env } from '@/shared/config/env'
import {
  createBroadcastLockTransport,
  createRecordLockStore,
  createWebSocketLockTransport,
  type RecordLockStore,
} from '@/shared/lib/record-lock'
import { getTemporal } from '@/shared/lib/temporal'
import type { AuditLogEntry, AuditLogLoader } from '@/shared/ui/audit-log'
import { Button } from '@/shared/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { CrudResource } from '@/shared/ui/crud'
import { MorphWidth } from '@/shared/ui/morph-size'
import { toast } from '@/shared/ui/toast'
import {
  createInitialAuditEntries,
  DEMO_AUTHORS,
  DEMO_CRUD_SCHEMA,
  INITIAL_CRUD_ROWS,
  type DemoCrudRecord,
} from '../model/ui-kit-crud-data'

export function UiKitCrudSection() {
  const content = useIntlayer('ui-kit-page')
  const [crudRows, setCrudRows] = useState<DemoCrudRecord[]>(INITIAL_CRUD_ROWS)
  const [auditEntriesById, setAuditEntriesById] =
    useState<Record<string, AuditLogEntry[]>>(createInitialAuditEntries)
  const [simulatedLock, setSimulatedLock] = useState(false)
  const remoteDemoStoreRef = useRef<RecordLockStore | null>(null)

  useEffect(() => {
    return () => {
      remoteDemoStoreRef.current?.destroy()
      remoteDemoStoreRef.current = null
    }
  }, [])

  const getRemoteDemoStore = () => {
    if (!remoteDemoStoreRef.current) {
      const wsUrl = env.VITE_RECORD_LOCK_WS_URL
      remoteDemoStoreRef.current = createRecordLockStore({
        transport: wsUrl ? createWebSocketLockTransport(wsUrl) : createBroadcastLockTransport(),
        holder: { id: 'author-1', name: 'Анна Соколова', tabId: 'remote-tab-demo' },
        ttlMs: 60_000,
      })
    }
    return remoteDemoStoreRef.current
  }

  const toggleSimulatedRemoteLock = async () => {
    const remoteStore = getRemoteDemoStore()
    if (simulatedLock) {
      await remoteStore.release('ui-kit-doc', 'res-1')
      setSimulatedLock(false)
      toast.info('Блокировка снята — запись res-1 снова доступна')
    } else {
      await remoteStore.acquire('ui-kit-doc', 'res-1')
      setSimulatedLock(true)
      toast.warning('Анна Соколова начала редактировать NDA Standard Kit')
    }
  }

  const loadDemoAuditLog: AuditLogLoader = async ({ cursor, action }) => {
    await new Promise((resolve) => window.setTimeout(resolve, 300))
    const all = Object.values(auditEntriesById)
      .flat()
      .sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)))
    const filtered = !action || action === 'all' ? all : all.filter((e) => e.action === action)
    const offset = cursor ? Number(cursor) : 0
    const pageSize = 3
    const items = filtered.slice(offset, offset + pageSize)
    const nextOffset = offset + pageSize
    return {
      items,
      nextCursor: nextOffset < filtered.length ? String(nextOffset) : null,
      total: filtered.length,
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle className="text-base">{content.sectionCrud}</CardTitle>
          <CardDescription>{content.crudSubtitle}</CardDescription>
        </div>
        <Button
          type="button"
          size="sm"
          variant={simulatedLock ? 'destructive' : 'outline'}
          onClick={() => void toggleSimulatedRemoteLock()}
        >
          <MorphWidth contentKey={simulatedLock}>
            {simulatedLock ? 'Снять lock с res-1' : 'Симулировать lock (Анна)'}
          </MorphWidth>
        </Button>
      </CardHeader>
      <CardContent>
        <CrudResource
          schema={DEMO_CRUD_SCHEMA}
          rows={crudRows}
          storageKey="ui-kit-schema-crud"
          lockResource="ui-kit-doc"
          fields={{
            title: { label: 'Название', placeholder: 'Например, Договор поставки' },
            authorId: {
              label: 'Автор (join)',
              relation: {
                options: DEMO_AUTHORS,
                searchPlaceholder: 'Найти автора…',
              },
            },
            reviewerIds: {
              label: 'Ревьюеры (M:N join)',
              relation: {
                options: DEMO_AUTHORS,
                searchPlaceholder: 'Добавить ревьюера…',
              },
            },
            department: { label: 'Отдел' },
            accessMode: { label: 'Доступ (radio)', widget: 'radio', hideInTable: true },
            slidesLimit: { label: 'Слайдов (int)' },
            rating: {
              label: 'Рейтинг (float)',
              numberFormat: { minimumFractionDigits: 1, maximumFractionDigits: 1 },
            },
            coverage: { label: 'Покрытие % (slider)', widget: 'slider', hideInTable: true },
            activePeriod: { label: 'Период (date-range)' },
            active: { label: 'Активен' },
            scores: { label: 'Оценки (int[])', hideInTable: true },
            tags: {
              label: 'Теги',
              suggestions: ['NDA', 'Board', 'KPI', '2026', 'Compliance'],
            },
            headers: { label: 'Заголовки (record)' },
            notification: {
              label: 'Уведомления (discriminatedUnion)',
              branchLabels: { email: 'Email', webhook: 'Webhook' },
            },
            metadata: {
              label: 'Метаданные (nested object)',
              fields: {
                code: { label: 'Код документа' },
                budgetWeight: { label: 'Вес бюджета (float)' },
              },
            },
            milestones: {
              label: 'Этапы (object[])',
              fields: {
                stage: { label: 'Этап' },
                hours: { label: 'Часов (int)' },
              },
            },
          }}
          getAuditLog={(row) => auditEntriesById[row.id] ?? []}
          loadAuditLog={loadDemoAuditLog}
          auditLogTitle="История изменений"
          onCreate={(values) => {
            const newId = `res-${Date.now()}`
            setCrudRows((prev) => [{ ...values, id: newId }, ...prev])
            setAuditEntriesById((prev) => ({
              ...prev,
              [newId]: [
                {
                  id: `audit-${Date.now()}`,
                  action: 'created',
                  actor: { name: 'Current user', role: 'Editor' },
                  timestamp: getTemporal().Now.instant(),
                },
              ],
            }))
          }}
          onUpdate={(id, values) => {
            const existing = crudRows.find((row) => row.id === id)
            const changes = existing
              ? (['title', 'department', 'slidesLimit', 'rating', 'active'] as const)
                  .filter((key) => existing[key] !== values[key])
                  .map((key) => ({
                    field: key,
                    before: existing[key],
                    after: values[key],
                  }))
              : []
            setCrudRows((prev) => prev.map((row) => (row.id === id ? { ...values, id } : row)))
            setAuditEntriesById((prev) => ({
              ...prev,
              [id]: [
                {
                  id: `audit-${Date.now()}`,
                  action: 'updated',
                  actor: { name: 'Current user', role: 'Editor' },
                  timestamp: getTemporal().Now.instant(),
                  changes: changes.length > 0 ? changes : undefined,
                },
                ...(prev[id] ?? []),
              ],
            }))
          }}
          onDelete={(target) => {
            setCrudRows((prev) => prev.filter((row) => row.id !== target.id))
          }}
          onBulkDelete={(selected) => {
            const ids = new Set(selected.map((item) => item.id))
            setCrudRows((prev) => prev.filter((row) => !ids.has(row.id)))
          }}
        />
      </CardContent>
    </Card>
  )
}
