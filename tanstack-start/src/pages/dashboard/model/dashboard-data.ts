import type { AppLocale } from '@/shared/lib/i18n'
import type { DashboardRange } from './dashboard-search'
import {
  ACTIVE_TEMPLATE_COUNTS,
  ACTIVITY_BY_RANGE,
  CATEGORIES,
  DEPARTMENTS,
  EXPORT_SUCCESS_PCT,
  KPI_DELTAS,
  KPI_SPARKLINES,
  RENDER_SECONDS,
  TOP_TEMPLATES,
} from './dashboard-seed'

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
  const unitSec = locale === 'ru' ? 'с' : 's'
  const kpis: DashboardKpi[] = [
    {
      id: 'generations',
      formattedValue: numberFmt.format(totalGenerated),
      deltaLabel: KPI_DELTAS[range].generations,
      positive: true,
      accentColor: 'var(--chart-1)',
      sparkline: buildSparkline(
        'gen',
        rawActivity.map((row) => row.generated),
      ),
    },
    {
      id: 'activeTemplates',
      formattedValue: numberFmt.format(ACTIVE_TEMPLATE_COUNTS[range]),
      deltaLabel: KPI_DELTAS[range].templates,
      positive: true,
      accentColor: 'var(--chart-2)',
      sparkline: buildSparkline('tpl', KPI_SPARKLINES.templates[range]),
    },
    {
      id: 'renderLatency',
      formattedValue: `${decimalFmt.format(RENDER_SECONDS[range])} ${unitSec}`,
      deltaLabel: KPI_DELTAS[range].latency,
      positive: true,
      accentColor: 'var(--chart-3)',
      sparkline: buildSparkline('lat', KPI_SPARKLINES.latency[range]),
    },
    {
      id: 'exportRate',
      formattedValue: `${decimalFmt.format(EXPORT_SUCCESS_PCT[range])}%`,
      deltaLabel: KPI_DELTAS[range].exportRate,
      positive: true,
      accentColor: 'var(--chart-4)',
      sparkline: buildSparkline('exp', KPI_SPARKLINES.exportRate[range]),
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
