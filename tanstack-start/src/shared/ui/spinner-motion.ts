export type AnimatedSpinnerVariant = 'sphere' | 'helix' | 'torus'
export type SpinnerTone = 'mono' | 'accent'

export interface SpinnerDotFrame {
  cx: number
  cy: number
  r: number
  opacity: number
  z: number
  colorIndex: number
}

interface Vec3 {
  x: number
  y: number
  z: number
}

const ACCENT_PALETTE = [
  'var(--chart-1)',
  'var(--chart-4)',
  'var(--chart-2)',
  'var(--chart-3)',
] as const

const INV_SQRT_3 = 1 / Math.sqrt(3)

const SPHERE_POINTS: readonly Vec3[] = [
  { x: -INV_SQRT_3, y: -INV_SQRT_3, z: -INV_SQRT_3 },
  { x: -INV_SQRT_3, y: -INV_SQRT_3, z: INV_SQRT_3 },
  { x: -INV_SQRT_3, y: INV_SQRT_3, z: -INV_SQRT_3 },
  { x: -INV_SQRT_3, y: INV_SQRT_3, z: INV_SQRT_3 },
  { x: INV_SQRT_3, y: -INV_SQRT_3, z: -INV_SQRT_3 },
  { x: INV_SQRT_3, y: -INV_SQRT_3, z: INV_SQRT_3 },
  { x: INV_SQRT_3, y: INV_SQRT_3, z: -INV_SQRT_3 },
  { x: INV_SQRT_3, y: INV_SQRT_3, z: INV_SQRT_3 },
]

export const SPINNER_INITIAL_TIME_SEC = 0.75

function clamp01(value: number): number {
  if (value < 0) {
    return 0
  }
  if (value > 1) {
    return 1
  }
  return value
}

function easeInOutCubic(t: number): number {
  if (t < 0.5) {
    return 4 * t * t * t
  }
  return 1 - Math.pow(-2 * t + 2, 3) / 2
}

function easeOutBack(t: number): number {
  const c1 = 1.6
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

function collapseWave(u: number): number {
  if (u < 0.48) {
    return 1
  }
  if (u < 0.66) {
    const progress = (u - 0.48) / 0.18
    return 1 - easeInOutCubic(progress)
  }
  if (u < 0.76) {
    return 0
  }
  const progress = (u - 0.76) / 0.24
  return Math.min(1.06, easeOutBack(progress))
}

function rotateX(point: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return {
    x: point.x,
    y: point.y * c - point.z * s,
    z: point.y * s + point.z * c,
  }
}

function rotateY(point: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return {
    x: point.x * c + point.z * s,
    y: point.y,
    z: -point.x * s + point.z * c,
  }
}

function project3D(point: Vec3, fov: number): { px: number; py: number } {
  const scale = fov / (fov - point.z)
  return {
    px: point.x * scale,
    py: point.y * scale,
  }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

export function getSpinnerDotFill(colorIndex: number, tone: SpinnerTone): string {
  if (tone === 'accent') {
    return ACCENT_PALETTE[colorIndex % ACCENT_PALETTE.length]
  }
  return 'currentColor'
}

export function computeSpinnerDots(
  variant: AnimatedSpinnerVariant,
  timeSec: number,
): SpinnerDotFrame[] {
  const frames: SpinnerDotFrame[] = []

  if (variant === 'sphere') {
    const cycle = 3.6
    const u = ((timeSec + 0.5) % cycle) / cycle
    const breath = collapseWave(u)
    const radius = 13.5 * (0.14 + 0.86 * breath)
    const angleY = timeSec * 1.65 + (1 - breath) * 1.2
    const angleX = timeSec * 0.95 + 0.4

    for (let i = 0; i < SPHERE_POINTS.length; i++) {
      const point = SPHERE_POINTS[i]
      const rotated = rotateX(
        rotateY({ x: point.x * radius, y: point.y * radius, z: point.z * radius }, angleY),
        angleX,
      )
      const projected = project3D(rotated, 52)
      const depthNorm = clamp01((rotated.z + 14) / 28)

      frames.push({
        cx: round2(projected.px),
        cy: round2(projected.py),
        r: round2(1.9 + depthNorm * 2.1),
        opacity: round2(0.24 + depthNorm * 0.76),
        z: rotated.z,
        colorIndex: i,
      })
    }
  } else if (variant === 'helix') {
    const cycle = 3.8
    const u = ((timeSec + 0.25) % cycle) / cycle
    const radiusScale = collapseWave(u)
    const basePhase = timeSec * 2.1

    for (let i = 0; i < 6; i++) {
      const phase = basePhase + (i * Math.PI * 2) / 6
      const rotated = rotateY(
        {
          x: Math.sin(phase) * 14.5 * radiusScale,
          y: Math.sin(phase * 2) * 8.5 * radiusScale,
          z: Math.cos(phase) * 11 * radiusScale,
        },
        timeSec * 0.45,
      )
      const projected = project3D(rotated, 54)
      const depthNorm = clamp01((rotated.z + 12) / 24)

      frames.push({
        cx: round2(projected.px),
        cy: round2(projected.py),
        r: round2(2.1 + depthNorm * 1.9),
        opacity: round2(0.28 + depthNorm * 0.72),
        z: rotated.z,
        colorIndex: i,
      })
    }
  } else {
    const cycle = 2.2
    const u = ((timeSec + 0.1) % cycle) / cycle
    let radiusScale = 1
    let twist = 0

    if (u < 0.55) {
      radiusScale = 1
      twist = easeInOutCubic(u / 0.55) * Math.PI * 0.85
    } else if (u < 0.72) {
      const progress = (u - 0.55) / 0.17
      radiusScale = 1 - easeInOutCubic(progress) * 0.88
      twist = Math.PI * 0.85 + progress * 0.65
    } else {
      const progress = (u - 0.72) / 0.28
      radiusScale = 0.12 + easeOutBack(progress) * 0.88
      twist = Math.PI * 0.85 + 0.65 + easeInOutCubic(progress) * 0.6
    }

    const tiltX = 0.82 + Math.sin(timeSec * 1.4) * 0.25
    const tiltY = Math.cos(timeSec * 1.1) * 0.35
    const radius = 13.5 * radiusScale

    for (let i = 0; i < 6; i++) {
      const angle = twist + timeSec * 1.2 + (i * Math.PI * 2) / 6
      const rotated = rotateY(
        rotateX({ x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, z: 0 }, tiltX),
        tiltY,
      )
      const projected = project3D(rotated, 54)
      const depthNorm = clamp01((rotated.z + 13) / 26)

      frames.push({
        cx: round2(projected.px),
        cy: round2(projected.py),
        r: round2(2.2 + depthNorm * 1.5),
        opacity: round2(0.32 + depthNorm * 0.68),
        z: rotated.z,
        colorIndex: i,
      })
    }
  }

  frames.sort((a, b) => a.z - b.z)
  return frames
}
