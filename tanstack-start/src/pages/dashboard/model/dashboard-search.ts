import { Effect, Option, Schema } from 'effect'

export const dashboardRangeValues = ['7d', '30d', '90d'] as const
export type DashboardRange = (typeof dashboardRangeValues)[number]

export const dashboardBarModeValues = ['grouped', 'stacked'] as const
export type DashboardBarMode = (typeof dashboardBarModeValues)[number]

const dashboardRangeField = Schema.Literals(dashboardRangeValues).pipe(
  Schema.withDecodingDefault(Effect.succeed('30d' as const)),
  Schema.catchDecoding(() => Effect.succeed(Option.some('30d' as const))),
)

const dashboardBarModeField = Schema.Literals(dashboardBarModeValues).pipe(
  Schema.withDecodingDefault(Effect.succeed('grouped' as const)),
  Schema.catchDecoding(() => Effect.succeed(Option.some('grouped' as const))),
)

export const DashboardSearchSchema = Schema.Struct({
  range: dashboardRangeField,
  barMode: dashboardBarModeField,
})

export const dashboardSearchSchema = Schema.toStandardSchemaV1(DashboardSearchSchema)

export type DashboardSearch = typeof DashboardSearchSchema.Type
