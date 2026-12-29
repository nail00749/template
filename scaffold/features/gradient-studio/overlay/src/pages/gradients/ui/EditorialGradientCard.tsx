import type { RefObject } from 'react'
import { toast } from '@/shared/ui/toast'
import { useIntlayer } from 'react-intlayer'
import { cn } from '@/shared/lib/utils'
import {
  GradientSurface,
  getContrastTextTone,
  type GradientConfig,
} from '@/shared/ui/gradient-surface'

export interface EditorialGradientCardProps {
  title: string
  subtitle: string
  config: GradientConfig
  animated?: boolean
  size?: 'studio' | 'gallery'
  selected?: boolean
  onSelect?: () => void
  canvasRef?: RefObject<HTMLCanvasElement | null>
  className?: string
}

export function EditorialGradientCard({
  title,
  subtitle,
  config,
  animated = true,
  size = 'gallery',
  selected = false,
  onSelect,
  canvasRef,
  className,
}: EditorialGradientCardProps) {
  const content = useIntlayer('gradients-page')
  const headerTone = getContrastTextTone(config.colors[0])
  const footerTone = getContrastTextTone(config.colors[config.colors.length - 1])
  const isStudio = size === 'studio'

  const handleCopyHex = async (hex: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(hex)
        toast.success(`${content.hexCopied.value}: ${hex}`)
      }
    } catch {
      // Clipboard unavailable in restricted context
    }
  }

  const paletteRamp = `linear-gradient(180deg, ${config.colors
    .map((c, idx) => `${c} ${Math.round(((idx + 0.5) / config.colors.length) * 100)}%`)
    .join(', ')})`

  const cardClassName = cn(
    'group relative flex flex-col overflow-hidden rounded-2xl border bg-card text-left shadow-sm transition-all duration-200',
    selected
      ? 'border-foreground/50 ring-2 ring-foreground/20'
      : 'border-border/70 hover:border-foreground/30 hover:shadow-md',
    onSelect && 'cursor-pointer',
    className,
  )

  const cardBody = (
    <>
      {/* Top optical shader artwork */}
      <GradientSurface
        colors={config.colors}
        mode={config.mode}
        grain={config.grain}
        glassIntensity={config.glassIntensity}
        ribCount={config.ribCount}
        speed={config.speed}
        animated={animated}
        canvasRef={canvasRef}
        className={cn('w-full', isStudio ? 'aspect-[4/5] min-h-[380px]' : 'aspect-[3/4]')}
      >
        <div
          className={cn(
            'flex h-full flex-col justify-between',
            isStudio ? 'p-6' : 'p-4',
            headerTone === 'dark' ? 'text-zinc-950' : 'text-zinc-50',
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div
                className={cn(
                  'font-semibold tracking-tight leading-[1.02]',
                  isStudio ? 'text-3xl sm:text-4xl' : 'text-xl',
                )}
              >
                {title}
              </div>
              <div
                className={cn(
                  'font-semibold tracking-tight leading-[1.05] opacity-90 tabular-nums',
                  isStudio ? 'text-3xl sm:text-4xl' : 'text-xl',
                )}
              >
                {subtitle}
              </div>
            </div>

            {selected && !isStudio && (
              <span className="shrink-0 rounded-full bg-black/45 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
                {content.activeBadge}
              </span>
            )}
          </div>

          <div
            className={cn(
              'flex items-center justify-between text-[11px] font-medium tracking-wide uppercase opacity-80',
              footerTone === 'dark' ? 'text-zinc-950' : 'text-zinc-50',
            )}
          >
            <span>{config.mode}</span>
            {isStudio && <span>gvozdla</span>}
          </div>
        </div>
      </GradientSurface>

      {/* Bottom 5-stop editorial HEX ramp */}
      <div
        className="relative flex flex-col"
        style={{ background: paletteRamp }}
      >
        {(config.mode === 'reeded' || config.mode === 'prism') && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-50 mix-blend-overlay"
            style={{
              backgroundImage:
                'repeating-linear-gradient(90deg, rgba(255,255,255,0.28) 0px, rgba(255,255,255,0.04) 2px, rgba(0,0,0,0.28) 5px, transparent 9px)',
            }}
          />
        )}

        {config.colors.map((hex, index) => {
          const tone = getContrastTextTone(hex)
          return (
            <div
              key={`${index}-${hex}`}
              className={cn(
                'relative z-10 flex items-center justify-between font-mono font-medium tracking-wider',
                isStudio ? 'px-5 py-2.5 text-xs' : 'px-3.5 py-1.5 text-[11px]',
                tone === 'dark' ? 'text-zinc-950' : 'text-zinc-50',
              )}
            >
              {isStudio ? (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    void handleCopyHex(hex)
                  }}
                  className="rounded px-1 -mx-1 transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  {hex.toUpperCase()}
                </button>
              ) : (
                <span>{hex.toUpperCase()}</span>
              )}
              {isStudio && (
                <span className="text-[10px] opacity-60 tabular-nums">0{index + 1}</span>
              )}
            </div>
          )
        })}
      </div>
    </>
  )

  if (onSelect) {
    return (
      <button
        type="button"
        className={cardClassName}
        onClick={onSelect}
        aria-pressed={selected}
      >
        {cardBody}
      </button>
    )
  }

  return <div className={cardClassName}>{cardBody}</div>
}
