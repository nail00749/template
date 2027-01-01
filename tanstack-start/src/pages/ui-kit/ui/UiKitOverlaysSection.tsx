import { useState } from 'react'
import { CopyIcon, Trash2Icon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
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
import { GradientSurface } from '@/shared/ui/gradient-surface'
import { Meter, MeterLabel, MeterValue } from '@/shared/ui/meter'
import { PreviewCard, PreviewCardContent, PreviewCardTrigger } from '@/shared/ui/preview-card'
import { Slider } from '@/shared/ui/slider'
import { toast } from '@/shared/ui/toast'

function getStorageTone(percent: number): 'destructive' | 'warning' | 'default' {
  if (percent > 85) {
    return 'destructive'
  }
  if (percent > 65) {
    return 'warning'
  }
  return 'default'
}

export function UiKitOverlaysSection() {
  const content = useIntlayer('ui-kit-page')
  const [showGridGuides, setShowGridGuides] = useState(true)
  const [storagePercent, setStoragePercent] = useState(74)

  return (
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
            tone={getStorageTone(storagePercent)}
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
  )
}
