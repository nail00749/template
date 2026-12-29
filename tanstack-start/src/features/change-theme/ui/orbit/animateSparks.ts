// Coordinates are in CSS pixels, with the moving thumb at the origin.
export function animateSparks(
  canvas: HTMLCanvasElement,
  theme: 'light' | 'dark',
  signal: AbortSignal,
) {
  const scale = Math.min(window.devicePixelRatio || 1, 3)
  const size = 128
  canvas.width = canvas.height = Math.round(size * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return
  }
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.scale(scale, scale)
  ctx.lineCap = 'round'
  ctx.globalCompositeOperation = 'lighter'

  const start = performance.now() + 180
  const sparks = Array.from({ length: 380 }, () => {
    const angle = Math.random() * Math.PI * 2
    return {
      angle,
      delay: Math.random() * 120,
      lifetime: 270 + Math.random() * 250,
      distance: (9 + Math.random() * 22) * (0.65 + 0.35 * Math.sin(3 * angle)),
      spin: 0.8 + Math.random() * 1.6,
      width: 0.15 + Math.random() * 0.44,
    }
  })

  const draw = (now: number) => {
    if (!canvas.isConnected) {
      return
    }
    const elapsed = now - start
    ctx.clearRect(-size / 2, -size / 2, size, size)
    for (const spark of sparks) {
      const t = (elapsed - spark.delay) / spark.lifetime
      if (t <= 0 || t >= 1) {
        continue
      }
      const progress = 1 - (1 - t) ** 2
      const angle = spark.angle + (theme === 'dark' ? 1 : -1) * progress * spark.spin
      const radius = 14 + spark.distance * progress
      const trail = t * (1 - t) * 0.48
      const tail = theme === 'dark' ? angle - trail : angle + trail
      ctx.globalAlpha = Math.min(1, t * 9) * (1 - t ** 2)
      ctx.strokeStyle = `hsl(${48 - t * 54} 100% ${86 - t * 43}%)`
      ctx.lineWidth = spark.width
      ctx.beginPath()
      ctx.moveTo(radius * Math.cos(angle), radius * Math.sin(angle))
      ctx.lineTo((radius - trail * 13) * Math.cos(tail), (radius - trail * 13) * Math.sin(tail))
      ctx.stroke()
    }
    if (elapsed < 640) {
      frame = requestAnimationFrame(draw)
    }
  }

  let frame = requestAnimationFrame(draw)
  signal.addEventListener(
    'abort',
    () => {
      cancelAnimationFrame(frame)
      ctx.clearRect(-size / 2, -size / 2, size, size)
    },
    { once: true },
  )
}
