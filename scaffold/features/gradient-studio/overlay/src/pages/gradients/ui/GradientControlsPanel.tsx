import { DownloadIcon, PauseIcon, PlayIcon, RotateCcwIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { Button } from '@/shared/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card'
import { CopyButton } from '@/shared/ui/copy-button'
import { Input } from '@/shared/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { Separator } from '@/shared/ui/separator'
import { Slider } from '@/shared/ui/slider'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import {
  GRADIENT_SURFACE_MODES,
  buildAgentPrompt,
  buildCssSnippet,
  buildReactSnippet,
  normalizeHexColor,
  type GradientConfig,
  type GradientPreset,
  type GradientSurfaceMode,
} from '@/shared/ui/gradient-surface'

export interface GradientControlsPanelProps {
  preset: GradientPreset
  config: GradientConfig
  animated: boolean
  isModified: boolean
  onConfigChange: (next: GradientConfig) => void
  onToggleAnimated: () => void
  onReset: () => void
  onDownloadPng: () => void
}

function toSingleValue(value: number | readonly number[]): number {
  return typeof value === 'number' ? value : (value[0] ?? 0)
}

export function GradientControlsPanel({
  preset,
  config,
  animated,
  isModified,
  onConfigChange,
  onToggleAnimated,
  onReset,
  onDownloadPng,
}: GradientControlsPanelProps) {
  const content = useIntlayer('gradients-page')

  const modeLabels: Record<GradientSurfaceMode, string> = {
    reeded: content.modeReeded.value,
    frosted: content.modeFrosted.value,
    silk: content.modeSilk.value,
    aurora: content.modeAurora.value,
    prism: content.modePrism.value,
  }

  const updateColorStop = (index: number, nextHex: string) => {
    const nextColors = [...config.colors]
    nextColors[index] = normalizeHexColor(nextHex, config.colors[index])
    onConfigChange({
      ...config,
      colors: [nextColors[0], nextColors[1], nextColors[2], nextColors[3], nextColors[4]],
    })
  }

  const promptSnippet = buildAgentPrompt(`${preset.name} ${preset.subtitle}`, config)
  const reactSnippet = buildReactSnippet(config, preset.id, !isModified)
  const cssSnippet = buildCssSnippet(config.colors, config.mode)

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
          <CardTitle className="text-base">{content.controlsTitle}</CardTitle>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onToggleAnimated}
            >
              {animated ? <PauseIcon className="size-3.5" /> : <PlayIcon className="size-3.5" />}
              <span>{animated ? content.pause : content.play}</span>
            </Button>
            {isModified && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onReset}
              >
                <RotateCcwIcon className="size-3.5" />
                <span>{content.reset}</span>
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          {/* Optical surface mode */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-muted-foreground">{content.surfaceMode}</span>
            <Select
              value={config.mode}
              onValueChange={(value) => {
                if (value && GRADIENT_SURFACE_MODES.includes(value as GradientSurfaceMode)) {
                  onConfigChange({ ...config, mode: value as GradientSurfaceMode })
                }
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue>{modeLabels[config.mode]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {GRADIENT_SURFACE_MODES.map((modeKey) => (
                  <SelectItem
                    key={modeKey}
                    value={modeKey}
                  >
                    {modeLabels[modeKey]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Sliders */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-muted-foreground">{content.glassLabel}</span>
                <span className="font-mono tabular-nums">
                  {Math.round(config.glassIntensity * 100)}%
                </span>
              </div>
              <Slider
                value={[Math.round(config.glassIntensity * 100)]}
                min={0}
                max={100}
                step={1}
                onValueChange={(value) => {
                  onConfigChange({
                    ...config,
                    glassIntensity: toSingleValue(value) / 100,
                  })
                }}
              />
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-muted-foreground">{content.grainLabel}</span>
                <span className="font-mono tabular-nums">{Math.round(config.grain * 100)}%</span>
              </div>
              <Slider
                value={[Math.round(config.grain * 100)]}
                min={0}
                max={60}
                step={1}
                onValueChange={(value) => {
                  onConfigChange({
                    ...config,
                    grain: toSingleValue(value) / 100,
                  })
                }}
              />
            </div>

            {(config.mode === 'reeded' || config.mode === 'prism') && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-muted-foreground">{content.ribsLabel}</span>
                  <span className="font-mono tabular-nums">{Math.round(config.ribCount)}</span>
                </div>
                <Slider
                  value={[Math.round(config.ribCount)]}
                  min={12}
                  max={72}
                  step={1}
                  onValueChange={(value) => {
                    onConfigChange({
                      ...config,
                      ribCount: toSingleValue(value),
                    })
                  }}
                />
              </div>
            )}

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-muted-foreground">{content.speedLabel}</span>
                <span className="font-mono tabular-nums">{config.speed.toFixed(2)}x</span>
              </div>
              <Slider
                value={[Math.round(config.speed * 100)]}
                min={0}
                max={150}
                step={5}
                onValueChange={(value) => {
                  onConfigChange({
                    ...config,
                    speed: toSingleValue(value) / 100,
                  })
                }}
              />
            </div>
          </div>

          <Separator />

          {/* 5-stop palette editor */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {content.paletteLabel}
              </span>
              <span className="text-[11px] text-muted-foreground">{content.paletteHint}</span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
              {config.colors.map((hex, index) => (
                <div
                  key={index}
                  className="flex items-center gap-1.5 rounded-lg border border-border/80 bg-muted/40 p-1.5 sm:flex-col sm:items-stretch"
                >
                  <label className="relative block h-7 w-7 shrink-0 cursor-pointer overflow-hidden rounded-md border border-black/15 sm:h-8 sm:w-full">
                    <input
                      type="color"
                      value={hex}
                      aria-label={`Color stop ${index + 1}`}
                      onChange={(event) => updateColorStop(index, event.target.value)}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                    <span
                      className="block h-full w-full"
                      style={{ backgroundColor: hex }}
                    />
                  </label>
                  <Input
                    value={hex}
                    maxLength={7}
                    aria-label={`HEX stop ${index + 1}`}
                    onChange={(event) => {
                      const raw = event.target.value
                      if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
                        updateColorStop(index, raw)
                      }
                    }}
                    className="h-7 px-1.5 text-center font-mono text-[11px] uppercase"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              type="button"
              onClick={onDownloadPng}
              className="flex-1 sm:flex-none"
            >
              <DownloadIcon className="size-4" />
              <span>{content.downloadPng}</span>
            </Button>
            <CopyButton
              value={promptSnippet}
              label={content.copyPrompt.value}
              variant="outline"
              size="default"
            />
          </div>
        </CardContent>
      </Card>

      {/* Export snippets */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{content.exportTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="prompt">
            <TabsList className="w-full sm:w-auto">
              <TabsTrigger value="prompt">{content.tabPrompt}</TabsTrigger>
              <TabsTrigger value="react">{content.tabReact}</TabsTrigger>
              <TabsTrigger value="css">{content.tabCss}</TabsTrigger>
            </TabsList>

            <TabsContent
              value="prompt"
              className="mt-3"
            >
              <div className="relative rounded-lg border bg-muted/40 p-3 pr-11">
                <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-foreground">
                  {promptSnippet}
                </pre>
                <CopyButton
                  value={promptSnippet}
                  aria-label={content.copyPrompt.value}
                  className="absolute top-2 right-2"
                />
              </div>
            </TabsContent>

            <TabsContent
              value="react"
              className="mt-3"
            >
              <div className="relative rounded-lg border bg-muted/40 p-3 pr-11">
                <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-foreground">
                  {reactSnippet}
                </pre>
                <CopyButton
                  value={reactSnippet}
                  aria-label={content.copyReact.value}
                  className="absolute top-2 right-2"
                />
              </div>
            </TabsContent>

            <TabsContent
              value="css"
              className="mt-3"
            >
              <div className="relative rounded-lg border bg-muted/40 p-3 pr-11">
                <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-foreground">
                  {cssSnippet}
                </pre>
                <CopyButton
                  value={cssSnippet}
                  aria-label={content.copyCss.value}
                  className="absolute top-2 right-2"
                />
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
