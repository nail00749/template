import { barY, defineChart } from '@tanstack/charts'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { IntlayerProvider } from 'react-intlayer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ChartContainer,
  ChartLegend,
  ChartTooltipContent,
  TanStackChart,
  type ChartConfig,
} from './chart'

afterEach(cleanup)

const sampleConfig: ChartConfig = {
  generated: { label: 'Сгенерировано', color: 'var(--chart-1)' },
  exported: { label: 'Экспортировано', color: 'var(--chart-2)' },
}

const sampleRows = [
  { id: 'jan', month: 'Янв', count: 42 },
  { id: 'feb', month: 'Фев', count: 68 },
  { id: 'mar', month: 'Мар', count: 54 },
]

describe('shadcn + TanStack Charts primitives', () => {
  it('starts staggered bars when the chart becomes visible and stops observing', () => {
    const observe = vi.fn()
    const disconnect = vi.fn()
    let reveal: (() => void) | undefined
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
          reveal = () => callback([{ isIntersecting: true }])
        }
        observe = observe
        disconnect = disconnect
      },
    )
    try {
      const definition = defineChart({
        marks: [barY(sampleRows, { x: 'month', y: 'count' })],
        scales: { x: { scale: scaleBand }, y: { scale: scaleLinear } },
        svgAnimation: true,
      })
      const { unmount } = render(
        <TanStackChart
          definition={definition}
          ariaLabel="Bars"
        />,
      )
      const chart = screen.getByRole('img', { name: 'Bars' })
      expect(observe).toHaveBeenCalledWith(chart)
      const bars = chart.querySelectorAll('.ts-chart__bar-y rect')
      expect(bars).toHaveLength(3)
      const animate = vi.fn()
      for (const bar of bars) {
        Object.defineProperty(bar, 'animate', { value: animate })
      }
      expect(animate).not.toHaveBeenCalled()
      reveal?.()
      expect(animate).toHaveBeenCalledTimes(3)
      expect(animate.mock.calls[1][1].delay).toBeGreaterThan(animate.mock.calls[0][1].delay)
      expect(disconnect).toHaveBeenCalled()
      unmount()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('renders a typed TanStack Chart inside ChartContainer with scoped color variables', () => {
    const definition = defineChart({
      marks: [
        barY(sampleRows, {
          x: 'month',
          y: 'count',
          fill: 'var(--color-generated)',
          radius: { end: 6 },
        }),
      ],
      scales: {
        x: { scale: () => scaleBand<string>().padding(0.24) },
        y: { scale: scaleLinear, nice: true, grid: true },
      },
    })

    const { container } = render(
      <IntlayerProvider locale="ru">
        <ChartContainer config={sampleConfig}>
          <TanStackChart
            definition={definition}
            height={220}
            ariaLabel="Ежемесячная статистика"
          />
        </ChartContainer>
      </IntlayerProvider>,
    )

    const chartRoot = container.querySelector<HTMLElement>('[data-slot="chart"]')
    expect(chartRoot).toBeTruthy()
    expect(chartRoot?.style.getPropertyValue('--color-generated')).toBe('var(--chart-1)')
    expect(chartRoot?.style.getPropertyValue('--color-exported')).toBe('var(--chart-2)')
    expect(screen.getByRole('img', { name: 'Ежемесячная статистика' })).toBeTruthy()
  })

  it('toggles interactive series in ChartLegend with aria-pressed', () => {
    const onToggle = vi.fn()
    render(
      <IntlayerProvider locale="ru">
        <ChartContainer config={sampleConfig}>
          <ChartLegend
            activeKeys={new Set(['generated'])}
            onToggleKey={onToggle}
          />
        </ChartContainer>
      </IntlayerProvider>,
    )

    const generatedBtn = screen.getByRole('button', { name: 'Сгенерировано' })
    const exportedBtn = screen.getByRole('button', { name: 'Экспортировано' })

    expect(generatedBtn.getAttribute('aria-pressed')).toBe('true')
    expect(exportedBtn.getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(exportedBtn)
    expect(onToggle).toHaveBeenCalledWith('exported')
  })

  it('renders shadcn ChartTooltipContent with localized config labels and dismiss when pinned', () => {
    const dismiss = vi.fn()
    render(
      <IntlayerProvider locale="ru">
        <ChartContainer config={sampleConfig}>
          <ChartTooltipContent
            context={{
              points: [],
              defaultBody: null,
              pinned: true,
              dismiss,
              content: {
                title: 'Февраль',
                rows: [
                  { label: 'generated', value: '68', color: 'var(--chart-1)', active: true },
                  { label: 'exported', value: '51', color: 'var(--chart-2)', active: false },
                ],
              },
            }}
          />
        </ChartContainer>
      </IntlayerProvider>,
    )

    expect(screen.getByText('Февраль')).toBeTruthy()
    expect(screen.getByText('Сгенерировано')).toBeTruthy()
    expect(screen.getByText('68')).toBeTruthy()
    expect(screen.getByText('Экспортировано')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Закрыть подсказку' }))
    expect(dismiss).toHaveBeenCalledOnce()
  })
})
