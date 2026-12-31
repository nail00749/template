import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, linkOptions } from '@tanstack/react-router'
import {
  ArchiveIcon,
  ArrowLeftIcon,
  ComponentIcon,
  CopyIcon,
  DownloadIcon,
  Trash2Icon,
} from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { z } from 'zod'
import { LocaleSwitcher } from '@/features/change-locale'
import { ThemeSwitcher } from '@/features/change-theme'
import { env } from '@/shared/config/env'
import { AbacGuard, AbacProvider, type AbacSnapshot } from '@/shared/lib/abac'
import {
  createBroadcastLockTransport,
  createRecordLockStore,
  createWebSocketLockTransport,
  type RecordLockStore,
} from '@/shared/lib/record-lock'
import { useUnsavedChangesGuard } from '@/shared/lib/hooks/use-unsaved-changes-guard'
import { getTemporal } from '@/shared/lib/temporal'
import type { AuditLogEntry, AuditLogLoader } from '@/shared/ui/audit-log'
import { Badge } from '@/shared/ui/badge'
import { Button, type ButtonLoadingMode } from '@/shared/ui/button'
import { TruncatedCell } from '@/shared/ui/cells/TruncatedCell'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from '@/shared/ui/context-menu'
import { CopyButton } from '@/shared/ui/copy-button'
import { CrudResource } from '@/shared/ui/crud'
import { DataGrid, type DataGridColumnDef } from '@/shared/ui/DataGrid'
import { GradientSurface } from '@/shared/ui/gradient-surface'
import { Kbd, KbdGroup } from '@/shared/ui/kbd'
import { Logo } from '@/shared/ui/Logo'
import { Meter, MeterLabel, MeterValue } from '@/shared/ui/meter'
import { MorphWidth } from '@/shared/ui/morph-size'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldScrubArea,
} from '@/shared/ui/number-field'
import { PreviewCard, PreviewCardContent, PreviewCardTrigger } from '@/shared/ui/preview-card'
import { Slider } from '@/shared/ui/slider'
import { StatusBadge } from '@/shared/ui/status-badge'
import { Switch } from '@/shared/ui/switch'
import { TagsInput } from '@/shared/ui/tags-input'
import { toast } from '@/shared/ui/toast'
import { UiKitChartsSection } from './UiKitChartsSection'

interface ShowcaseRow {
  id: string
  name: string
  category: string
  owner: string
  slides: number
  status: 'active' | 'draft'
}

const DEMO_AUTHORS = [
  {
    value: 'author-1',
    label: 'Анна Соколова',
    badge: 'Legal Lead',
    description: 'Руководитель юридического департамента · sokolova@proback.ru',
  },
  {
    value: 'author-2',
    label: 'Дмитрий Волков',
    badge: 'Finance',
    description: 'Финансовый контролёр · volkov@proback.ru',
  },
  {
    value: 'author-3',
    label: 'Елена Орлова',
    badge: 'Product',
    description: 'Продакт-менеджер шаблонов · orlova@proback.ru',
  },
] as const

const DEMO_CRUD_SCHEMA = z.object({
  title: z.string().min(2, 'Минимум 2 символа'),
  authorId: z.string().min(1, 'Выберите автора'),
  reviewerIds: z.array(z.string()).default([]),
  department: z.enum(['legal', 'finance', 'marketing']),
  accessMode: z.enum(['internal', 'public', 'restricted']).default('internal'),
  slidesLimit: z.number().int().min(1).max(100),
  rating: z.number().min(0).max(5).multipleOf(0.1),
  coverage: z.number().int().min(0).max(100).default(80),
  activePeriod: z
    .object({
      from: z.date().optional(),
      to: z.date().optional(),
    })
    .optional(),
  active: z.boolean().default(true),
  scores: z.array(z.number().int().min(1).max(10)).default([]),
  tags: z.array(z.string()).default([]),
  headers: z.record(z.string(), z.string()).default({}),
  notification: z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('email'),
      address: z.email('Некорректный email'),
    }),
    z.object({
      kind: z.literal('webhook'),
      url: z.url('Некорректный URL'),
    }),
  ]),
  metadata: z.object({
    code: z.string().min(2, 'Минимум 2 символа'),
    budgetWeight: z.number().min(0).max(1).multipleOf(0.05),
  }),
  milestones: z
    .array(
      z.object({
        stage: z.string().min(1),
        hours: z.number().int().min(1),
      }),
    )
    .default([]),
})

