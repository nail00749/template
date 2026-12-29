import { getContrastTextTone, type GradientConfig } from '@/shared/ui/gradient-surface'

export interface ExportEditorialCardOptions {
  sourceCanvas: HTMLCanvasElement | null
  title: string
  subtitle: string
  config: GradientConfig
  brandLabel?: string
}

export function exportEditorialCardPng({
  sourceCanvas,
  title,
  subtitle,
  config,
  brandLabel = 'gvozdla / gradients',
}: ExportEditorialCardOptions): boolean {
  if (typeof document === 'undefined') {
    return false
  }

  const width = 744
  const artworkHeight = 1360
  const paletteHeight = 500
  const totalHeight = artworkHeight + paletteHeight

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = totalHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return false
  }

  // 1. Artwork background (live WebGL canvas if present, otherwise Canvas2D gradient)
  if (sourceCanvas && sourceCanvas.width > 0 && sourceCanvas.height > 0) {
    ctx.drawImage(sourceCanvas, 0, 0, width, artworkHeight)
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, artworkHeight)
    config.colors.forEach((color, idx) => {
      grad.addColorStop(idx / (config.colors.length - 1), color)
    })
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, width, artworkHeight)
  }

  // 2. Editorial header typography
  const topTone = getContrastTextTone(config.colors[0])
  const headerInk = topTone === 'dark' ? '#111114' : '#FAF7F5'
  ctx.save()
  ctx.fillStyle = headerInk
  ctx.font = '600 72px "Circe", -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textBaseline = 'top'
  ctx.fillText(title, 44, 48)
  ctx.globalAlpha = 0.88
  ctx.fillText(subtitle, 44, 124)

  ctx.globalAlpha = 0.72
  ctx.font = '500 22px "Circe", -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'right'
  ctx.fillText(brandLabel, width - 44, 58)
  ctx.restore()

  // 3. Bottom 5-stop color ramp
  const bandHeight = paletteHeight / config.colors.length
  const rampGrad = ctx.createLinearGradient(0, artworkHeight, 0, totalHeight)
  config.colors.forEach((color, idx) => {
    const stop = (idx + 0.5) / config.colors.length
    rampGrad.addColorStop(Math.min(1, Math.max(0, stop)), color)
  })
  ctx.fillStyle = rampGrad
  ctx.fillRect(0, artworkHeight, width, paletteHeight)

  // Subtle reeded glass vertical ribs on the swatch ramp when in reeded/prism mode
  if (config.mode === 'reeded' || config.mode === 'prism') {
    const ribStep = Math.max(12, Math.round(width / Math.max(12, config.ribCount)))
    for (let x = 0; x < width; x += ribStep) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
      ctx.fillRect(x, artworkHeight, Math.max(2, ribStep * 0.2), paletteHeight)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.14)'
      ctx.fillRect(x + ribStep * 0.55, artworkHeight, Math.max(2, ribStep * 0.25), paletteHeight)
    }
  }

  // HEX stop labels
  ctx.save()
  ctx.font = '600 26px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
  ctx.textBaseline = 'middle'
  config.colors.forEach((hex, idx) => {
    const y = artworkHeight + bandHeight * idx + bandHeight / 2
    const tone = getContrastTextTone(hex)
    ctx.fillStyle = tone === 'dark' ? '#111114' : '#FAFAFA'
    ctx.fillText(hex.toUpperCase(), 44, y)
  })
  ctx.restore()

  const slug = `${title}-${subtitle}`
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '')

  const link = document.createElement('a')
  link.download = `${slug || 'gradient-card'}.png`
  link.href = canvas.toDataURL('image/png')
  link.click()
  return true
}
