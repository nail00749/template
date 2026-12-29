import { useMemo, useRef, useState } from 'react'
import { Link, linkOptions } from '@tanstack/react-router'
import { ArrowLeftIcon, SparklesIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { toast } from '@/shared/ui/toast'
import { LocaleSwitcher } from '@/features/change-locale'
import { ThemeSwitcher } from '@/features/change-theme'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Logo } from '@/shared/ui/Logo'
import {
  DEFAULT_GRADIENT_PRESET_ID,
  GRADIENT_PRESETS,
  getGradientPreset,
  type GradientConfig,
  type GradientPresetId,
} from '@/shared/ui/gradient-surface'
import { exportEditorialCardPng } from '../model/export-editorial-card'
import { EditorialGradientCard } from './EditorialGradientCard'
import { GradientControlsPanel } from './GradientControlsPanel'

type CollectionFilter = 'all' | 'glass' | 'editorial'

function configsEqual(a: GradientConfig, b: GradientConfig): boolean {
  return (
    a.mode === b.mode &&
    a.grain === b.grain &&
    a.glassIntensity === b.glassIntensity &&
    a.ribCount === b.ribCount &&
    a.speed === b.speed &&
    a.colors.every((color, index) => color === b.colors[index])
  )
}

export function GradientsPage() {
  const content = useIntlayer('gradients-page')
  const [selectedPresetId, setSelectedPresetId] = useState<GradientPresetId>(
    DEFAULT_GRADIENT_PRESET_ID,
  )
  const selectedPreset = useMemo(() => getGradientPreset(selectedPresetId), [selectedPresetId])

  const [config, setConfig] = useState<GradientConfig>(() => ({
    colors: selectedPreset.colors,
    mode: selectedPreset.mode,
    grain: selectedPreset.grain,
    glassIntensity: selectedPreset.glassIntensity,
    ribCount: selectedPreset.ribCount,
    speed: selectedPreset.speed,
  }))
  const [animated, setAnimated] = useState(true)
  const [filter, setFilter] = useState<CollectionFilter>('all')
  const studioCanvasRef = useRef<HTMLCanvasElement | null>(null)

  const handleSelectPreset = (presetId: GradientPresetId) => {
    const nextPreset = getGradientPreset(presetId)
    setSelectedPresetId(presetId)
    setConfig({
      colors: nextPreset.colors,
      mode: nextPreset.mode,
      grain: nextPreset.grain,
      glassIntensity: nextPreset.glassIntensity,
      ribCount: nextPreset.ribCount,
      speed: nextPreset.speed,
    })
  }

  const handleReset = () => {
    setConfig({
      colors: selectedPreset.colors,
      mode: selectedPreset.mode,
      grain: selectedPreset.grain,
      glassIntensity: selectedPreset.glassIntensity,
      ribCount: selectedPreset.ribCount,
      speed: selectedPreset.speed,
    })
  }

  const handleDownloadPng = () => {
    const ok = exportEditorialCardPng({
      sourceCanvas: studioCanvasRef.current,
      title: selectedPreset.name,
      subtitle: selectedPreset.subtitle,
      config,
    })
    if (ok) {
      toast.success(content.downloadSuccess.value)
    } else {
      toast.error(content.downloadError.value)
    }
  }

  const visiblePresets = useMemo(() => {
    if (filter === 'all') {
      return GRADIENT_PRESETS
    }
    return GRADIENT_PRESETS.filter((preset) => preset.collection === filter)
  }, [filter])

  const isModified = !configsEqual(config, selectedPreset)

  return (
    <div className="min-h-svh bg-background text-foreground">
      <title>{content.pageTitle.value}</title>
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
              <span className="font-semibold tracking-tight">{content.pageTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeSwitcher variant="orbit" />
            <LocaleSwitcher />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-4 py-8 lg:px-6">
        {/* Hero heading */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <Badge
              variant="secondary"
              className="gap-1"
            >
              <SparklesIcon className="size-3" />
              <span>WebGL2 / Glass Optics</span>
            </Badge>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{content.pageTitle}</h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
            {content.pageSubtitle}
          </p>
        </section>

        {/* Interactive Studio: Live Editorial Card + Controls */}
        <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <EditorialGradientCard
            title={selectedPreset.name}
            subtitle={selectedPreset.subtitle}
            config={config}
            animated={animated}
            size="studio"
            canvasRef={studioCanvasRef}
          />

          <GradientControlsPanel
            preset={selectedPreset}
            config={config}
            animated={animated}
            isModified={isModified}
            onConfigChange={setConfig}
            onToggleAnimated={() => setAnimated((prev) => !prev)}
            onReset={handleReset}
            onDownloadPng={handleDownloadPng}
          />
        </section>

        {/* Curated 10-preset Archive */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">{content.archiveTitle}</h2>
              <p className="text-sm text-muted-foreground">{content.archiveHint}</p>
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: content.filterAll },
                  { id: 'glass', label: content.filterGlass },
                  { id: 'editorial', label: content.filterEditorial },
                ] as const
              ).map((item) => (
                <Button
                  key={item.id}
                  type="button"
                  size="sm"
                  variant={filter === item.id ? 'default' : 'outline'}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {visiblePresets.map((preset) => (
              <EditorialGradientCard
                key={preset.id}
                title={preset.name}
                subtitle={preset.subtitle}
                config={preset}
                animated={false}
                size="gallery"
                selected={preset.id === selectedPresetId}
                onSelect={() => handleSelectPreset(preset.id)}
              />
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