type DemoCrudRecord = z.infer<typeof DEMO_CRUD_SCHEMA> & { id: string }

const INITIAL_CRUD_ROWS: DemoCrudRecord[] = [
  {
    id: 'res-1',
    title: 'NDA Standard Kit',
    authorId: 'author-1',
    reviewerIds: ['author-2', 'author-3'],
    department: 'legal',
    accessMode: 'internal',
    slidesLimit: 12,
    rating: 4.8,
    coverage: 92,
    activePeriod: {
      from: new Date('2026-01-01T00:00:00.000Z'),
      to: new Date('2026-12-31T00:00:00.000Z'),
    },
    active: true,
    scores: [9, 10, 9],
    tags: ['NDA', '2026'],
    headers: { 'X-Team': 'legal', 'X-Region': 'RU' },
    notification: { kind: 'email', address: 'legal@proback.ru' },
    metadata: { code: 'LEG-01', budgetWeight: 0.35 },
    milestones: [
      { stage: 'Юридическое ревью', hours: 4 },
      { stage: 'Финальная верстка', hours: 2 },
    ],
  },
  {
    id: 'res-2',
    title: 'Quarterly Board Pack',
    authorId: 'author-2',
    reviewerIds: ['author-1'],
    department: 'finance',
    accessMode: 'restricted',
    slidesLimit: 28,
    rating: 4.5,
    coverage: 76,
    activePeriod: {
      from: new Date('2026-10-01T00:00:00.000Z'),
      to: new Date('2026-12-31T00:00:00.000Z'),
    },
    active: true,
    scores: [8, 9],
    tags: ['Board', 'KPI'],
    headers: { 'X-Team': 'finance' },
    notification: { kind: 'webhook', url: 'https://hooks.proback.ru/board' },
    metadata: { code: 'FIN-04', budgetWeight: 0.65 },
    milestones: [{ stage: 'Сбор метрик Q4', hours: 6 }],
  },
]

const DEMO_ROWS: ShowcaseRow[] = [
  {
    id: 'tpl-1',
    name: 'Corporate Q4 Deck',
    category: 'Executive',
    owner: 'A. Petrov',
    slides: 24,
    status: 'active',
  },
  {
    id: 'tpl-2',
    name: 'Legal Compliance Brief',
    category: 'Legal',
    owner: 'M. Sokolova',
    slides: 16,
    status: 'active',
  },
  {
    id: 'tpl-3',
    name: 'Product Launch 2026',
    category: 'Marketing',
    owner: 'D. Volkov',
    slides: 32,
    status: 'draft',
  },
  {
    id: 'tpl-4',
    name: 'Board Review Template',
    category: 'Finance',
    owner: 'E. Orlova',
    slides: 18,
    status: 'active',
  },
]

