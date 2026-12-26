import type { AppLocale } from '@/shared/lib/i18n'
import type { DashboardRange } from './dashboard-search'

export type ActivitySeriesKey = 'generated' | 'exported' | 'reviewed'
export type DepartmentSeriesKey = 'published' | 'inReview'
export type CategoryKey = 'reporting' | 'sales' | 'legal' | 'hr'

export interface SparklinePoint {
  id: string
  step: number
  value: number
}

export interface DashboardKpi {
  id: 'generations' | 'activeTemplates' | 'renderLatency' | 'exportRate'
  formattedValue: string
  deltaLabel: string
  positive: boolean
  accentColor: string
  sparkline: readonly SparklinePoint[]
}

export interface ActivityRow {
  id: string
  label: string
  series: ActivitySeriesKey
  value: number
}

export interface DepartmentRow {
  id: string
  department: string
  status: DepartmentSeriesKey
  count: number
}

export interface CategorySlice {
  id: CategoryKey
  label: string
  count: number
  share: number
  color: string
}

export interface TopTemplateRow {
  id: string
  name: string
  runs: number
}

export interface DashboardSnapshot {
  kpis: readonly DashboardKpi[]
  activity: readonly ActivityRow[]
  activityXDomain: readonly string[]
  departments: readonly DepartmentRow[]
  departmentXDomain: readonly string[]
  categories: readonly CategorySlice[]
  totalCategoryCount: number
  topTemplates: readonly TopTemplateRow[]
}

interface RawActivityPoint {
  ru: string
  en: string
  generated: number
  exported: number
  reviewed: number
}

const ACTIVITY_BY_RANGE: Record<DashboardRange, readonly RawActivityPoint[]> = {
  '7d': [
    { ru: 'Пн', en: 'Mon', generated: 148, exported: 118, reviewed: 84 },
    { ru: 'Вт', en: 'Tue', generated: 186, exported: 152, reviewed: 109 },
    { ru: 'Ср', en: 'Wed', generated: 174, exported: 146, reviewed: 115 },
    { ru: 'Чт', en: 'Thu', generated: 218, exported: 184, reviewed: 138 },
    { ru: 'Пт', en: 'Fri', generated: 242, exported: 205, reviewed: 154 },
    { ru: 'Сб', en: 'Sat', generated: 124, exported: 102, reviewed: 78 },
    { ru: 'Вс', en: 'Sun', generated: 136, exported: 114, reviewed: 88 },
  ],
  '30d': [
    { ru: '28 ноя', en: 'Nov 28', generated: 310, exported: 248, reviewed: 182 },
    { ru: '1 дек', en: 'Dec 1', generated: 342, exported: 278, reviewed: 204 },
    { ru: '4 дек', en: 'Dec 4', generated: 326, exported: 266, reviewed: 198 },
    { ru: '7 дек', en: 'Dec 7', generated: 388, exported: 319, reviewed: 236 },
    { ru: '10 дек', en: 'Dec 10', generated: 414, exported: 346, reviewed: 262 },
    { ru: '13 дек', en: 'Dec 13', generated: 396, exported: 334, reviewed: 254 },
    { ru: '16 дек', en: 'Dec 16', generated: 448, exported: 378, reviewed: 294 },
    { ru: '19 дек', en: 'Dec 19', generated: 472, exported: 404, reviewed: 316 },
    { ru: '22 дек', en: 'Dec 22', generated: 458, exported: 392, reviewed: 308 },
    { ru: '25 дек', en: 'Dec 25', generated: 516, exported: 446, reviewed: 348 },
  ],
  '90d': [
    { ru: 'Нед 1', en: 'W1', generated: 780, exported: 620, reviewed: 450 },
    { ru: 'Нед 2', en: 'W2', generated: 840, exported: 684, reviewed: 498 },
    { ru: 'Нед 3', en: 'W3', generated: 815, exported: 668, reviewed: 510 },
    { ru: 'Нед 4', en: 'W4', generated: 912, exported: 752, reviewed: 564 },
    { ru: 'Нед 5', en: 'W5', generated: 964, exported: 804, reviewed: 612 },
    { ru: 'Нед 6', en: 'W6', generated: 1020, exported: 856, reviewed: 648 },
    { ru: 'Нед 7', en: 'W7', generated: 988, exported: 830, reviewed: 636 },
    { ru: 'Нед 8', en: 'W8', generated: 1110, exported: 942, reviewed: 724 },
    { ru: 'Нед 9', en: 'W9', generated: 1185, exported: 1008, reviewed: 778 },
    { ru: 'Нед 10', en: 'W10', generated: 1240, exported: 1066, reviewed: 822 },
  ],
}

