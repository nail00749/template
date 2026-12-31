import { createRouter } from '@tanstack/react-router'
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'
import { getRequestAbac, resolveAbacSnapshot, type AbacSnapshot } from '@/shared/lib/abac'
import { getRequestLocale, resolveLocale, type AppLocale } from '@/shared/lib/i18n'
import { installTemporalPolyfill } from '@/shared/lib/temporal'
import { getRequestTheme, resolveThemePreference, type ThemePreference } from '@/shared/lib/theme'
import { routeTree } from './routeTree.gen'
import * as TanstackQuery from '@/app/integrations/tanstack-query/root-provider'

export const getRouter = async () => {
  installTemporalPolyfill()
  const [locale, theme, abac] = await Promise.all([
    getRequestLocale(),
    getRequestTheme(),
    getRequestAbac(),
  ])
  let navigateToLogin: (() => void) | undefined

  const rqContext = TanstackQuery.getContext(locale, {
    onUnauthorized: () => {
      navigateToLogin?.()
    },
  })

  const router = createRouter({
    routeTree,
    context: {
      ...rqContext,
      locale,
      theme,
      abac,
    },

    defaultPreload: 'intent',
    defaultViewTransition: {
      types: ({ fromLocation, toLocation, pathChanged }) => {
        if (!pathChanged || !fromLocation) {
          return false
        }
        if (
          typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
          return false
        }
        const fromIndex = fromLocation.state.__TSR_index ?? 0
        const toIndex = toLocation.state.__TSR_index ?? 0
        return toIndex < fromIndex ? ['page-back'] : ['page-forward']
      },
    },
    dehydrate: (): { locale: AppLocale; theme: ThemePreference; abac: AbacSnapshot } => ({
      locale: router.options.context.locale,
      theme: router.options.context.theme,
      abac: router.options.context.abac,
    }),
    hydrate: (data) => {
      router.update({
        context: {
          ...router.options.context,
          locale: resolveLocale(data.locale),
          theme: resolveThemePreference(data.theme),
          abac: resolveAbacSnapshot(data.abac),
        },
      })
    },
  })

  navigateToLogin = () => {
    void router.navigate({ to: '/login', replace: true })
  }

  setupRouterSsrQueryIntegration({ router, queryClient: rqContext.queryClient })

  return router
}
