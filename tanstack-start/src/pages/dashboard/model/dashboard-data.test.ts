import { Schema } from 'effect'
import { describe, expect, it } from 'vitest'
import { getDashboardSnapshot } from './dashboard-data'
import { DashboardSearchSchema } from './dashboard-search'

describe('DashboardSearchSchema', () => {
  const decode = Schema.decodeUnknownSync(DashboardSearchSchema)

  it('parses valid range and barMode values', () => {
    expect(decode({ range: '90d', barMode: 'stacked' })).toEqual({
      range: '90d',
      barMode: 'stacked',
    })
  })

  it('falls back safely via catchDecoding on malformed URL search values', () => {
    expect(decode({ range: '1000d', barMode: 'invalid' })).toEqual({
      range: '30d',
      barMode: 'grouped',
    })
    expect(decode({})).toEqual({
      range: '30d',
      barMode: 'grouped',
    })
  })
})

describe('getDashboardSnapshot', () => {
  it('computes consistent totals, sorted rankings, and localized labels across ranges', () => {
    for (const range of ['7d', '30d', '90d'] as const) {
      const ru = getDashboardSnapshot(range, 'ru')
      const en = getDashboardSnapshot(range, 'en')

      expect(ru.kpis).toHaveLength(4)
      expect(ru.categories.reduce((sum, item) => sum + item.count, 0)).toBe(ru.totalCategoryCount)
      expect(en.totalCategoryCount).toBe(ru.totalCategoryCount)

      const runs = ru.topTemplates.map((item) => item.runs)
      expect(runs).toEqual([...runs].sort((a, b) => b - a))

      expect(ru.departments).toHaveLength(ru.departmentXDomain.length * 2)
      expect(ru.activity).toHaveLength(ru.activityXDomain.length * 3)
    }
  })
})