interface RawDepartmentPoint {
  key: string
  ru: string
  en: string
  published: Record<DashboardRange, number>
  inReview: Record<DashboardRange, number>
}

const DEPARTMENTS: readonly RawDepartmentPoint[] = [
  {
    key: 'reporting',
    ru: 'Отчётность',
    en: 'Reporting',
    published: { '7d': 82, '30d': 318, '90d': 890 },
    inReview: { '7d': 24, '30d': 86, '90d': 210 },
  },
  {
    key: 'sales',
    ru: 'Продажи',
    en: 'Sales',
    published: { '7d': 74, '30d': 284, '90d': 812 },
    inReview: { '7d': 19, '30d': 72, '90d': 184 },
  },
  {
    key: 'legal',
    ru: 'Юристы',
    en: 'Legal',
    published: { '7d': 58, '30d': 214, '90d': 642 },
    inReview: { '7d': 31, '30d': 98, '90d': 248 },
  },
  {
    key: 'hr',
    ru: 'HR',
    en: 'HR',
    published: { '7d': 42, '30d': 162, '90d': 478 },
    inReview: { '7d': 14, '30d': 48, '90d': 126 },
  },
  {
    key: 'product',
    ru: 'Продукт',
    en: 'Product',
    published: { '7d': 49, '30d': 188, '90d': 534 },
    inReview: { '7d': 16, '30d': 54, '90d': 142 },
  },
]

interface RawCategory {
  id: CategoryKey
  ru: string
  en: string
  color: string
  counts: Record<DashboardRange, number>
}

const CATEGORIES: readonly RawCategory[] = [
  {
    id: 'reporting',
    ru: 'Отчётность',
    en: 'Reporting',
    color: 'var(--chart-1)',
    counts: { '7d': 142, '30d': 520, '90d': 1480 },
  },
  {
    id: 'sales',
    ru: 'Продажи',
    en: 'Sales',
    color: 'var(--chart-2)',
    counts: { '7d': 116, '30d': 418, '90d': 1210 },
  },
  {
    id: 'legal',
    ru: 'Юридический',
    en: 'Legal',
    color: 'var(--chart-3)',
    counts: { '7d': 88, '30d': 312, '90d': 920 },
  },
  {
    id: 'hr',
    ru: 'HR и онбординг',
    en: 'HR & Onboarding',
    color: 'var(--chart-4)',
    counts: { '7d': 54, '30d': 190, '90d': 590 },
  },
]

interface RawTemplateRank {
  id: string
  ru: string
  en: string
  runs: Record<DashboardRange, number>
}

const TOP_TEMPLATES: readonly RawTemplateRank[] = [
  {
    id: 'board-q4',
    ru: 'Квартальный отчёт совета',
    en: 'Quarterly board report',
    runs: { '7d': 94, '30d': 348, '90d': 982 },
  },
  {
    id: 'enterprise-offer',
    ru: 'КП Enterprise-клиентам',
    en: 'Enterprise sales proposal',
    runs: { '7d': 81, '30d': 304, '90d': 864 },
  },
  {
    id: 'ma-legal',
    ru: 'Правовое заключение M&A',
    en: 'M&A legal opinion',
    runs: { '7d': 67, '30d': 246, '90d': 718 },
  },
  {
    id: 'product-review',
    ru: 'Обзор продуктовых метрик',
    en: 'Product metrics review',
    runs: { '7d': 53, '30d': 212, '90d': 610 },
  },
  {
    id: 'partner-pitch',
    ru: 'Питч-дек для партнёров',
    en: 'Partner pitch deck',
    runs: { '7d': 44, '30d': 168, '90d': 492 },
  },
  {
    id: 'hr-onboarding',
    ru: 'Онбординг сотрудников',
    en: 'Employee onboarding',
    runs: { '7d': 36, '30d': 134, '90d': 386 },
  },
]

function buildSparkline(prefix: string, values: readonly number[]): readonly SparklinePoint[] {
  return values.map((value, step) => ({
    id: `${prefix}-${step}`,
    step,
    value,
  }))
}

