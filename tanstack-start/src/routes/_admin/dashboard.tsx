import { createFileRoute } from '@tanstack/react-router'
import { DashboardPage, dashboardSearchSchema } from '@/pages/dashboard'

export const Route = createFileRoute('/_admin/dashboard')({
  validateSearch: dashboardSearchSchema,
  staticData: { titleKey: 'dashboard' },
  component: DashboardRoute,
})

function DashboardRoute() {
  const { range, barMode } = Route.useSearch()

  return (
    <DashboardPage
      range={range}
      barMode={barMode}
    />
  )
}
