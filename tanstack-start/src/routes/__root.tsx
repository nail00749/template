import { HeadContent, Scripts, createRootRouteWithContext, useRouter } from '@tanstack/react-router'
import { env } from '@/shared/config/env'
import { AbacProvider, EMPTY_ABAC_SNAPSHOT, type AbacSnapshot } from '@/shared/lib/abac'
import { RecordLockProvider } from '@/shared/lib/record-lock'
import { ThemeContext, type ThemePreference } from '@/shared/lib/theme'
import { systemThemeScript, useDocumentTheme } from '@/app/providers/useDocumentTheme'
import { useCallback, useState } from 'react'
import { IntlayerProvider } from 'react-intlayer'
import { isAppLocale, setRequestLocale, type AppLocale } from '@/shared/lib/i18n'
import type { QueryClient } from '@tanstack/react-query'
import appCss from '@/app/styles/styles.css?url'

import { NotFound } from '@/widgets/not-found'
import { RootErrorBoundary } from '@/widgets/root-error-boundary'
import { Toaster } from '@/shared/ui/toast'
import { Providers } from '@/app/providers'
import { LocalizedTitle } from '@/app/integrations/i18n/LocalizedTitle'

interface MyRouterContext {
  theme: ThemePreference
  locale: AppLocale
  abac: AbacSnapshot
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  staticData: { titleKey: 'admin' },
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
    ],
    links: [
      {
        rel: 'icon',
        href: '/favicon.ico',
        sizes: '16x16 32x32 48x48',
      },
      {
        rel: 'icon',
        type: 'image/svg+xml',
        href: '/favicon.svg',
      },
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  notFoundComponent: NotFound,
  errorComponent: RootErrorBoundary,
  shellComponent: RootDocument,
})

export function RootDocument({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const initialTheme = router.options.context.theme ?? 'system'
  const theme = useDocumentTheme(initialTheme)
  const [locale, setLocale] = useState(router.options.context.locale)
  const [abac, setAbac] = useState<AbacSnapshot>(
    () => router.options.context.abac ?? EMPTY_ABAC_SNAPSHOT,
  )

  const changeLocale = (value: string) => {
    if (!isAppLocale(value)) {
      return
    }
    setLocale(value)
    router.update({ context: { ...router.options.context, locale: value } })
    void setRequestLocale({ data: value }).catch(() => undefined)
  }

  const changeAbac = useCallback(
    (next: AbacSnapshot) => {
      setAbac(next)
      router.update({ context: { ...router.options.context, abac: next } })
    },
    [router],
  )

  return (
    <html
      lang={locale}
      data-theme={initialTheme}
      className={theme.resolvedTheme}
      dir="ltr"
      suppressHydrationWarning
    >
      <head>
        {initialTheme === 'system' && (
          <script dangerouslySetInnerHTML={{ __html: systemThemeScript }} />
        )}
        <HeadContent />
        <LocalizedTitle locale={locale} />
      </head>

      <body>
        <IntlayerProvider
          locale={locale}
          setLocale={changeLocale}
          isCookieEnabled={false}
        >
          <ThemeContext.Provider value={theme}>
            <AbacProvider
              snapshot={abac}
              onSnapshotChange={changeAbac}
            >
              <RecordLockProvider wsUrl={env.VITE_RECORD_LOCK_WS_URL}>
                <Providers>
                  {children}

                  <Toaster position="top-right" />

                  {/* <Devtools />*/}
                </Providers>
              </RecordLockProvider>
            </AbacProvider>
          </ThemeContext.Provider>
        </IntlayerProvider>

        <Scripts />
      </body>
    </html>
  )
}
