import type { ChartCurve } from '@tanstack/charts'
import type { ChartConfig } from '@/shared/ui/chart'

export type DemoSeriesKey = 'generated' | 'exported'
export type DatasetPreset = 'q1' | 'q2' | 'custom'
export type ChannelKey = 'web' | 'api' | 'batch'
export type RadarTeamKey = 'core' | 'growth'

export interface ActivityPoint {
  id: string
  month: string
  series: DemoSeriesKey
  value: number
}

export interface DeptBarRow {
  id: string
  dept: string
  count: number
}

export interface DonutSlice {
  id: string
  label: string
  count: number
  color: string
}

export interface TopTemplateRow {
  id: string
  name: string
  runs: number
}

export interface StackedChannelRow {
  month: string
  channel: ChannelKey
  value: number
}

export interface ScatterRow {
  id: string
  label: string
  dept: string
  slides: number
  latencyMs: number
  runs: number
}

export interface HierarchyItemRow {
  id: string
  path: string
  group: string
  value: number
}

export interface TreeNodeRow {
  id: string
  parentId: string | null
  label: string
  runs: number
}

export interface SankeyNodeRow {
  id: string
  label: string
  stage: 'source' | 'pipeline' | 'output'
}

export interface SankeyLinkRow {
  source: string
  target: string
  value: number
}

export interface RadarRow {
  id: string
  metric: string
  team: RadarTeamKey
  score: number
}

export interface HeatmapRow {
  id: string
  day: string
  slot: string
  value: number
}

export interface ChartDataset {
  activity: readonly ActivityPoint[]
  depts: readonly DeptBarRow[]
  donut: readonly DonutSlice[]
  topTemplates: readonly TopTemplateRow[]
  stacked: readonly StackedChannelRow[]
  scatter: readonly ScatterRow[]
  hierarchy: readonly HierarchyItemRow[]
  tree: readonly TreeNodeRow[]
  sankeyLinks: readonly SankeyLinkRow[]
  radar: readonly RadarRow[]
  heatmap: readonly HeatmapRow[]
}

export const MONTHS = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн'] as const
export const SERIES_ORDER: readonly DemoSeriesKey[] = ['generated', 'exported']
export const CHANNEL_ORDER: readonly ChannelKey[] = ['web', 'api', 'batch']
export const RADAR_METRICS = [
  'Скорость',
  'Качество',
  'SLA',
  'Автомат.',
  'Дизайн',
  'Надёжн.',
] as const
export const RADAR_TEAMS: readonly RadarTeamKey[] = ['core', 'growth']
export const HEATMAP_DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const
export const HEATMAP_SLOTS = ['09:00', '12:00', '15:00', '18:00', '21:00'] as const
export const HEAT_BUCKETS = ['l1', 'l2', 'l3', 'l4', 'l5'] as const

export const horizontalBezierCurve: ChartCurve = {
  line(points) {
    if (points.length < 2) {
      return ''
    }
    const [x1, y1] = points[0]
    const [x2, y2] = points[points.length - 1]
    const mx = (x1 + x2) / 2
    return `M${x1},${y1}C${mx},${y1},${mx},${y2},${x2},${y2}`
  },
  area() {
    return ''
  },
}

export function getHeatBucket(value: number): (typeof HEAT_BUCKETS)[number] {
  if (value < 20) {
    return 'l1'
  }
  if (value < 40) {
    return 'l2'
  }
  if (value < 60) {
    return 'l3'
  }
  if (value < 80) {
    return 'l4'
  }
  return 'l5'
}

export function getSankeyStageColor(stage: SankeyNodeRow['stage']): string {
  if (stage === 'source') {
    return 'var(--chart-1)'
  }
  if (stage === 'pipeline') {
    return 'var(--chart-2)'
  }
  return 'var(--chart-3)'
}

export const CHART_ANIMATION = {
  duration: 780,
  easing: 'ease-in-out',
} as const

