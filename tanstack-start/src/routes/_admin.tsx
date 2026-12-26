import { createFileRoute, redirect, useMatches } from '@tanstack/react-router'
import { meQueryOptions } from '@/entities/session'
import { getSidebarOpen } from '@/shared/ui/sidebar-cookie'
import { AdminLayout } from '@/widgets/admin-layout'

export const Route = createFileRoute('/_admin')({
  beforeLoad: async ({ context }) => {
    const [auth, sidebarOpen] = await Promise.all([
      context.queryClient.fetchQuery({
        ...meQueryOptions(),
        staleTime: 0,
      }),
      getSidebarOpen(),
    ])

    if (!auth.user) {
      throw redirect({ to: '/login' })
    }

    return { sidebarOpen }
  },
  component: AdminLayoutRoute,
})

function AdminLayoutRoute() {
  const { sidebarOpen } = Route.useRouteContext()
  const templateId = useMatches({
    select: (matches) =>
      matches.find((match) => match.routeId === '/_admin/templates/$templateId')?.params.templateId,
  })
  return (
    <AdminLayout
      templateId={templateId}
      defaultSidebarOpen={sidebarOpen}
    />
  )
}
