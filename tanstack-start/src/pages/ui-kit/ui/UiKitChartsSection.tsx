import { useMemo, useRef, useState } from 'react'
import {
  areaY,
  barX,
  barY,
  cell,
  defineChart,
  dot,
  lineY,
  link,
  rect,
  stackRowsY,
  text,
  type ChartCurve,
} from '@tanstack/charts'
import { crosshair } from '@tanstack/charts/crosshair'
import { sunburst } from '@tanstack/charts/hierarchy/sunburst'
import { treeLayout } from '@tanstack/charts/hierarchy/tree'
import { treemap } from '@tanstack/charts/hierarchy/treemap'
import { sankeyDiagram } from '@tanstack/charts/network/sankey'
import {
  angleGrid,
  pie,
  polar,
  radialArc,
  radialArea,
  radialDot,
  radialGrid,
  radialLine,
} from '@tanstack/charts/polar'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { scaleOrdinal } from '@tanstack/charts/scales/ordinal'
import { scalePoint } from '@tanstack/charts/scales/point'
import { tooltip } from '@tanstack/charts/tooltip'
import { portal } from '@tanstack/charts/tooltip/portal'
import { ShuffleIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { Button } from '@/shared/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import {
  CHART_TOOLTIP_CLASS,
  ChartContainer,
  ChartLegend,
  monotoneXCurve,
  TanStackChart,
  type ChartConfig,
} from '@/shared/ui/chart'

type DemoSeriesKey = 'generated' | 'exported'
type DatasetPreset = 'q1' | 'q2' | 'custom'
type ChannelKey = 'web' | 'api' | 'batch'

interface ActivityPoint {
  id: string
  month: string
  series: DemoSeriesKey
  value: number
}

interface DeptBarRow {
  id: string
  dept: string
  count: number
}

interface DonutSlice {
  id: string
  label: string
  count: number
  color: string
}

interface TopTemplateRow {
  id: string
  name: string
  runs: number
}

interface StackedChannelRow {
  month: string
  channel: ChannelKey
  value: number
}

interface ScatterRow {
  id: string
  label: string
  dept: string
  slides: number
  latencyMs: number
  runs: number
}

interface HierarchyItemRow {
  id: string
  path: string
  group: string
  value: number
}

interface TreeNodeRow {
  id: string
  parentId: string | null
  label: string
  runs: number
}

interface SankeyNodeRow {
  id: string
  label: string
  stage: 'source' | 'pipeline' | 'output'
}

interface SankeyLinkRow {
  source: string
  target: string
  value: number
}

type RadarTeamKey = 'core' | 'growth'

interface RadarRow {
  id: string
  metric: string
  team: RadarTeamKey
  score: number
}

interface HeatmapRow {
  id: string
  day: string
  slot: string
  value: number
}

const MONTHS = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн'] as const
const SERIES_ORDER: readonly DemoSeriesKey[] = ['generated', 'exported']
const CHANNEL_ORDER: readonly ChannelKey[] = ['web', 'api', 'batch']
const RADAR_METRICS = ['Скорость', 'Качество', 'SLA', 'Автомат.', 'Дизайн', 'Надёжн.'] as const
const RADAR_TEAMS: readonly RadarTeamKey[] = ['core', 'growth']
const HEATMAP_DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const
const HEATMAP_SLOTS = ['09:00', '12:00', '15:00', '18:00', '21:00'] as const
const HEAT_BUCKETS = ['l1', 'l2', 'l3', 'l4', 'l5'] as const

