import { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useIntlayer } from 'react-intlayer'
import { useAppLocale } from '@/shared/lib/i18n'
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import {
  getDashboardSnapshot,
  type ActivitySeriesKey,
  type DashboardKpi,
} from '../model/dashboard-data'
import type { DashboardBarMode, DashboardRange } from '../model/dashboard-search'
import { ActivityAreaChart } from './ActivityAreaChart'
import { CategoryDonutChart } from './CategoryDonutChart'
import { DepartmentBarChart } from './DepartmentBarChart'
import { KpiSparklineCard } from './KpiSparklineCard'
import { TopTemplatesBarChart } from './TopTemplatesBarChart'

export interface DashboardPageProps {
  range: DashboardRange
  barMode: DashboardBarMode
}

export function DashboardPage({ range, barMode }: DashboardPageProps) {
  const content = useIntlayer('dashboard-page')
  const { locale } = useAppLocale()
  const navigate = useNavigate()
  const [activeSeries, setActiveSeries] = useState<ReadonlySet<ActivitySeriesKey>>(
    () => new Set<ActivitySeriesKey>(['generated', 'exported', 'reviewed']),
  )

  const snapshot = useMemo(() => getDashboardSnapshot(range, locale), [range, locale])

  const kpiLabels: Record<DashboardKpi['id'], string> = {
    generations: content.kpiGenerations.value,
    activeTemplates: content.kpiActiveTemplates.value,
    renderLatency: content.kpiRenderLatency.value,
    exportRate: content.kpiExportRate.value,
  }

  const handleRangeChange = (next: string) => {
    if (next !== '7d' && next !== '30d' && next !== '90d') {
      return
    }
    void navigate({
      to: '/dashboard',
      search: (prev) => ({ ...prev, range: next }),
      replace: true,
    })
  }

  const handleBarModeChange = (next: DashboardBarMode) => {
    void navigate({
      to: '/dashboard',
      search: (prev) => ({ ...prev, barMode: next }),
      replace: true,
    })
  }

  const handleToggleSeries = (series: ActivitySeriesKey) => {
    setActiveSeries((prev) => {
      if (prev.has(series)) {
        if (prev.size <= 1) {
          return prev
        }
        const next = new Set(prev)
        next.delete(series)
        return next
      }
      const next = new Set(prev)
      next.add(series)
      return next
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-foreground">
            {content.title}
          </h1>
          <p className="text-sm text-muted-foreground">{content.subtitle}</p>
        </div>

        <Tabs
          value={range}
          onValueChange={handleRangeChange}
        >
          <TabsList
            aria-label={content.periodAriaLabel.value}
            className="h-8"
          >
            <TabsTrigger
              value="7d"
              className="px-3 text-xs tabular-nums"
            >
              {content.range7d}
            </TabsTrigger>
            <TabsTrigger
              value="30d"
              className="px-3 text-xs tabular-nums"
            >
              {content.range30d}
            </TabsTrigger>
            <TabsTrigger
              value="90d"
              className="px-3 text-xs tabular-nums"
            >
              {content.range90d}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {snapshot.kpis.map((kpi) => (
          <KpiSparklineCard
            key={kpi.id}
            kpi={kpi}
            label={kpiLabels[kpi.id]}
            periodNote={content.vsPreviousPeriod.value}
          />
        ))}
      </section>

      <ActivityAreaChart
        rows={snapshot.activity}
        xDomain={snapshot.activityXDomain}
        locale={locale}
        activeSeries={activeSeries}
        onToggleSeries={handleToggleSeries}
      />

      <section className="grid gap-4 lg:grid-cols-7">
        <DepartmentBarChart
          rows={snapshot.departments}
          xDomain={snapshot.departmentXDomain}
          locale={locale}
          mode={barMode}
          onModeChange={handleBarModeChange}
        />

        <CategoryDonutChart
          categories={snapshot.categories}
          totalCount={snapshot.totalCategoryCount}
          locale={locale}
        />
      </section>

      <TopTemplatesBarChart
        rows={snapshot.topTemplates}
        locale={locale}
      />
    </div>
  )
}
