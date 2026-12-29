import { useMemo, useState } from 'react'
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
import { LocaleSwitcher } from '@/features/change-locale'
import { ThemeSwitcher } from '@/features/change-theme'
import { useUnsavedChangesGuard } from '@/shared/lib/hooks/use-unsaved-changes-guard'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from '@/shared/ui/context-menu'
import { CopyButton } from '@/shared/ui/copy-button'
import { DataGrid, type DataGridColumnDef } from '@/shared/ui/DataGrid'
import { GradientSurface } from '@/shared/ui/gradient-surface'
import { Logo } from '@/shared/ui/Logo'
import { Meter, MeterLabel, MeterValue } from '@/shared/ui/meter'
import { PreviewCard, PreviewCardContent, PreviewCardTrigger } from '@/shared/ui/preview-card'
import { Slider } from '@/shared/ui/slider'
import { Switch } from '@/shared/ui/switch'
import { toast } from '@/shared/ui/toast'

interface ShowcaseRow {
  id: string
  name: string
  category: string
  owner: string
  slides: number
  status: 'active' | 'draft'
}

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
  const [isDirty, setIsDirty] = useState(false)

  useUnsavedChangesGuard({ when: isDirty })

  const columns = useMemo<Array<DataGridColumnDef<ShowcaseRow>>>(
    () => [
      { accessorKey: 'name', header: 'Template', size: 220 },
      { accessorKey: 'category', header: 'Category', size: 140 },
      { accessorKey: 'owner', header: 'Owner', size: 140 },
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
      <header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-3 px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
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
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  toast.success('Сохранено', {
                    description: 'Нативный Base UI Toast с поддержкой стекинга и свайпа.',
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
                    description: 'Приоритет high — объявляется через role="alert".',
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
                    description: 'Использовано 88% выделенного хранилища.',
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
                    action: {
                      label: 'Открыть',
                      onClick: () => toast.success('Открыто'),
                    },
                  })
                }
              >
                {content.toastInfo}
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

        {/* 4. Unsaved Changes Guard + GradientSurface */}
        <section className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{content.sectionGuard}</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">{content.dirtyToggleLabel}</p>
                <Badge variant={isDirty ? 'destructive' : 'secondary'}>
                  {isDirty ? content.dirtyActive : content.dirtyClean}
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
