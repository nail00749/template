import { z } from 'zod'

export const dashboardRangeValues = ['7d', '30d', '90d'] as const
export type DashboardRange = (typeof dashboardRangeValues)[number]

export const dashboardBarModeValues = ['grouped', 'stacked'] as const
export type DashboardBarMode = (typeof dashboardBarModeValues)[number]

export const dashboardSearchSchema = z.object({
  range: z
    .enum(dashboardRangeValues)
    .optional()
    .catch('30d')
    .transform((value) => value ?? '30d'),
  barMode: z
    .enum(dashboardBarModeValues)
    .optional()
    .catch('grouped')
    .transform((value) => value ?? 'grouped'),
})

export type DashboardSearch = z.infer<typeof dashboardSearchSchema>