const horizontalBezierCurve: ChartCurve = {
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

function getHeatBucket(value: number): (typeof HEAT_BUCKETS)[number] {
  if (value < 20) return 'l1'
  if (value < 40) return 'l2'
  if (value < 60) return 'l3'
  if (value < 80) return 'l4'
  return 'l5'
}

const CHART_ANIMATION = {
  duration: 780,
  easing: 'ease-in-out',
} as const

const SERIES_COLORS: Record<DemoSeriesKey, string> = {
  generated: 'var(--chart-1)',
  exported: 'var(--chart-2)',
}

const CHANNEL_COLORS: Record<ChannelKey, string> = {
  web: 'var(--chart-1)',
  api: 'var(--chart-2)',
  batch: 'var(--chart-4)',
}

const ACTIVITY_CONFIG: ChartConfig = {
  generated: { label: 'Сгенерировано', color: SERIES_COLORS.generated },
  exported: { label: 'Экспортировано', color: SERIES_COLORS.exported },
}

const DEPT_CONFIG: ChartConfig = {
  count: { label: 'Шаблонов', color: 'var(--chart-3)' },
}

const DONUT_CONFIG: ChartConfig = {
  legal: { label: 'Legal', color: 'var(--chart-1)' },
  finance: { label: 'Finance', color: 'var(--chart-2)' },
  marketing: { label: 'Marketing', color: 'var(--chart-3)' },
  executive: { label: 'Executive', color: 'var(--chart-4)' },
}

const TOP_CONFIG: ChartConfig = {
  runs: { label: 'Запусков', color: 'var(--chart-1)' },
}

const STACKED_CONFIG: ChartConfig = {
  web: { label: 'Web', color: CHANNEL_COLORS.web },
  api: { label: 'API', color: CHANNEL_COLORS.api },
  batch: { label: 'Batch', color: CHANNEL_COLORS.batch },
}

const SCATTER_CONFIG: ChartConfig = {
  Legal: { label: 'Legal', color: 'var(--chart-1)' },
  Finance: { label: 'Finance', color: 'var(--chart-2)' },
  Marketing: { label: 'Marketing', color: 'var(--chart-3)' },
}

const HIERARCHY_CONFIG: ChartConfig = {
  Legal: { label: 'Legal', color: 'var(--chart-1)' },
  Finance: { label: 'Finance', color: 'var(--chart-2)' },
  Marketing: { label: 'Marketing', color: 'var(--chart-3)' },
  Executive: { label: 'Executive', color: 'var(--chart-4)' },
  Ops: { label: 'Ops', color: 'var(--chart-5)' },
}

const SANKEY_STAGE_CONFIG: ChartConfig = {
  source: { label: 'Источник', color: 'var(--chart-1)' },
  pipeline: { label: 'Пайплайн', color: 'var(--chart-2)' },
  output: { label: 'Формат', color: 'var(--chart-3)' },
}

const RADAR_CONFIG: ChartConfig = {
  core: { label: 'Core Team', color: 'var(--chart-1)' },
  growth: { label: 'Growth Team', color: 'var(--chart-2)' },
}

const HEATMAP_CONFIG: ChartConfig = {
  l1: { label: 'Низкая', color: 'color-mix(in srgb, var(--chart-1) 16%, var(--muted))' },
  l2: { label: 'Ниже ср.', color: 'color-mix(in srgb, var(--chart-1) 36%, var(--muted))' },
  l3: { label: 'Средняя', color: 'color-mix(in srgb, var(--chart-1) 58%, var(--muted))' },
  l4: { label: 'Высокая', color: 'color-mix(in srgb, var(--chart-1) 80%, var(--muted))' },
  l5: { label: 'Пик', color: 'var(--chart-1)' },
}

const SANKEY_NODES: readonly SankeyNodeRow[] = [
  { id: 'web', label: 'Web', stage: 'source' },
  { id: 'api', label: 'API', stage: 'source' },
  { id: 'batch', label: 'Batch', stage: 'source' },
  { id: 'ai', label: 'AI Draft', stage: 'pipeline' },
  { id: 'tpl', label: 'Template', stage: 'pipeline' },
  { id: 'pptx', label: 'PPTX', stage: 'output' },
  { id: 'pdf', label: 'PDF', stage: 'output' },
  { id: 'archive', label: 'Archive', stage: 'output' },
]

interface ChartDataset {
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

const PRESET_Q1: ChartDataset = {
  activity: [
    { id: 'g-0', month: 'Янв', series: 'generated', value: 42 },
    { id: 'g-1', month: 'Фев', series: 'generated', value: 68 },
    { id: 'g-2', month: 'Мар', series: 'generated', value: 54 },
    { id: 'g-3', month: 'Апр', series: 'generated', value: 86 },
    { id: 'g-4', month: 'Май', series: 'generated', value: 78 },
    { id: 'g-5', month: 'Июн', series: 'generated', value: 104 },
    { id: 'e-0', month: 'Янв', series: 'exported', value: 28 },
    { id: 'e-1', month: 'Фев', series: 'exported', value: 49 },
    { id: 'e-2', month: 'Мар', series: 'exported', value: 41 },
    { id: 'e-3', month: 'Апр', series: 'exported', value: 64 },
    { id: 'e-4', month: 'Май', series: 'exported', value: 59 },
    { id: 'e-5', month: 'Июн', series: 'exported', value: 82 },
  ],
  depts: [
    { id: 'legal', dept: 'Legal', count: 38 },
    { id: 'finance', dept: 'Finance', count: 52 },
    { id: 'marketing', dept: 'Marketing', count: 29 },
    { id: 'executive', dept: 'Executive', count: 44 },
    { id: 'ops', dept: 'Ops', count: 21 },
  ],
  donut: [
    { id: 'legal', label: 'Legal', count: 46, color: 'var(--chart-1)' },
    { id: 'finance', label: 'Finance', count: 34, color: 'var(--chart-2)' },
    { id: 'marketing', label: 'Marketing', count: 24, color: 'var(--chart-3)' },
    { id: 'executive', label: 'Executive', count: 16, color: 'var(--chart-4)' },
  ],
  topTemplates: [
    { id: 't1', name: 'NDA Standard Kit', runs: 148 },
    { id: 't2', name: 'Quarterly Board Pack', runs: 124 },
    { id: 't3', name: 'Compliance Brief', runs: 96 },
    { id: 't4', name: 'Product Launch Deck', runs: 72 },
  ],
  stacked: [
    { month: 'Янв', channel: 'web', value: 24 },
    { month: 'Янв', channel: 'api', value: 14 },
    { month: 'Янв', channel: 'batch', value: 8 },
    { month: 'Фев', channel: 'web', value: 36 },
    { month: 'Фев', channel: 'api', value: 22 },
    { month: 'Фев', channel: 'batch', value: 12 },
    { month: 'Мар', channel: 'web', value: 30 },
    { month: 'Мар', channel: 'api', value: 18 },
    { month: 'Мар', channel: 'batch', value: 10 },
    { month: 'Апр', channel: 'web', value: 44 },
    { month: 'Апр', channel: 'api', value: 28 },
    { month: 'Апр', channel: 'batch', value: 16 },
  ],
  scatter: [
    { id: 's1', label: 'NDA Kit', dept: 'Legal', slides: 12, latencyMs: 420, runs: 80 },
    { id: 's2', label: 'Compliance', dept: 'Legal', slides: 24, latencyMs: 680, runs: 54 },
    { id: 's3', label: 'Q4 Board', dept: 'Finance', slides: 32, latencyMs: 910, runs: 110 },
    { id: 's4', label: 'Budget Plan', dept: 'Finance', slides: 18, latencyMs: 530, runs: 64 },
    { id: 's5', label: 'Launch Deck', dept: 'Marketing', slides: 28, latencyMs: 790, runs: 95 },
    { id: 's6', label: 'Brand Book', dept: 'Marketing', slides: 40, latencyMs: 1120, runs: 42 },
  ],
  hierarchy: [
    { id: 'h1', path: 'Legal/NDA Kit', group: 'Legal', value: 42 },
    { id: 'h2', path: 'Legal/Compliance', group: 'Legal', value: 28 },
    { id: 'h3', path: 'Finance/Q4 Board', group: 'Finance', value: 38 },
    { id: 'h4', path: 'Finance/Budget', group: 'Finance', value: 24 },
    { id: 'h5', path: 'Marketing/Launch', group: 'Marketing', value: 34 },
    { id: 'h6', path: 'Marketing/Brand', group: 'Marketing', value: 19 },
    { id: 'h7', path: 'Executive/Strategy', group: 'Executive', value: 26 },
    { id: 'h8', path: 'Ops/Runbooks', group: 'Ops', value: 18 },
  ],
  tree: [
    { id: 'root', parentId: null, label: 'Platform', runs: 240 },
    { id: 'ingest', parentId: 'root', label: 'Ingest', runs: 130 },
    { id: 'engine', parentId: 'root', label: 'Engine', runs: 195 },
    { id: 'export', parentId: 'root', label: 'Export', runs: 165 },
    { id: 'web', parentId: 'ingest', label: 'Web UI', runs: 78 },
    { id: 'api', parentId: 'ingest', label: 'REST API', runs: 52 },
    { id: 'ai', parentId: 'engine', label: 'AI Draft', runs: 112 },
    { id: 'layout', parentId: 'engine', label: 'Layout', runs: 83 },
    { id: 'pptx', parentId: 'export', label: 'PPTX', runs: 104 },
    { id: 'pdf', parentId: 'export', label: 'PDF', runs: 61 },
  ],
  sankeyLinks: [
    { source: 'web', target: 'ai', value: 34 },
    { source: 'web', target: 'tpl', value: 24 },
    { source: 'api', target: 'ai', value: 22 },
    { source: 'api', target: 'tpl', value: 18 },
    { source: 'batch', target: 'tpl', value: 20 },
    { source: 'ai', target: 'pptx', value: 36 },
    { source: 'ai', target: 'pdf', value: 20 },
    { source: 'tpl', target: 'pptx', value: 28 },
    { source: 'tpl', target: 'pdf', value: 22 },
    { source: 'tpl', target: 'archive', value: 12 },
  ],
  radar: [
    { id: 'rc-0', metric: 'Скорость', team: 'core', score: 86 },
    { id: 'rc-1', metric: 'Качество', team: 'core', score: 92 },
    { id: 'rc-2', metric: 'SLA', team: 'core', score: 95 },
    { id: 'rc-3', metric: 'Автомат.', team: 'core', score: 78 },
    { id: 'rc-4', metric: 'Дизайн', team: 'core', score: 81 },
    { id: 'rc-5', metric: 'Надёжн.', team: 'core', score: 94 },
    { id: 'rg-0', metric: 'Скорость', team: 'growth', score: 94 },
    { id: 'rg-1', metric: 'Качество', team: 'growth', score: 76 },
    { id: 'rg-2', metric: 'SLA', team: 'growth', score: 72 },
    { id: 'rg-3', metric: 'Автомат.', team: 'growth', score: 88 },
    { id: 'rg-4', metric: 'Дизайн', team: 'growth', score: 93 },
    { id: 'rg-5', metric: 'Надёжн.', team: 'growth', score: 74 },
  ],
  heatmap: [
    { id: 'hm-0-0', day: 'Пн', slot: '09:00', value: 32 },
    { id: 'hm-0-1', day: 'Пн', slot: '12:00', value: 68 },
    { id: 'hm-0-2', day: 'Пн', slot: '15:00', value: 84 },
    { id: 'hm-0-3', day: 'Пн', slot: '18:00', value: 52 },
    { id: 'hm-0-4', day: 'Пн', slot: '21:00', value: 18 },
    { id: 'hm-1-0', day: 'Вт', slot: '09:00', value: 44 },
    { id: 'hm-1-1', day: 'Вт', slot: '12:00', value: 88 },
    { id: 'hm-1-2', day: 'Вт', slot: '15:00', value: 92 },
    { id: 'hm-1-3', day: 'Вт', slot: '18:00', value: 64 },
    { id: 'hm-1-4', day: 'Вт', slot: '21:00', value: 24 },
    { id: 'hm-2-0', day: 'Ср', slot: '09:00', value: 54 },
    { id: 'hm-2-1', day: 'Ср', slot: '12:00', value: 96 },
    { id: 'hm-2-2', day: 'Ср', slot: '15:00', value: 78 },
    { id: 'hm-2-3', day: 'Ср', slot: '18:00', value: 58 },
    { id: 'hm-2-4', day: 'Ср', slot: '21:00', value: 29 },
    { id: 'hm-3-0', day: 'Чт', slot: '09:00', value: 41 },
    { id: 'hm-3-1', day: 'Чт', slot: '12:00', value: 74 },
    { id: 'hm-3-2', day: 'Чт', slot: '15:00', value: 86 },
    { id: 'hm-3-3', day: 'Чт', slot: '18:00', value: 49 },
    { id: 'hm-3-4', day: 'Чт', slot: '21:00', value: 22 },
    { id: 'hm-4-0', day: 'Пт', slot: '09:00', value: 36 },
    { id: 'hm-4-1', day: 'Пт', slot: '12:00', value: 62 },
    { id: 'hm-4-2', day: 'Пт', slot: '15:00', value: 71 },
    { id: 'hm-4-3', day: 'Пт', slot: '18:00', value: 34 },
    { id: 'hm-4-4', day: 'Пт', slot: '21:00', value: 14 },
    { id: 'hm-5-0', day: 'Сб', slot: '09:00', value: 12 },
    { id: 'hm-5-1', day: 'Сб', slot: '12:00', value: 28 },
    { id: 'hm-5-2', day: 'Сб', slot: '15:00', value: 31 },
    { id: 'hm-5-3', day: 'Сб', slot: '18:00', value: 19 },
    { id: 'hm-5-4', day: 'Сб', slot: '21:00', value: 11 },
    { id: 'hm-6-0', day: 'Вс', slot: '09:00', value: 9 },
    { id: 'hm-6-1', day: 'Вс', slot: '12:00', value: 18 },
    { id: 'hm-6-2', day: 'Вс', slot: '15:00', value: 25 },
    { id: 'hm-6-3', day: 'Вс', slot: '18:00', value: 21 },
    { id: 'hm-6-4', day: 'Вс', slot: '21:00', value: 15 },
  ],
}

const PRESET_Q2: ChartDataset = {
  activity: [
    { id: 'g-0', month: 'Янв', series: 'generated', value: 64 },
    { id: 'g-1', month: 'Фев', series: 'generated', value: 52 },
    { id: 'g-2', month: 'Мар', series: 'generated', value: 94 },
    { id: 'g-3', month: 'Апр', series: 'generated', value: 72 },
    { id: 'g-4', month: 'Май', series: 'generated', value: 118 },
    { id: 'g-5', month: 'Июн', series: 'generated', value: 96 },
    { id: 'e-0', month: 'Янв', series: 'exported', value: 45 },
    { id: 'e-1', month: 'Фев', series: 'exported', value: 38 },
    { id: 'e-2', month: 'Мар', series: 'exported', value: 74 },
    { id: 'e-3', month: 'Апр', series: 'exported', value: 56 },
    { id: 'e-4', month: 'Май', series: 'exported', value: 92 },
    { id: 'e-5', month: 'Июн', series: 'exported', value: 79 },
  ],
  depts: [
    { id: 'legal', dept: 'Legal', count: 58 },
    { id: 'finance', dept: 'Finance', count: 34 },
    { id: 'marketing', dept: 'Marketing', count: 62 },
    { id: 'executive', dept: 'Executive', count: 28 },
    { id: 'ops', dept: 'Ops', count: 47 },
  ],
  donut: [
    { id: 'legal', label: 'Legal', count: 28, color: 'var(--chart-1)' },
    { id: 'finance', label: 'Finance', count: 52, color: 'var(--chart-2)' },
    { id: 'marketing', label: 'Marketing', count: 41, color: 'var(--chart-3)' },
    { id: 'executive', label: 'Executive', count: 29, color: 'var(--chart-4)' },
  ],
  topTemplates: [
    { id: 't1', name: 'NDA Standard Kit', runs: 98 },
    { id: 't2', name: 'Quarterly Board Pack', runs: 176 },
    { id: 't3', name: 'Compliance Brief', runs: 142 },
    { id: 't4', name: 'Product Launch Deck', runs: 115 },
  ],
  stacked: [
    { month: 'Янв', channel: 'web', value: 32 },
    { month: 'Янв', channel: 'api', value: 26 },
    { month: 'Янв', channel: 'batch', value: 14 },
    { month: 'Фев', channel: 'web', value: 22 },
    { month: 'Фев', channel: 'api', value: 31 },
    { month: 'Фев', channel: 'batch', value: 18 },
    { month: 'Мар', channel: 'web', value: 48 },
    { month: 'Мар', channel: 'api', value: 24 },
    { month: 'Мар', channel: 'batch', value: 20 },
    { month: 'Апр', channel: 'web', value: 35 },
    { month: 'Апр', channel: 'api', value: 38 },
    { month: 'Апр', channel: 'batch', value: 24 },
  ],
  scatter: [
    { id: 's1', label: 'NDA Kit', dept: 'Legal', slides: 16, latencyMs: 360, runs: 120 },
    { id: 's2', label: 'Compliance', dept: 'Legal', slides: 30, latencyMs: 820, runs: 75 },
    { id: 's3', label: 'Q4 Board', dept: 'Finance', slides: 22, latencyMs: 590, runs: 90 },
    { id: 's4', label: 'Budget Plan', dept: 'Finance', slides: 36, latencyMs: 1020, runs: 130 },
    { id: 's5', label: 'Launch Deck', dept: 'Marketing', slides: 14, latencyMs: 410, runs: 60 },
    { id: 's6', label: 'Brand Book', dept: 'Marketing', slides: 44, latencyMs: 960, runs: 105 },
  ],
  hierarchy: [
    { id: 'h1', path: 'Legal/NDA Kit', group: 'Legal', value: 28 },
    { id: 'h2', path: 'Legal/Compliance', group: 'Legal', value: 36 },
    { id: 'h3', path: 'Finance/Q4 Board', group: 'Finance', value: 52 },
    { id: 'h4', path: 'Finance/Budget', group: 'Finance', value: 31 },
    { id: 'h5', path: 'Marketing/Launch', group: 'Marketing', value: 48 },
    { id: 'h6', path: 'Marketing/Brand', group: 'Marketing', value: 29 },
    { id: 'h7', path: 'Executive/Strategy', group: 'Executive', value: 34 },
    { id: 'h8', path: 'Ops/Runbooks', group: 'Ops', value: 26 },
  ],
  tree: [
    { id: 'root', parentId: null, label: 'Platform', runs: 310 },
    { id: 'ingest', parentId: 'root', label: 'Ingest', runs: 175 },
    { id: 'engine', parentId: 'root', label: 'Engine', runs: 250 },
    { id: 'export', parentId: 'root', label: 'Export', runs: 220 },
    { id: 'web', parentId: 'ingest', label: 'Web UI', runs: 94 },
    { id: 'api', parentId: 'ingest', label: 'REST API', runs: 81 },
    { id: 'ai', parentId: 'engine', label: 'AI Draft', runs: 158 },
    { id: 'layout', parentId: 'engine', label: 'Layout', runs: 92 },
    { id: 'pptx', parentId: 'export', label: 'PPTX', runs: 132 },
    { id: 'pdf', parentId: 'export', label: 'PDF', runs: 88 },
  ],
  sankeyLinks: [
    { source: 'web', target: 'ai', value: 42 },
    { source: 'web', target: 'tpl', value: 18 },
    { source: 'api', target: 'ai', value: 36 },
    { source: 'api', target: 'tpl', value: 24 },
    { source: 'batch', target: 'tpl', value: 28 },
    { source: 'ai', target: 'pptx', value: 48 },
    { source: 'ai', target: 'pdf', value: 30 },
    { source: 'tpl', target: 'pptx', value: 26 },
    { source: 'tpl', target: 'pdf', value: 24 },
    { source: 'tpl', target: 'archive', value: 20 },
  ],
  radar: [
    { id: 'rc-0', metric: 'Скорость', team: 'core', score: 92 },
    { id: 'rc-1', metric: 'Качество', team: 'core', score: 88 },
    { id: 'rc-2', metric: 'SLA', team: 'core', score: 97 },
    { id: 'rc-3', metric: 'Автомат.', team: 'core', score: 90 },
    { id: 'rc-4', metric: 'Дизайн', team: 'core', score: 84 },
    { id: 'rc-5', metric: 'Надёжн.', team: 'core', score: 96 },
    { id: 'rg-0', metric: 'Скорость', team: 'growth', score: 85 },
    { id: 'rg-1', metric: 'Качество', team: 'growth', score: 89 },
    { id: 'rg-2', metric: 'SLA', team: 'growth', score: 82 },
    { id: 'rg-3', metric: 'Автомат.', team: 'growth', score: 94 },
    { id: 'rg-4', metric: 'Дизайн', team: 'growth', score: 96 },
    { id: 'rg-5', metric: 'Надёжн.', team: 'growth', score: 86 },
  ],
  heatmap: [
    { id: 'hm-0-0', day: 'Пн', slot: '09:00', value: 48 },
    { id: 'hm-0-1', day: 'Пн', slot: '12:00', value: 82 },
    { id: 'hm-0-2', day: 'Пн', slot: '15:00', value: 64 },
    { id: 'hm-0-3', day: 'Пн', slot: '18:00', value: 72 },
    { id: 'hm-0-4', day: 'Пн', slot: '21:00', value: 34 },
    { id: 'hm-1-0', day: 'Вт', slot: '09:00', value: 62 },
    { id: 'hm-1-1', day: 'Вт', slot: '12:00', value: 94 },
    { id: 'hm-1-2', day: 'Вт', slot: '15:00', value: 81 },
    { id: 'hm-1-3', day: 'Вт', slot: '18:00', value: 58 },
    { id: 'hm-1-4', day: 'Вт', slot: '21:00', value: 28 },
    { id: 'hm-2-0', day: 'Ср', slot: '09:00', value: 38 },
    { id: 'hm-2-1', day: 'Ср', slot: '12:00', value: 76 },
    { id: 'hm-2-2', day: 'Ср', slot: '15:00', value: 95 },
    { id: 'hm-2-3', day: 'Ср', slot: '18:00', value: 84 },
    { id: 'hm-2-4', day: 'Ср', slot: '21:00', value: 42 },
    { id: 'hm-3-0', day: 'Чт', slot: '09:00', value: 52 },
    { id: 'hm-3-1', day: 'Чт', slot: '12:00', value: 88 },
    { id: 'hm-3-2', day: 'Чт', slot: '15:00', value: 91 },
    { id: 'hm-3-3', day: 'Чт', slot: '18:00', value: 66 },
    { id: 'hm-3-4', day: 'Чт', slot: '21:00', value: 31 },
    { id: 'hm-4-0', day: 'Пт', slot: '09:00', value: 45 },
    { id: 'hm-4-1', day: 'Пт', slot: '12:00', value: 79 },
    { id: 'hm-4-2', day: 'Пт', slot: '15:00', value: 58 },
    { id: 'hm-4-3', day: 'Пт', slot: '18:00', value: 41 },
    { id: 'hm-4-4', day: 'Пт', slot: '21:00', value: 19 },
    { id: 'hm-5-0', day: 'Сб', slot: '09:00', value: 21 },
    { id: 'hm-5-1', day: 'Сб', slot: '12:00', value: 36 },
    { id: 'hm-5-2', day: 'Сб', slot: '15:00', value: 44 },
    { id: 'hm-5-3', day: 'Сб', slot: '18:00', value: 29 },
    { id: 'hm-5-4', day: 'Сб', slot: '21:00', value: 16 },
    { id: 'hm-6-0', day: 'Вс', slot: '09:00', value: 14 },
    { id: 'hm-6-1', day: 'Вс', slot: '12:00', value: 26 },
    { id: 'hm-6-2', day: 'Вс', slot: '15:00', value: 34 },
    { id: 'hm-6-3', day: 'Вс', slot: '18:00', value: 27 },
    { id: 'hm-6-4', day: 'Вс', slot: '21:00', value: 22 },
  ],
}

function randomizeDataset(base: ChartDataset): ChartDataset {
  const rand = (min: number, max: number) => Math.round(min + Math.random() * (max - min))
  return {
    activity: base.activity.map((row) => ({
      ...row,
      value: row.series === 'generated' ? rand(35, 120) : rand(20, 90),
    })),
    depts: base.depts.map((row) => ({ ...row, count: rand(15, 70) })),
    donut: base.donut.map((row) => ({ ...row, count: rand(12, 65) })),
    topTemplates: base.topTemplates.map((row) => ({ ...row, runs: rand(50, 190) })),
    stacked: base.stacked.map((row) => ({ ...row, value: rand(8, 52) })),
    scatter: base.scatter.map((row) => ({
      ...row,
      slides: rand(8, 46),
      latencyMs: rand(280, 1180),
      runs: rand(35, 130),
    })),
    hierarchy: base.hierarchy.map((row) => ({ ...row, value: rand(14, 62) })),
    tree: base.tree.map((row) => ({ ...row, runs: rand(45, 290) })),
    sankeyLinks: (() => {
      const webAi = rand(18, 48)
      const webTpl = rand(12, 34)
      const apiAi = rand(14, 42)
      const apiTpl = rand(12, 32)
      const batchTpl = rand(12, 34)
      const aiTotal = webAi + apiAi
      const tplTotal = webTpl + apiTpl + batchTpl
      const aiPptx = Math.round(aiTotal * (0.5 + Math.random() * 0.2))
      const aiPdf = Math.max(6, aiTotal - aiPptx)
      const tplPptx = Math.round(tplTotal * (0.35 + Math.random() * 0.2))
      const tplPdf = Math.round(tplTotal * 0.35)
      const tplArchive = Math.max(6, tplTotal - tplPptx - tplPdf)
      return [
        { source: 'web', target: 'ai', value: webAi },
        { source: 'web', target: 'tpl', value: webTpl },
        { source: 'api', target: 'ai', value: apiAi },
        { source: 'api', target: 'tpl', value: apiTpl },
        { source: 'batch', target: 'tpl', value: batchTpl },
        { source: 'ai', target: 'pptx', value: aiPptx },
        { source: 'ai', target: 'pdf', value: aiPdf },
        { source: 'tpl', target: 'pptx', value: tplPptx },
        { source: 'tpl', target: 'pdf', value: tplPdf },
        { source: 'tpl', target: 'archive', value: tplArchive },
      ]
    })(),
    radar: base.radar.map((row) => ({ ...row, score: rand(55, 98) })),
    heatmap: base.heatmap.map((row) => ({ ...row, value: rand(8, 98) })),
  }
}

export function UiKitChartsSection() {
  const content = useIntlayer('ui-kit-page')
  const [preset, setPreset] = useState<DatasetPreset>('q1')
  const [dataset, setDataset] = useState<ChartDataset>(PRESET_Q1)
  const [activeSeries, setActiveSeries] = useState<ReadonlySet<DemoSeriesKey>>(
    () => new Set<DemoSeriesKey>(['generated', 'exported']),
  )
  const [activeRadarTeams, setActiveRadarTeams] = useState<ReadonlySet<RadarTeamKey>>(
    () => new Set<RadarTeamKey>(['core', 'growth']),
  )

  const previousSeries = useRef(activeSeries)

  const toggleRadarTeam = (key: string) => {
    if (key !== 'core' && key !== 'growth') {
      return
    }
    setActiveRadarTeams((prev) => {
      const next = new Set(prev)
      if (next.has(key)) {
        if (next.size > 1) {
          next.delete(key)
        }
      } else {
        next.add(key)
      }
      return next
    })
  }

  const toggleSeries = (key: string) => {
    if (key !== 'generated' && key !== 'exported') {
      return
    }
    setActiveSeries((prev) => {
      const next = new Set(prev)
      if (next.has(key)) {
        if (next.size > 1) {
          next.delete(key)
        }
      } else {
        next.add(key)
      }
      return next
    })
  }

  // 1. Area + Line
  const areaDefinition = useMemo(() => {
    const orderedActive = SERIES_ORDER.filter((series) => activeSeries.has(series))
    const visibleRows = dataset.activity.filter((row) => activeSeries.has(row.series))

    const areaMarks = orderedActive.map((series) =>
      areaY(
        visibleRows.filter((row) => row.series === series),
        {
          id: `uikit-area-${series}`,
          x: 'month',
          y1: 0,
          y2: 'value',
          fill: `url(#uikit-chart-grad-${series})`,
          curve: monotoneXCurve,
        },
      ),
    )

    const lineMark = lineY(visibleRows, {
      id: 'uikit-activity-lines',
      x: 'month',
      y: 'value',
      z: 'series',
      color: 'series',
      strokeWidth: 2,
      curve: monotoneXCurve,
    })

    return defineChart({
      marks: [...areaMarks, lineMark, crosshair({ x: true, y: false })],
      scales: {
        x: { scale: () => scalePoint<string>().domain(MONTHS).padding(0.18) },
        y: { scale: () => scaleLinear().domain([0, 130]), grid: true },
      },
      color: {
        scale: () =>
          scaleOrdinal<string, string>()
            .domain([...SERIES_ORDER])
            .range(SERIES_ORDER.map((series) => SERIES_COLORS[series])),
      },
      gradients: SERIES_ORDER.map((series) => ({
        id: `uikit-chart-grad-${series}`,
        x1: 0,
        y1: 0,
        x2: 0,
        y2: 1,
        stops: [
          { offset: 0, color: SERIES_COLORS[series], opacity: 0.28 },
          { offset: 1, color: SERIES_COLORS[series], opacity: 0.02 },
        ],
      })),
      clip: true,
      focus: 'group-x',
      maxFocusDistance: Number.POSITIVE_INFINITY,
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        anchor: 'group-center',
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points, context) => {
          const seen = new Map<DemoSeriesKey, { value: number; color: string; active: boolean }>()
          for (const point of points) {
            const series = point.datum.series
            const existing = seen.get(series)
            const isPrimary = context.primaryPoint?.key === point.key
            if (!existing || isPrimary) {
              seen.set(series, {
                value: point.datum.value,
                color: SERIES_COLORS[series],
                active: isPrimary,
              })
            }
          }
          return {
            title: String(points[0]?.datum.month ?? ''),
            rows: orderedActive
              .filter((series) => seen.has(series))
              .map((series) => {
                const entry = seen.get(series)!
                return {
                  label: series,
                  value: String(entry.value),
                  color: entry.color,
                  active: entry.active,
                }
              }),
          }
        },
      },
    })
  }, [activeSeries, dataset.activity])

  // 2. Vertical Bar
  const barDefinition = useMemo(() => {
    return defineChart({
      marks: [
        barY(dataset.depts, {
          id: 'uikit-dept-bar',
          x: 'dept',
          y: 'count',
          key: 'id',
          fill: 'var(--color-count)',
          radius: { end: 6 },
        }),
      ],
      scales: {
        x: { scale: () => scaleBand<string>().padding(0.28) },
        y: { scale: () => scaleLinear().domain([0, 75]), grid: true },
      },
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => ({
          title: String(points[0]?.datum.dept ?? ''),
          rows: points.map((point) => ({
            label: 'count',
            value: String(point.datum.count),
            color: 'var(--chart-3)',
            active: true,
          })),
        }),
      },
    })
  }, [dataset.depts])

  // 3. Donut / Pie
  const donutTotal = useMemo(
    () => dataset.donut.reduce((sum, item) => sum + item.count, 0),
    [dataset.donut],
  )

  const donutDefinition = useMemo(() => {
    const slices = pie(dataset.donut, { value: 'count', gapAngle: 0.035 })

    return defineChart({
      marks: [
        polar({
          inset: 6,
          radiusRatio: 0.88,
          marks: [
            radialArc(slices, {
              innerRadius: ({ radius }) => radius * 0.62,
              cornerRadius: 5,
              color: 'id',
              key: 'id',
            }),
          ],
          scales: {
            angle: null,
            radius: null,
          },
        }),
      ],
      scales: { x: null, y: null },
      color: {
        domain: dataset.donut.map((item) => item.id),
        range: dataset.donut.map((item) => item.color),
      },
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        anchor: 'pointer',
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => {
          const slice = points[0]?.datum
          if (!slice || !('count' in slice)) {
            return { rows: [] }
          }
          return {
            title: slice.label,
            rows: [
              {
                label: slice.id,
                value: `${slice.count} (${Math.round((slice.count / Math.max(1, donutTotal)) * 100)}%)`,
                color: slice.color,
                active: true,
              },
            ],
          }
        },
      },
    })
  }, [dataset.donut, donutTotal])

  // 4. Horizontal Bar
  const horizontalDefinition = useMemo(() => {
    return defineChart({
      marks: [
        barX(dataset.topTemplates, {
          id: 'uikit-top-barx',
          x: 'runs',
          y: 'name',
          key: 'id',
          fill: 'var(--color-runs)',
          radius: { end: 6 },
          maxThickness: 22,
        }),
      ],
      scales: {
        x: { scale: () => scaleLinear().domain([0, 200]), grid: true },
        y: {
          scale: () =>
            scaleBand<string>()
              .domain(dataset.topTemplates.map((row) => row.name))
              .padding(0.28),
        },
      },
      focus: 'nearest-y',
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => {
          const row = points[0]?.datum
          if (!row) {
            return { rows: [] }
          }
          return {
            title: row.name,
            rows: [
              { label: 'runs', value: String(row.runs), color: 'var(--chart-1)', active: true },
            ],
          }
        },
      },
    })
  }, [dataset.topTemplates])

  // 5. Stacked Bar
  const stackedDefinition = useMemo(() => {
    const stackedRows = stackRowsY(dataset.stacked, {
      x: 'month',
      y: 'value',
      z: 'channel',
    })

    return defineChart({
      marks: [
        barY(stackedRows, {
          id: 'uikit-stacked-bars',
          x: 'month',
          y1: 'y1',
          y2: 'y2',
          color: 'channel',
          key: (row) => `${row.month}-${row.channel}`,
          radius: { end: 4 },
        }),
      ],
      scales: {
        x: { scale: () => scaleBand<string>().padding(0.28) },
        y: { scale: () => scaleLinear().domain([0, 140]), grid: true },
      },
      color: {
        scale: () =>
          scaleOrdinal<string, string>()
            .domain([...CHANNEL_ORDER])
            .range(CHANNEL_ORDER.map((ch) => CHANNEL_COLORS[ch])),
      },
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => {
          const row = points[0]?.datum
          if (!row) {
            return { rows: [] }
          }
          return {
            title: row.month,
            rows: [
              {
                label: row.channel,
                value: String(row.value),
                color: CHANNEL_COLORS[row.channel],
                active: true,
              },
            ],
          }
        },
      },
    })
  }, [dataset.stacked])

  // 6. Scatter / Bubble
  const scatterDefinition = useMemo(() => {
    return defineChart({
      marks: [
        dot(dataset.scatter, {
          id: 'uikit-scatter',
          x: 'slides',
          y: 'latencyMs',
          color: 'dept',
          r: (row) => Math.max(5, Math.min(13, Math.round(row.runs / 10))),
          key: 'id',
          fillOpacity: 0.78,
          strokeWidth: 1.5,
        }),
      ],
      scales: {
        x: { scale: () => scaleLinear().domain([0, 50]), grid: true },
        y: { scale: () => scaleLinear().domain([0, 1300]), grid: true },
      },
      color: {
        scale: () =>
          scaleOrdinal<string, string>()
            .domain(['Legal', 'Finance', 'Marketing'])
            .range(['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)']),
      },
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => {
          const row = points[0]?.datum
          if (!row) {
            return { rows: [] }
          }
          return {
            title: `${row.label} (${row.dept})`,
            rows: [
              {
                label: row.dept,
                value: `${row.slides} сл. · ${row.latencyMs} мс · ${row.runs} зап.`,
                color:
                  row.dept === 'Legal'
                    ? 'var(--chart-1)'
                    : row.dept === 'Finance'
                      ? 'var(--chart-2)'
                      : 'var(--chart-3)',
                active: true,
              },
            ],
          }
        },
      },
    })
  }, [dataset.scatter])

  // 7. Treemap
  const treemapDefinition = useMemo(() => {
    return defineChart({
      marks: [
        treemap(dataset.hierarchy, {
          id: 'uikit-treemap',
          path: 'path',
          delimiter: '/',
          value: 'value',
          paddingInner: 5,
          paddingOuter: 2,
          radius: 7,
          color: (node) => node.data?.group ?? node.ancestorIds[1] ?? node.name,
          label: (node) => node.name,
          labelFill: '#ffffff',
          labelFontSize: 11,
          labelFontWeight: 600,
        }),
      ],
      scales: { x: null, y: null },
      guides: false,
      margin: 4,
      color: {
        domain: ['Legal', 'Finance', 'Marketing', 'Executive', 'Ops'],
        range: [
          'var(--chart-1)',
          'var(--chart-2)',
          'var(--chart-3)',
          'var(--chart-4)',
          'var(--chart-5)',
        ],
      },
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        anchor: 'pointer',
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => {
          const node = points[0]?.datum
          if (!node) {
            return { rows: [] }
          }
          const group = node.data?.group ?? node.ancestorIds[1] ?? node.name
          return {
            title: `${group} / ${node.name}`,
            rows: [
              {
                label: group,
                value: `${node.value} шабл.`,
                color: HIERARCHY_CONFIG[group]?.color ?? 'var(--chart-1)',
                active: true,
              },
            ],
          }
        },
      },
    })
  }, [dataset.hierarchy])

  // 8. Sunburst
  const sunburstTotal = useMemo(
    () => dataset.hierarchy.reduce((sum, item) => sum + item.value, 0),
    [dataset.hierarchy],
  )

  const sunburstDefinition = useMemo(() => {
    return defineChart({
      marks: [
        polar({
          inset: 6,
          radiusRatio: 0.9,
          marks: [
            sunburst(dataset.hierarchy, {
              id: 'uikit-sunburst',
              path: 'path',
              delimiter: '/',
              value: 'value',
              innerRadius: ({ radius }) => radius * 0.28,
              ringPadding: 2,
              color: (node) => node.branchId ?? node.data?.group ?? node.name,
              stroke: 'var(--background)',
              strokeWidth: 1.5,
            }),
          ],
          scales: {
            angle: null,
            radius: null,
          },
        }),
      ],
      scales: { x: null, y: null },
      color: {
        domain: ['Legal', 'Finance', 'Marketing', 'Executive', 'Ops'],
        range: [
          'var(--chart-1)',
          'var(--chart-2)',
          'var(--chart-3)',
          'var(--chart-4)',
          'var(--chart-5)',
        ],
      },
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        anchor: 'pointer',
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => {
          const node = points[0]?.datum
          if (!node) {
            return { rows: [] }
          }
          const branch = node.branchId ?? node.data?.group ?? node.name
          const share = Math.round((node.value / Math.max(1, sunburstTotal)) * 100)
          return {
            title: node.depth > 1 ? `${branch} · ${node.name}` : node.name,
            rows: [
              {
                label: branch,
                value: `${node.value} (${share}%)`,
                color: HIERARCHY_CONFIG[branch]?.color ?? 'var(--chart-1)',
                active: true,
              },
            ],
          }
        },
      },
    })
  }, [dataset.hierarchy, sunburstTotal])

  // 9. Tidy Tree
  const treeDefinition = useMemo(() => {
    const layout = treeLayout(dataset.tree, {
      id: 'id',
      parentId: 'parentId',
      orientation: 'left',
      nodeSize: [1, 1],
    })

    return defineChart({
      marks: [
        link(layout.links, {
          id: 'uikit-tree-links',
          x1: 'x1',
          y1: 'y1',
          x2: 'x2',
          y2: 'y2',
          key: 'id',
          stroke: 'var(--border)',
          strokeWidth: 1.75,
          curve: horizontalBezierCurve,
        }),
        dot(layout.nodes, {
          id: 'uikit-tree-nodes',
          x: 'x',
          y: 'y',
          key: 'id',
          r: (node) => Math.max(5, Math.min(10, Math.round((node.data?.runs ?? 60) / 30))),
          color: (node) => String(node.depth),
          stroke: 'var(--background)',
          strokeWidth: 2,
        }),
        text(layout.nodes, {
          id: 'uikit-tree-labels',
          x: 'x',
          y: 'y',
          key: 'id',
          text: (node) => node.data?.label ?? node.name,
          fill: 'var(--foreground)',
          fontSize: 11,
          fontWeight: 500,
          anchor: (node) => (node.depth === 0 ? 'end' : node.internal ? 'middle' : 'start'),
          dx: (node) => (node.depth === 0 ? -12 : node.internal ? 0 : 12),
          dy: (node) => (node.internal && node.depth > 0 ? -13 : 4),
        }),
      ],
      scales: {
        x: { scale: scaleLinear },
        y: { scale: scaleLinear },
      },
      color: {
        domain: ['0', '1', '2'],
        range: ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)'],
      },
      guides: false,
      margin: { top: 24, right: 76, bottom: 20, left: 68 },
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => {
          const item = points[0]?.datum
          if (!item || !('depth' in item) || !item.data) {
            return { rows: [] }
          }
          const color =
            item.depth === 0
              ? 'var(--chart-1)'
              : item.depth === 1
                ? 'var(--chart-2)'
                : 'var(--chart-3)'
          return {
            title: item.data.label,
            rows: [
              {
                label: `Уровень ${item.depth + 1}`,
                value: `${item.data.runs} запусков`,
                color,
                active: true,
              },
            ],
          }
        },
      },
    })
  }, [dataset.tree])

  // 10. Sankey Flow
  const sankeyDefinition = useMemo(() => {
    const stageColor = (stage: SankeyNodeRow['stage']) =>
      stage === 'source'
        ? 'var(--chart-1)'
        : stage === 'pipeline'
          ? 'var(--chart-2)'
          : 'var(--chart-3)'

    return defineChart({
      marks: [
        sankeyDiagram({
          id: 'uikit-sankey',
          nodes: SANKEY_NODES,
          links: dataset.sankeyLinks,
          nodeKey: 'id',
          source: 'source',
          target: 'target',
          value: 'value',
          align: 'justify',
          nodeWidth: 14,
          nodePadding: 18,
          inset: { top: 10, right: 56, bottom: 10, left: 48 },
          marks: ({ nodes: layoutNodes, links: layoutLinks }) =>
            [
              link(layoutLinks, {
                id: 'uikit-sankey-links',
                x1: 'x1',
                y1: 'y1',
                x2: 'x2',
                y2: 'y2',
                key: 'key',
                stroke: (flow) => stageColor(flow.sourceNode.data.stage),
                strokeOpacity: 0.34,
                strokeWidth: (flow) => Math.max(2, flow.width),
                curve: horizontalBezierCurve,
              }),
              rect(layoutNodes, {
                id: 'uikit-sankey-nodes',
                x1: 'x0',
                x2: 'x1',
                y1: 'y0',
                y2: 'y1',
                key: 'key',
                color: (node) => node.data.stage,
                radius: 4,
                inset: 0,
              }),
              text(layoutNodes, {
                id: 'uikit-sankey-labels',
                x: (node) => (node.layer === 0 ? node.x0 - 8 : node.x1 + 8),
                y: 'y',
                key: 'key',
                text: (node) => node.data.label,
                fill: 'var(--foreground)',
                fontSize: 11,
                fontWeight: 500,
                anchor: (node) => (node.layer === 0 ? 'end' : 'start'),
                dy: 4,
              }),
            ] as const,
        }),
      ],
      scales: { x: null, y: null },
      color: {
        domain: ['source', 'pipeline', 'output'],
        range: ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)'],
      },
      guides: false,
      margin: 0,
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        anchor: 'pointer',
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => {
          const item = points[0]?.datum
          if (!item || typeof item !== 'object' || !('kind' in item)) {
            return { rows: [] }
          }
          if (item.kind === 'link') {
            return {
              title: `${item.sourceNode.data.label} → ${item.targetNode.data.label}`,
              rows: [
                {
                  label: 'Поток',
                  value: `${item.value} запусков`,
                  color: stageColor(item.sourceNode.data.stage),
                  active: true,
                },
              ],
            }
          }
          return {
            title: item.data.label,
            rows: [
              {
                label: item.data.stage,
                value: `${item.value} всего`,
                color: stageColor(item.data.stage),
                active: true,
              },
            ],
          }
        },
      },
    })
  }, [dataset.sankeyLinks])

  // 11. Radar Profile
  const radarDefinition = useMemo(() => {
    const visibleTeams = RADAR_TEAMS.filter((team) => activeRadarTeams.has(team))
    const closedRows = visibleTeams.flatMap((team) => {
      const teamRows = dataset.radar.filter((row) => row.team === team)
      return teamRows.length > 0 ? [...teamRows, { ...teamRows[0], id: `${team}-close` }] : []
    })
    const dotRows = dataset.radar.filter((row) => activeRadarTeams.has(row.team))

    return defineChart({
      marks: [
        polar({
          inset: 14,
          radiusRatio: 0.72,
          scales: {
            angle: { scale: scalePoint<string>().domain([...RADAR_METRICS]), wrap: true },
            radius: { scale: scaleLinear().domain([0, 100]) },
          },
          guides: [
            radialGrid({
              values: [25, 50, 75, 100],
              shape: 'polygon',
              stroke: 'var(--border)',
              strokeOpacity: 0.7,
            }),
            angleGrid({
              labels: true,
              stroke: 'var(--border)',
              strokeOpacity: 0.55,
              labelFill: 'var(--muted-foreground)',
              labelFontSize: 11,
              labelOffset: 10,
            }),
          ],
          marks: [
            radialArea(closedRows, {
              id: 'uikit-radar-area',
              angle: 'metric',
              radius: 'score',
              z: 'team',
              color: 'team',
              fillOpacity: 0.2,
            }),
            radialLine(closedRows, {
              id: 'uikit-radar-line',
              angle: 'metric',
              radius: 'score',
              z: 'team',
              color: 'team',
              strokeWidth: 2,
            }),
            radialDot(dotRows, {
              id: 'uikit-radar-dots',
              angle: 'metric',
              radius: 'score',
              key: 'id',
              color: 'team',
              r: 4,
              stroke: 'var(--background)',
              strokeWidth: 1.5,
            }),
          ],
        }),
      ],
      scales: { x: null, y: null },
      color: {
        domain: ['core', 'growth'],
        range: ['var(--chart-1)', 'var(--chart-2)'],
      },
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => {
          const row = points[0]?.datum
          if (!row) {
            return { rows: [] }
          }
          const matchingMetric = dataset.radar.filter(
            (item) => item.metric === row.metric && activeRadarTeams.has(item.team),
          )
          return {
            title: row.metric,
            rows: matchingMetric.map((item) => ({
              label: item.team,
              value: `${item.score} / 100`,
              color: item.team === 'core' ? 'var(--chart-1)' : 'var(--chart-2)',
              active: item.team === row.team,
            })),
          }
        },
      },
    })
  }, [activeRadarTeams, dataset.radar])

  // 12. Activity Heatmap
  const heatmapDefinition = useMemo(() => {
    return defineChart({
      marks: [
        cell(dataset.heatmap, {
          id: 'uikit-heatmap',
          x: 'day',
          y: 'slot',
          key: 'id',
          color: (row) => getHeatBucket(row.value),
          inset: 3,
          radius: 6,
        }),
      ],
      scales: {
        x: {
          scale: () =>
            scaleBand<string>()
              .domain([...HEATMAP_DAYS])
              .padding(0.08),
        },
        y: {
          scale: () =>
            scaleBand<string>()
              .domain([...HEATMAP_SLOTS])
              .padding(0.1),
        },
      },
      color: {
        domain: [...HEAT_BUCKETS],
        range: [
          'color-mix(in srgb, var(--chart-1) 16%, var(--muted))',
          'color-mix(in srgb, var(--chart-1) 36%, var(--muted))',
          'color-mix(in srgb, var(--chart-1) 58%, var(--muted))',
          'color-mix(in srgb, var(--chart-1) 80%, var(--muted))',
          'var(--chart-1)',
        ],
      },
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => {
          const row = points[0]?.datum
          if (!row) {
            return { rows: [] }
          }
          const bucket = getHeatBucket(row.value)
          return {
            title: `${row.day} · ${row.slot}`,
            rows: [
              {
                label: bucket,
                value: `${row.value} генераций`,
                color: HEATMAP_CONFIG[bucket]?.color ?? 'var(--chart-1)',
                active: true,
              },
            ],
          }
        },
      },
    })
  }, [dataset.heatmap])

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold tracking-tight">{content.chartsHeading}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="xs"
            variant={preset === 'q1' ? 'default' : 'outline'}
            onClick={() => {
              setPreset('q1')
              setDataset(PRESET_Q1)
            }}
          >
            Q1 2026
          </Button>
          <Button
            type="button"
            size="xs"
            variant={preset === 'q2' ? 'default' : 'outline'}
            onClick={() => {
              setPreset('q2')
              setDataset(PRESET_Q2)
            }}
          >
            Q2 2026
          </Button>
          <Button
            type="button"
            size="xs"
            variant={preset === 'custom' ? 'default' : 'outline'}
            onClick={() => {
              setPreset('custom')
              setDataset((prev) => randomizeDataset(prev))
            }}
          >
            <ShuffleIcon className="size-3" />
            <span>{content.chartsShuffle}</span>
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 1. Area + Line */}
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="text-base">{content.sectionChartsArea}</CardTitle>
              <CardDescription>{content.chartsAreaSubtitle}</CardDescription>
            </div>
            <ChartLegend
              config={ACTIVITY_CONFIG}
              keys={SERIES_ORDER}
              activeKeys={activeSeries}
              onToggleKey={toggleSeries}
            />
          </CardHeader>
          <CardContent>
            <ChartContainer
              id="uikit-activity"
              config={ACTIVITY_CONFIG}
            >
              <TanStackChart
                definition={areaDefinition}
                onRender={({ svg, scene }) => {
                  const previous = previousSeries.current
                  previousSeries.current = activeSeries
                  if (
                    previous === activeSeries ||
                    window.matchMedia('(prefers-reduced-motion: reduce)').matches
                  ) {
                    return
                  }

                  // TanStack retains exiting groups during its opacity tween.
                  const origin = `0px ${scene.chart.y + scene.chart.height}px`
                  for (const series of SERIES_ORDER) {
                    const visible = activeSeries.has(series)
                    if (visible === previous.has(series)) {
                      continue
                    }
                    const selector = `.ts-chart__area[data-ts-key="uikit-area-${series}"], .ts-chart__line[data-ts-key$=":${series}"]`
                    for (const group of svg.querySelectorAll(selector)) {
                      const running = group
                        .getAnimations()
                        .find((animation) => animation.id === 'series')
                      if (running) {
                        running.reverse()
                        continue
                      }
                      group.animate(
                        [
                          { transformOrigin: origin, transform: 'scaleY(0)' },
                          { transformOrigin: origin, transform: 'scaleY(1)' },
                        ],
                        {
                          id: 'series',
                          duration: CHART_ANIMATION.duration,
                          direction: visible ? 'normal' : 'reverse',
                          easing: 'ease-in-out',
                        },
                      )
                    }
                  }
                }}
                height={230}
                initialWidth={560}
                tooltipIndicator="line"
                ariaLabel="Динамика генерации и экспорта"
              />
            </ChartContainer>
          </CardContent>
        </Card>

        {/* 2. Vertical Bar */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{content.sectionChartsBar}</CardTitle>
            <CardDescription>{content.chartsBarSubtitle}</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              id="uikit-departments"
              config={DEPT_CONFIG}
            >
              <TanStackChart
                definition={barDefinition}
                height={230}
                initialWidth={560}
                ariaLabel="Шаблоны по отделам"
              />
            </ChartContainer>
          </CardContent>
        </Card>

        {/* 3. Donut / Pie */}
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="text-base">{content.sectionChartsDonut}</CardTitle>
              <CardDescription>{content.chartsDonutSubtitle}</CardDescription>
            </div>
            <ChartLegend
              config={DONUT_CONFIG}
              keys={['legal', 'finance', 'marketing', 'executive']}
            />
          </CardHeader>
          <CardContent>
            <ChartContainer
              id="uikit-donut"
              config={DONUT_CONFIG}
              className="relative"
            >
              <TanStackChart
                definition={donutDefinition}
                height={230}
                initialWidth={560}
                ariaLabel="Распределение по отделам"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
              >
                <span className="text-2xl font-semibold tabular-nums text-foreground">
                  {donutTotal}
                </span>
                <span className="text-[11px] font-medium text-muted-foreground">Всего</span>
              </div>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* 4. Horizontal Bar */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{content.sectionChartsHorizontal}</CardTitle>
            <CardDescription>{content.chartsHorizontalSubtitle}</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              id="uikit-horizontal"
              config={TOP_CONFIG}
            >
              <TanStackChart
                definition={horizontalDefinition}
                height={230}
                initialWidth={560}
                ariaLabel="Топ шаблонов"
              />
            </ChartContainer>
          </CardContent>
        </Card>

        {/* 5. Stacked Bar */}
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="text-base">{content.sectionChartsStacked}</CardTitle>
              <CardDescription>{content.chartsStackedSubtitle}</CardDescription>
            </div>
            <ChartLegend
              config={STACKED_CONFIG}
              keys={CHANNEL_ORDER}
            />
          </CardHeader>
          <CardContent>
            <ChartContainer
              id="uikit-stacked"
              config={STACKED_CONFIG}
            >
              <TanStackChart
                definition={stackedDefinition}
                height={230}
                initialWidth={560}
                ariaLabel="Накопительный график по каналам"
              />
            </ChartContainer>
          </CardContent>
        </Card>

        {/* 6. Scatter / Bubble */}
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="text-base">{content.sectionChartsScatter}</CardTitle>
              <CardDescription>{content.chartsScatterSubtitle}</CardDescription>
            </div>
            <ChartLegend
              config={SCATTER_CONFIG}
              keys={['Legal', 'Finance', 'Marketing']}
            />
          </CardHeader>
          <CardContent>
            <ChartContainer
              id="uikit-scatter"
              config={SCATTER_CONFIG}
            >
              <TanStackChart
                definition={scatterDefinition}
                height={230}
                initialWidth={560}
                ariaLabel="Слайды против времени генерации"
              />
            </ChartContainer>
          </CardContent>
        </Card>

        {/* 7. Treemap */}
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="text-base">{content.sectionChartsTreemap}</CardTitle>
              <CardDescription>{content.chartsTreemapSubtitle}</CardDescription>
            </div>
            <ChartLegend
              config={HIERARCHY_CONFIG}
              keys={['Legal', 'Finance', 'Marketing', 'Executive', 'Ops']}
            />
          </CardHeader>
          <CardContent>
            <ChartContainer
              id="uikit-treemap"
              config={HIERARCHY_CONFIG}
            >
              <TanStackChart
                definition={treemapDefinition}
                height={230}
                initialWidth={560}
                ariaLabel="Иерархия шаблонов по отделам"
              />
            </ChartContainer>
          </CardContent>
        </Card>

        {/* 8. Sunburst */}
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="text-base">{content.sectionChartsSunburst}</CardTitle>
              <CardDescription>{content.chartsSunburstSubtitle}</CardDescription>
            </div>
            <ChartLegend
              config={HIERARCHY_CONFIG}
              keys={['Legal', 'Finance', 'Marketing', 'Executive', 'Ops']}
            />
          </CardHeader>
          <CardContent>
            <ChartContainer
              id="uikit-sunburst"
              config={HIERARCHY_CONFIG}
              className="relative"
            >
              <TanStackChart
                definition={sunburstDefinition}
                height={230}
                initialWidth={560}
                ariaLabel="Многоуровневая структура долей"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
              >
                <span className="text-lg font-semibold tabular-nums text-foreground">
                  {sunburstTotal}
                </span>
                <span className="text-[10px] font-medium text-muted-foreground">Всего</span>
              </div>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* 9. Tidy Tree */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{content.sectionChartsTree}</CardTitle>
            <CardDescription>{content.chartsTreeSubtitle}</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              id="uikit-tree"
              config={HIERARCHY_CONFIG}
            >
              <TanStackChart
                definition={treeDefinition}
                height={240}
                initialWidth={560}
                ariaLabel="Дерево модулей платформы"
              />
            </ChartContainer>
          </CardContent>
        </Card>

        {/* 10. Sankey Flow */}
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="text-base">{content.sectionChartsSankey}</CardTitle>
              <CardDescription>{content.chartsSankeySubtitle}</CardDescription>
            </div>
            <ChartLegend
              config={SANKEY_STAGE_CONFIG}
              keys={['source', 'pipeline', 'output']}
            />
          </CardHeader>
          <CardContent>
            <ChartContainer
              id="uikit-sankey"
              config={SANKEY_STAGE_CONFIG}
            >
              <TanStackChart
                definition={sankeyDefinition}
                height={240}
                initialWidth={560}
                ariaLabel="Потоки генерации документов"
              />
            </ChartContainer>
          </CardContent>
        </Card>

        {/* 11. Radar Profile */}
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="text-base">{content.sectionChartsRadar}</CardTitle>
              <CardDescription>{content.chartsRadarSubtitle}</CardDescription>
            </div>
            <ChartLegend
              config={RADAR_CONFIG}
              keys={RADAR_TEAMS}
              activeKeys={activeRadarTeams}
              onToggleKey={toggleRadarTeam}
            />
          </CardHeader>
          <CardContent>
            <ChartContainer
              id="uikit-radar"
              config={RADAR_CONFIG}
            >
              <TanStackChart
                definition={radarDefinition}
                height={250}
                initialWidth={560}
                ariaLabel="Профиль метрик команд"
              />
            </ChartContainer>
          </CardContent>
        </Card>

        {/* 12. Activity Heatmap */}
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="text-base">{content.sectionChartsHeatmap}</CardTitle>
              <CardDescription>{content.chartsHeatmapSubtitle}</CardDescription>
            </div>
            <ChartLegend
              config={HEATMAP_CONFIG}
              keys={['l1', 'l3', 'l5']}
            />
          </CardHeader>
          <CardContent>
            <ChartContainer
              id="uikit-heatmap"
              config={HEATMAP_CONFIG}
            >
              <TanStackChart
                definition={heatmapDefinition}
                height={250}
                initialWidth={560}
                ariaLabel="Тепловая карта активности генераций"
              />
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