export const SERIES_COLORS: Record<DemoSeriesKey, string> = {
  generated: 'var(--chart-1)',
  exported: 'var(--chart-2)',
}

export const CHANNEL_COLORS: Record<ChannelKey, string> = {
  web: 'var(--chart-1)',
  api: 'var(--chart-2)',
  batch: 'var(--chart-4)',
}

export const ACTIVITY_CONFIG: ChartConfig = {
  generated: { label: 'Сгенерировано', color: SERIES_COLORS.generated },
  exported: { label: 'Экспортировано', color: SERIES_COLORS.exported },
}

export const DEPT_CONFIG: ChartConfig = {
  count: { label: 'Шаблонов', color: 'var(--chart-3)' },
}

export const DONUT_CONFIG: ChartConfig = {
  legal: { label: 'Legal', color: 'var(--chart-1)' },
  finance: { label: 'Finance', color: 'var(--chart-2)' },
  marketing: { label: 'Marketing', color: 'var(--chart-3)' },
  executive: { label: 'Executive', color: 'var(--chart-4)' },
}

export const TOP_CONFIG: ChartConfig = {
  runs: { label: 'Запусков', color: 'var(--chart-1)' },
}

export const STACKED_CONFIG: ChartConfig = {
  web: { label: 'Web', color: CHANNEL_COLORS.web },
  api: { label: 'API', color: CHANNEL_COLORS.api },
  batch: { label: 'Batch', color: CHANNEL_COLORS.batch },
}

export const SCATTER_CONFIG: ChartConfig = {
  Legal: { label: 'Legal', color: 'var(--chart-1)' },
  Finance: { label: 'Finance', color: 'var(--chart-2)' },
  Marketing: { label: 'Marketing', color: 'var(--chart-3)' },
}

export const HIERARCHY_CONFIG: ChartConfig = {
  Legal: { label: 'Legal', color: 'var(--chart-1)' },
  Finance: { label: 'Finance', color: 'var(--chart-2)' },
  Marketing: { label: 'Marketing', color: 'var(--chart-3)' },
  Executive: { label: 'Executive', color: 'var(--chart-4)' },
  Ops: { label: 'Ops', color: 'var(--chart-5)' },
}

export const SANKEY_STAGE_CONFIG: ChartConfig = {
  source: { label: 'Источник', color: 'var(--chart-1)' },
  pipeline: { label: 'Пайплайн', color: 'var(--chart-2)' },
  output: { label: 'Формат', color: 'var(--chart-3)' },
}

export const RADAR_CONFIG: ChartConfig = {
  core: { label: 'Core Team', color: 'var(--chart-1)' },
  growth: { label: 'Growth Team', color: 'var(--chart-2)' },
}

export const HEATMAP_CONFIG: ChartConfig = {
  l1: { label: 'Низкая', color: 'color-mix(in srgb, var(--chart-1) 16%, var(--muted))' },
  l2: { label: 'Ниже ср.', color: 'color-mix(in srgb, var(--chart-1) 36%, var(--muted))' },
  l3: { label: 'Средняя', color: 'color-mix(in srgb, var(--chart-1) 58%, var(--muted))' },
  l4: { label: 'Высокая', color: 'color-mix(in srgb, var(--chart-1) 80%, var(--muted))' },
  l5: { label: 'Пик', color: 'var(--chart-1)' },
}

export const SANKEY_NODES: readonly SankeyNodeRow[] = [
  { id: 'web', label: 'Web', stage: 'source' },
  { id: 'api', label: 'API', stage: 'source' },
  { id: 'batch', label: 'Batch', stage: 'source' },
  { id: 'ai', label: 'AI Draft', stage: 'pipeline' },
  { id: 'tpl', label: 'Template', stage: 'pipeline' },
  { id: 'pptx', label: 'PPTX', stage: 'output' },
  { id: 'pdf', label: 'PDF', stage: 'output' },
  { id: 'archive', label: 'Archive', stage: 'output' },
]