export function getDashboardSnapshot(range: DashboardRange, locale: AppLocale): DashboardSnapshot {
  const numberFmt = new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US')
  const decimalFmt = new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })

  const rawActivity = ACTIVITY_BY_RANGE[range]
  const activityXDomain = rawActivity.map((row) => row[locale])
  const activity: ActivityRow[] = []
  for (const row of rawActivity) {
    const label = row[locale]
    activity.push(
      { id: `${label}-generated`, label, series: 'generated', value: row.generated },
      { id: `${label}-exported`, label, series: 'exported', value: row.exported },
      { id: `${label}-reviewed`, label, series: 'reviewed', value: row.reviewed },
    )
  }

  const totalGenerated = rawActivity.reduce((acc, row) => acc + row.generated, 0)
  const activeTemplateCounts: Record<DashboardRange, number> = { '7d': 42, '30d': 48, '90d': 54 }
  const renderSeconds: Record<DashboardRange, number> = { '7d': 1.7, '30d': 1.8, '90d': 2.1 }
  const exportSuccessPct: Record<DashboardRange, number> = { '7d': 99.6, '30d': 99.4, '90d': 99.1 }

  const deltas: Record<
    DashboardRange,
    { generations: string; templates: string; latency: string; exportRate: string }
  > = {
    '7d': { generations: '+11.4%', templates: '+4.8%', latency: '-12.1%', exportRate: '+0.4%' },
    '30d': { generations: '+14.2%', templates: '+6.7%', latency: '-18.4%', exportRate: '+0.6%' },
    '90d': { generations: '+26.8%', templates: '+15.0%', latency: '-24.2%', exportRate: '+1.1%' },
  }

  const unitSec = locale === 'ru' ? 'с' : 's'
  const kpis: DashboardKpi[] = [
    {
      id: 'generations',
      formattedValue: numberFmt.format(totalGenerated),
      deltaLabel: deltas[range].generations,
      positive: true,
      accentColor: 'var(--chart-1)',
      sparkline: buildSparkline(
        'gen',
        rawActivity.map((row) => row.generated),
      ),
    },
    {
      id: 'activeTemplates',
      formattedValue: numberFmt.format(activeTemplateCounts[range]),
      deltaLabel: deltas[range].templates,
      positive: true,
      accentColor: 'var(--chart-2)',
      sparkline: buildSparkline(
        'tpl',
        range === '7d'
          ? [38, 39, 40, 40, 41, 41, 42]
          : range === '30d'
            ? [41, 42, 43, 44, 44, 45, 46, 47, 47, 48]
            : [36, 38, 40, 42, 44, 46, 48, 50, 52, 54],
      ),
    },
    {
      id: 'renderLatency',
      formattedValue: `${decimalFmt.format(renderSeconds[range])} ${unitSec}`,
      deltaLabel: deltas[range].latency,
      positive: true,
      accentColor: 'var(--chart-3)',
      sparkline: buildSparkline(
        'lat',
        range === '7d'
          ? [2.1, 2.0, 1.9, 1.8, 1.8, 1.7, 1.7]
          : range === '30d'
            ? [2.4, 2.3, 2.2, 2.1, 2.1, 2.0, 1.9, 1.9, 1.8, 1.8]
            : [2.8, 2.7, 2.6, 2.5, 2.4, 2.3, 2.2, 2.2, 2.1, 2.1],
      ),
    },
    {
      id: 'exportRate',
      formattedValue: `${decimalFmt.format(exportSuccessPct[range])}%`,
      deltaLabel: deltas[range].exportRate,
      positive: true,
      accentColor: 'var(--chart-4)',
      sparkline: buildSparkline(
        'exp',
        range === '7d'
          ? [99.1, 99.2, 99.3, 99.4, 99.5, 99.5, 99.6]
          : range === '30d'
            ? [98.7, 98.8, 98.9, 99.0, 99.1, 99.2, 99.3, 99.3, 99.4, 99.4]
            : [98.0, 98.2, 98.4, 98.5, 98.7, 98.8, 98.9, 99.0, 99.1, 99.1],
      ),
    },
  ]

  const departmentXDomain = DEPARTMENTS.map((dept) => dept[locale])
  const departments: DepartmentRow[] = []
  for (const dept of DEPARTMENTS) {
    const department = dept[locale]
    departments.push(
      {
        id: `${dept.key}-published`,
        department,
        status: 'published',
        count: dept.published[range],
      },
      {
        id: `${dept.key}-inReview`,
        department,
        status: 'inReview',
        count: dept.inReview[range],
      },
    )
  }

  const totalCategoryCount = CATEGORIES.reduce((acc, item) => acc + item.counts[range], 0)
  const categories: CategorySlice[] = CATEGORIES.map((item) => {
    const count = item.counts[range]
    return {
      id: item.id,
      label: item[locale],
      count,
      share: totalCategoryCount > 0 ? Math.round((count / totalCategoryCount) * 100) : 0,
      color: item.color,
    }
  })

  const topTemplates: TopTemplateRow[] = [...TOP_TEMPLATES]
    .map((item) => ({
      id: item.id,
      name: item[locale],
      runs: item.runs[range],
    }))
    .sort((a, b) => b.runs - a.runs)

  return {
    kpis,
    activity,
    activityXDomain,
    departments,
    departmentXDomain,
    categories,
    totalCategoryCount,
    topTemplates,
  }
}
