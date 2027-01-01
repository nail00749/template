import { useState } from 'react'
import { ShuffleIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { Button } from '@/shared/ui/button'
import type { ChartDataset, DatasetPreset } from '../model/ui-kit-charts-config'
import { PRESET_Q1 } from '../model/ui-kit-charts-preset-q1'
import { PRESET_Q2, randomizeDataset } from '../model/ui-kit-charts-preset-q2'
import { UiKitAreaBarCharts } from './UiKitAreaBarCharts'
import { UiKitDonutHorizontalCharts } from './UiKitDonutHorizontalCharts'
import { UiKitHierarchyCharts } from './UiKitHierarchyCharts'
import { UiKitNetworkCharts } from './UiKitNetworkCharts'
import { UiKitPolarMatrixCharts } from './UiKitPolarMatrixCharts'
import { UiKitStackedScatterCharts } from './UiKitStackedScatterCharts'

export function UiKitChartsSection() {
  const content = useIntlayer('ui-kit-page')
  const [preset, setPreset] = useState<DatasetPreset>('q1')
  const [dataset, setDataset] = useState<ChartDataset>(PRESET_Q1)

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
        <UiKitAreaBarCharts
          activity={dataset.activity}
          depts={dataset.depts}
        />
        <UiKitDonutHorizontalCharts
          donut={dataset.donut}
          topTemplates={dataset.topTemplates}
        />
        <UiKitStackedScatterCharts
          stacked={dataset.stacked}
          scatter={dataset.scatter}
        />
        <UiKitHierarchyCharts hierarchy={dataset.hierarchy} />
        <UiKitNetworkCharts
          tree={dataset.tree}
          sankeyLinks={dataset.sankeyLinks}
        />
        <UiKitPolarMatrixCharts
          radar={dataset.radar}
          heatmap={dataset.heatmap}
        />
      </div>
    </section>
  )
}