export function UiKitPage() {
  const content = useIntlayer('ui-kit-page')
  const [showGridGuides, setShowGridGuides] = useState(true)
  const [storagePercent, setStoragePercent] = useState(74)
  const [slideLimit, setSlideLimit] = useState<number | null>(24)
  const [tags, setTags] = useState<string[]>(['Legal', 'Q4'])
  const [isDirty, setIsDirty] = useState(false)
  const [abacDepartment, setAbacDepartment] = useState<'legal' | 'finance'>('legal')
  const [abacLocked, setAbacLocked] = useState(false)
  const [crudRows, setCrudRows] = useState<DemoCrudRecord[]>(INITIAL_CRUD_ROWS)
  const [auditEntriesById, setAuditEntriesById] = useState<Record<string, AuditLogEntry[]>>(() => ({
    'res-1': [
      {
        id: 'audit-1',
        action: 'updated',
        actor: { id: 'author-1', name: 'Анна Соколова', role: 'Legal' },
        timestamp: '2026-12-30T11:40:00Z',
        changes: [
          { field: 'slidesLimit', label: 'Слайдов', before: 10, after: 12 },
          { field: 'rating', label: 'Рейтинг', before: 4.6, after: 4.8 },
        ],
        meta: { source: 'web-admin' },
      },
      {
        id: 'audit-2',
        action: 'created',
        actor: { id: 'author-2', name: 'Дмитрий Волков', role: 'Finance' },
        timestamp: '2026-12-28T09:15:00Z',
      },
    ],
    'res-2': [
      {
        id: 'audit-3',
        action: 'locked',
        actor: { id: 'author-1', name: 'Анна Соколова', role: 'Legal' },
        timestamp: '2026-12-30T10:05:00Z',
        meta: { transport: 'redis-ws' },
      },
      {
        id: 'audit-4',
        action: 'created',
        actor: { id: 'author-2', name: 'Дмитрий Волков', role: 'Finance' },
        timestamp: '2026-12-29T14:20:00Z',
      },
    ],
  }))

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
  const [simulatedLock, setSimulatedLock] = useState(false)
  const [loadingModes, setLoadingModes] = useState<Record<ButtonLoadingMode, boolean>>({
    expand: false,
    slot: false,
    circle: false,
    beam: false,
  })
  const remoteDemoStoreRef = useRef<RecordLockStore | null>(null)

  const triggerLoadingDemo = (mode: ButtonLoadingMode, doneLabel: string) => {
    setLoadingModes((prev) => ({ ...prev, [mode]: true }))
    window.setTimeout(() => {
      setLoadingModes((prev) => ({ ...prev, [mode]: false }))
      toast.success(doneLabel, { badge: mode })
    }, 1700)
  }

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

  const demoAbacSnapshot = useMemo<AbacSnapshot>(
    () => ({
      subject: {
        id: 'user-1',
        roles: ['editor'],
        attributes: { department: abacDepartment },
      },
      rules: [
        {
          id: 'allow-read-templates',
          effect: 'allow',
          actions: ['read'],
          resources: ['template'],
        },
        {
          id: 'allow-same-department-write',
          effect: 'allow',
          actions: ['update', 'delete'],
          resources: ['template'],
          resourceWhen: {
            department: { $ref: 'subject.department' },
          },
        },
        {
          id: 'deny-locked-delete',
          effect: 'deny',
          actions: ['delete'],
          resources: ['template'],
          resourceWhen: { locked: true },
          reason: 'Заблокированный шаблон нельзя удалить',
        },
      ],
    }),
    [abacDepartment],
  )

  const demoTemplateAttributes = useMemo(
    () => ({ department: 'legal', locked: abacLocked }),
    [abacLocked],
  )

  useUnsavedChangesGuard({ when: isDirty })

  const columns = useMemo<Array<DataGridColumnDef<ShowcaseRow>>>(
    () => [
      {
        accessorKey: 'name',
        header: 'Template',
        size: 220,
        cell: ({ getValue }) => <TruncatedCell value={getValue<string>()} />,
      },
      {
        accessorKey: 'category',
        header: 'Category',
        size: 140,
        cell: ({ getValue }) => <TruncatedCell value={getValue<string>()} />,
      },
      {
        accessorKey: 'owner',
        header: 'Owner',
        size: 140,
        cell: ({ getValue }) => <TruncatedCell value={getValue<string>()} />,
      },
      {
        accessorKey: 'slides',
        header: 'Slides',
        size: 100,
        meta: { align: 'right' },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        size: 110,
        cell: ({ getValue }) => {
          const status = getValue<string>()
          return <Badge variant={status === 'active' ? 'default' : 'secondary'}>{status}</Badge>
        },
      },
    ],
    [],
  )

  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-3 px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<Link {...linkOptions({ to: '/dashboard' })} />}
            >
              <ArrowLeftIcon className="size-4" />
              <span className="hidden sm:inline">{content.backToDashboard}</span>
            </Button>
            <div className="flex items-center gap-2">
              <Logo className="size-5" />
              <span className="font-semibold tracking-tight">{content.title}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeSwitcher variant="orbit" />
            <LocaleSwitcher />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 pb-24 lg:px-6">
        <section className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <Badge
              variant="secondary"
              className="gap-1"
            >
              <ComponentIcon className="size-3" />
              <span>Base UI + Tailwind v4</span>
            </Badge>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">{content.title}</h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">{content.subtitle}</p>
        </section>

        {/* 1. Buttons & Native Base UI Toast */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{content.sectionButtons}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button">Primary</Button>
              <Button
                type="button"
                variant="secondary"
              >
                Secondary
              </Button>
              <Button
                type="button"
                variant="outline"
              >
                Outline
              </Button>
              <Button
                type="button"
                variant="ghost"
              >
                Ghost
              </Button>
              <Button
                type="button"
                variant="destructive"
              >
                Destructive
              </Button>
              <Button
                type="button"
                loading
              >
                Loading
              </Button>
              <CopyButton
                value="bun run gvozdla -- create ./my-app"
                variant="outline"
                label="Copy CLI"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t pt-4">
              <span className="mr-1 text-xs font-medium text-muted-foreground">
                Loading-режимы (кликни):
              </span>
              <Button
                type="button"
                size="sm"
                loading={loadingModes.expand}
                loadingMode="expand"
                loadingText="Сохранение…"
                onClick={() => triggerLoadingDemo('expand', 'Сохранено (expand)')}
              >
                Expand (Spring Pill)
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                loading={loadingModes.slot}
                loadingMode="slot"
                loadingText="Публикация…"
                onClick={() => triggerLoadingDemo('slot', 'Опубликовано (slot)')}
              >
                Slot (Vertical Roll)
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={loadingModes.circle}
                loadingMode="circle"
                onClick={() => triggerLoadingDemo('circle', 'Готово (circle)')}
              >
                Circle (Morph)
              </Button>
              <Button
                type="button"
                size="sm"
                loading={loadingModes.beam}
                loadingMode="beam"
                loadingText="Экспорт…"
                onClick={() => triggerLoadingDemo('beam', 'Экспорт завершён (beam)')}
              >
                Beam (Sweep)
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t pt-4">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  toast.success('Шаблон опубликован', {
                    badge: 'v2.4.1',
                    description: 'Изменения синхронизированы для всех участников команды.',
                    action: {
                      label: 'Открыть',
                      onClick: () => toast.info('Открыт просмотр версии v2.4.1'),
                    },
                  })
                }
              >
                {content.toastSuccess}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  toast.error('Ошибка синхронизации', {
                    badge: 'HTTP 503',
                    description: 'Сервер временно недоступен. Приоритет high (role="alert").',
                    details: 'trace_id=req_8f92a1c0 · region=eu-central',
                    action: {
                      label: 'Повторить',
                      onClick: () => toast.success('Синхронизация восстановлена'),
                    },
                    secondaryAction: {
                      label: 'Игнорировать',
                      onClick: () => undefined,
                    },
                  })
                }
              >
                {content.toastError}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  toast.warning('Квота почти заполнена', {
                    badge: '88% / 10 GB',
                    description: 'Очистите устаревшие черновики или расширьте тариф.',
                    action: {
                      label: 'Управление квотой',
                      onClick: () => toast.info('Открыт раздел квот'),
                    },
                  })
                }
              >
                {content.toastWarning}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  toast.info('Обновление шаблона доступно', {
                    badge: 'Новое',
                    description: 'Добавлены новые поля для юридического согласования.',
                    action: {
                      label: 'Обновить',
                      onClick: () => toast.success('Обновление применено'),
                    },
                  })
                }
              >
                {content.toastInfo}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const task = new Promise<{ count: number }>((resolve) => {
                    window.setTimeout(() => resolve({ count: 14 }), 1400)
                  })
                  void toast.promise(task, {
                    loading: {
                      title: 'Экспорт презентаций...',
                      description: 'Собираем слайды и метаданные в архив.',
                      badge: 'ZIP',
                    },
                    success: (res) => ({
                      title: `Экспортировано ${res.count} файлов`,
                      description: 'Архив готов к скачиванию.',
                      badge: 'Готово',
                    }),
                    error: 'Не удалось собрать архив',
                  })
                }}
              >
                {content.toastPromise}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* 2. ContextMenu, PreviewCard & Meter */}
        <section className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{content.sectionOverlays}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <ContextMenu>
                <ContextMenuTrigger>
                  <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-border bg-muted/35 px-4 text-center text-sm text-muted-foreground select-none">
                    {content.contextMenuHint}
                  </div>
                </ContextMenuTrigger>
                <ContextMenuContent>
                  <ContextMenuGroup>
                    <ContextMenuLabel>Template Actions</ContextMenuLabel>
                    <ContextMenuItem onClick={() => toast.success('Дубликат создан')}>
                      <CopyIcon />
                      <span>Duplicate</span>
                      <ContextMenuShortcut>⌘D</ContextMenuShortcut>
                    </ContextMenuItem>
                    <ContextMenuCheckboxItem
                      checked={showGridGuides}
                      onCheckedChange={(checked) => setShowGridGuides(Boolean(checked))}
                    >
                      Show grid guides
                    </ContextMenuCheckboxItem>
                  </ContextMenuGroup>
                  <ContextMenuSeparator />
                  <ContextMenuItem
                    variant="destructive"
                    onClick={() => toast.error('Удаление отменено (демо)')}
                  >
                    <Trash2Icon />
                    <span>Delete</span>
                    <ContextMenuShortcut>⌫</ContextMenuShortcut>
                  </ContextMenuItem>
                </ContextMenuContent>
              </ContextMenu>

              <div className="flex items-center justify-between rounded-xl border bg-muted/20 p-4">
                <PreviewCard>
                  <PreviewCardTrigger
                    render={
                      <Button
                        type="button"
                        variant="link"
                        className="h-auto p-0 text-sm font-medium"
                      >
                        {content.previewTrigger}
                      </Button>
                    }
                  />
                  <PreviewCardContent className="overflow-hidden p-0">
                    <GradientSurface
                      preset="frosted-0700"
                      animated={false}
                      className="h-24 w-full"
                    />
                    <div className="space-y-1 p-3.5">
                      <div className="text-sm font-semibold">Corporate Q4 Deck</div>
                      <p className="text-xs text-muted-foreground">
                        24 слайда · Последнее обновление 2 часа назад · Base UI PreviewCard
                      </p>
                    </div>
                  </PreviewCardContent>
                </PreviewCard>
                <Badge variant="outline">PreviewCard</Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Meter</CardTitle>
              <CardDescription>
                Семантические шкалы квот и состояния на базе @base-ui/react/meter
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <Meter
                value={storagePercent}
                min={0}
                max={100}
                tone={
                  storagePercent > 85 ? 'destructive' : storagePercent > 65 ? 'warning' : 'default'
                }
              >
                <div className="flex items-center justify-between">
                  <MeterLabel>{content.meterStorage}</MeterLabel>
                  <MeterValue />
                </div>
              </Meter>

              <Slider
                value={[storagePercent]}
                min={0}
                max={100}
                step={1}
                onValueChange={(value) => {
                  const next = typeof value === 'number' ? value : (value[0] ?? 0)
                  setStoragePercent(next)
                }}
              />

              <Meter
                value={92}
                min={0}
                max={100}
                tone="success"
              >
                <div className="flex items-center justify-between">
                  <MeterLabel>{content.meterHealth}</MeterLabel>
                  <MeterValue />
                </div>
              </Meter>

              <Meter
                value={42}
                min={0}
                max={100}
                tone="default"
              >
                <div className="flex items-center justify-between">
                  <MeterLabel>{content.meterQuota}</MeterLabel>
                  <MeterValue />
                </div>
              </Meter>
            </CardContent>
          </Card>
        </section>

        {/* 3. DataGrid with Floating Bulk Actions & Column Persistence */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{content.sectionGrid}</CardTitle>
          </CardHeader>
          <CardContent>
            <DataGrid
              columns={columns}
              rows={DEMO_ROWS}
              clientSide
              enableGlobalFilter
              enableColumnVisibility
              enableDensityToggle
              enableRowSelection
              storageKey="ui-kit-demo"
              bulkActionsPosition="floating"
              bulkActions={(selected, clearSelection) => (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      toast.success(`Экспортировано строк: ${selected.length}`)
                      clearSelection()
                    }}
                  >
                    <DownloadIcon className="size-3.5" />
                    <span>{content.exportSelected}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      toast.warning(`Архивировано строк: ${selected.length}`)
                      clearSelection()
                    }}
                  >
                    <ArchiveIcon className="size-3.5" />
                    <span>{content.archiveSelected}</span>
                  </Button>
                </>
              )}
            />
          </CardContent>
        </Card>

        {/* 4. NumberField, TagsInput, Kbd, StatusBadge & ABAC */}
        <section className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{content.sectionInputs}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <NumberField
                value={slideLimit}
                min={1}
                max={120}
                step={1}
                onValueChange={(value) => setSlideLimit(value)}
              >
                <NumberFieldScrubArea>
                  <span className="text-xs font-medium text-muted-foreground">
                    {content.numberFieldLabel}
                  </span>
                </NumberFieldScrubArea>
                <NumberFieldGroup className="max-w-52">
                  <NumberFieldDecrement />
                  <NumberFieldInput />
                  <NumberFieldIncrement />
                </NumberFieldGroup>
              </NumberField>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  {content.tagsLabel}
                </span>
                <TagsInput
                  value={tags}
                  onChange={setTags}
                  suggestions={['Legal', 'Finance', 'Executive', 'Q4', 'Compliance', 'Marketing']}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    tone="success"
                    pulse
                  >
                    Active
                  </StatusBadge>
                  <StatusBadge tone="warning">Pending</StatusBadge>
                  <StatusBadge tone="error">Blocked</StatusBadge>
                  <StatusBadge tone="info">Syncing</StatusBadge>
                  <StatusBadge tone="neutral">Archived</StatusBadge>
                </div>

                <KbdGroup>
                  <Kbd>⌘</Kbd>
                  <Kbd>K</Kbd>
                </KbdGroup>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{content.sectionAbac}</CardTitle>
              <CardDescription>{content.abacSubtitle}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={abacDepartment === 'legal' ? 'default' : 'outline'}
                  onClick={() => setAbacDepartment('legal')}
                >
                  User dept: legal
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={abacDepartment === 'finance' ? 'default' : 'outline'}
                  onClick={() => setAbacDepartment('finance')}
                >
                  User dept: finance
                </Button>
                <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
                  <span>doc.locked</span>
                  <Switch
                    checked={abacLocked}
                    onCheckedChange={(checked) => setAbacLocked(Boolean(checked))}
                    aria-label="Toggle document locked attribute"
                  />
                </div>
              </div>

              <AbacProvider snapshot={demoAbacSnapshot}>
                <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/30 p-3">
                  <AbacGuard
                    action="update"
                    resource="template"
                    resourceAttributes={demoTemplateAttributes}
                    fallback={
                      <StatusBadge tone="error">update: denied (dept mismatch)</StatusBadge>
                    }
                  >
                    <StatusBadge tone="success">update: allowed</StatusBadge>
                  </AbacGuard>

                  <AbacGuard
                    action="delete"
                    resource="template"
                    resourceAttributes={demoTemplateAttributes}
                  >
                    {(decision) =>
                      decision.allowed ? (
                        <StatusBadge tone="success">delete: allowed</StatusBadge>
                      ) : (
                        <StatusBadge tone="error">
                          delete: denied{decision.reason ? ` (${decision.reason})` : ''}
                        </StatusBadge>
                      )
                    }
                  </AbacGuard>
                </div>
              </AbacProvider>
            </CardContent>
          </Card>
        </section>

        {/* 5. Zod-driven CRUD Builder */}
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
              storageKey="ui-kit-zod-crud"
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

        {/* 6. Charts (@tanstack/charts) */}
        <UiKitChartsSection />

        {/* 7. Unsaved Changes Guard + GradientSurface */}
        <section className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{content.sectionGuard}</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">{content.dirtyToggleLabel}</p>
                <Badge variant={isDirty ? 'destructive' : 'secondary'}>
                  <MorphWidth contentKey={isDirty}>
                    {isDirty ? content.dirtyActive : content.dirtyClean}
                  </MorphWidth>
                </Badge>
              </div>
              <Switch
                checked={isDirty}
                onCheckedChange={(checked) => setIsDirty(Boolean(checked))}
                aria-label="Toggle unsaved changes"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{content.sectionSurfaces}</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-3">
              {(['reeded-0540', 'hot-silk', 'solar-prism'] as const).map((preset) => (
                <GradientSurface
                  key={preset}
                  preset={preset}
                  animated={false}
                  className="h-24 rounded-xl border border-border/60"
                />
              ))}
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  )
}
