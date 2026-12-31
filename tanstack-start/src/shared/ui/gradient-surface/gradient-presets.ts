export type GradientSurfaceMode = 'reeded' | 'frosted' | 'silk' | 'aurora' | 'prism'

export type GradientColorTuple = readonly [string, string, string, string, string]

export interface GradientConfig {
  colors: GradientColorTuple
  mode: GradientSurfaceMode
  grain: number
  glassIntensity: number
  ribCount: number
  speed: number
}

export interface GradientPreset extends GradientConfig {
  id: GradientPresetId
  name: string
  subtitle: string
  collection: 'editorial' | 'glass'
}

export const GRADIENT_SURFACE_MODES = ['reeded', 'frosted', 'silk', 'aurora', 'prism'] as const

export type GradientPresetId =
  | 'reeded-0540'
  | 'frosted-0700'
  | 'blue-crossing'
  | 'hot-silk'
  | 'solar-prism'
  | 'obsidian-rib'
  | 'velvet-dusk'
  | 'emerald-mist'
  | 'amber-horizon'
  | 'cobalt-glass'

export const GRADIENT_PRESETS: readonly GradientPreset[] = [
  {
    id: 'reeded-0540',
    name: 'Reeded',
    subtitle: '05:40',
    collection: 'glass',
    mode: 'reeded',
    colors: ['#05060F', '#0A3FA8', '#2BA8E0', '#FAD9CE', '#FF4A48'],
    grain: 0.14,
    glassIntensity: 0.78,
    ribCount: 38,
    speed: 0.35,
  },
  {
    id: 'frosted-0700',
    name: 'Frosted',
    subtitle: '07:00',
    collection: 'glass',
    mode: 'frosted',
    colors: ['#1B2C66', '#2F7FF0', '#A5DAFF', '#FFF0E2', '#FF9E78'],
    grain: 0.28,
    glassIntensity: 0.62,
    ribCount: 32,
    speed: 0.3,
  },
  {
    id: 'blue-crossing',
    name: 'Blue Crossing',
    subtitle: '01:15',
    collection: 'editorial',
    mode: 'aurora',
    colors: ['#0A0B0F', '#133495', '#1A42AC', '#4577D2', '#D7ECF4'],
    grain: 0.3,
    glassIntensity: 0.55,
    ribCount: 28,
    speed: 0.25,
  },
  {
    id: 'hot-silk',
    name: 'Hot Silk',
    subtitle: '22:40',
    collection: 'editorial',
    mode: 'silk',
    colors: ['#120023', '#7C0639', '#A61446', '#D8473F', '#F6AF56'],
    grain: 0.22,
    glassIntensity: 0.68,
    ribCount: 30,
    speed: 0.32,
  },
  {
    id: 'solar-prism',
    name: 'Solar Prism',
    subtitle: '18:20',
    collection: 'glass',
    mode: 'prism',
    colors: ['#0D1117', '#1E3A5F', '#3B82A6', '#E8C59E', '#F47B5B'],
    grain: 0.16,
    glassIntensity: 0.72,
    ribCount: 24,
    speed: 0.28,
  },
  {
    id: 'obsidian-rib',
    name: 'Obsidian Rib',
    subtitle: '00:05',
    collection: 'glass',
    mode: 'reeded',
    colors: ['#09090B', '#1F2937', '#4F6D7A', '#C0D6DF', '#F8FAFC'],
    grain: 0.18,
    glassIntensity: 0.82,
    ribCount: 44,
    speed: 0.22,
  },
  {
    id: 'velvet-dusk',
    name: 'Velvet Dusk',
    subtitle: '21:10',
    collection: 'editorial',
    mode: 'silk',
    colors: ['#12081F', '#3B185F', '#A12568', '#F2789F', '#FEE3EC'],
    grain: 0.24,
    glassIntensity: 0.65,
    ribCount: 30,
    speed: 0.3,
  },
  {
    id: 'emerald-mist',
    name: 'Emerald Mist',
    subtitle: '06:30',
    collection: 'glass',
    mode: 'frosted',
    colors: ['#04151F', '#0B3B3C', '#1E6F5C', '#74C69D', '#E9F5DB'],
    grain: 0.26,
    glassIntensity: 0.58,
    ribCount: 32,
    speed: 0.26,
  },
  {
    id: 'amber-horizon',
    name: 'Amber Horizon',
    subtitle: '19:45',
    collection: 'editorial',
    mode: 'aurora',
    colors: ['#140C08', '#4A2011', '#A33B17', '#E88D38', '#FFF1D6'],
    grain: 0.25,
    glassIntensity: 0.52,
    ribCount: 28,
    speed: 0.24,
  },
  {
    id: 'cobalt-glass',
    name: 'Cobalt Glass',
    subtitle: '09:15',
    collection: 'glass',
    mode: 'prism',
    colors: ['#040B1A', '#0E2A66', '#2463EB', '#93C5FD', '#EFF6FF'],
    grain: 0.15,
    glassIntensity: 0.74,
    ribCount: 28,
    speed: 0.3,
  },
] as const

export const DEFAULT_GRADIENT_PRESET_ID: GradientPresetId = 'reeded-0540'

export function getGradientPreset(id: GradientPresetId): GradientPreset {
  return GRADIENT_PRESETS.find((preset) => preset.id === id) ?? GRADIENT_PRESETS[0]
}

const HEX_COLOR_RE = /^#?([0-9a-fA-F]{6})$/

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_RE.test(value.trim())
}

export function normalizeHexColor(value: string, fallback = '#000000'): string {
  const match = HEX_COLOR_RE.exec(value.trim())
  if (!match) {
    return fallback.toUpperCase()
  }
  return `#${match[1].toUpperCase()}`
}

export function hexToRgb01(hex: string): [number, number, number] {
  const normalized = normalizeHexColor(hex)
  const r = Number.parseInt(normalized.slice(1, 3), 16) / 255
  const g = Number.parseInt(normalized.slice(3, 5), 16) / 255
  const b = Number.parseInt(normalized.slice(5, 7), 16) / 255
  return [r, g, b]
}

export function getContrastTextTone(hex: string): 'light' | 'dark' {
  const [r, g, b] = hexToRgb01(hex)
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luminance > 0.56 ? 'dark' : 'light'
}
