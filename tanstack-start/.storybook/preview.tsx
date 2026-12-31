import { useEffect } from 'react'
import type { Preview } from '@storybook/react-vite'
import { IntlayerProvider } from 'react-intlayer'
import { AbacProvider } from '@/shared/lib/abac/AbacContext'
import type { AbacSnapshot } from '@/shared/lib/abac/types'
import { RecordLockProvider } from '@/shared/lib/record-lock'
import { installTemporalPolyfill } from '@/shared/lib/temporal'
import { DialogProvider } from '@/shared/ui/dialog-provider'
import { Toaster } from '@/shared/ui/toast'
import { TooltipProvider } from '@/shared/ui/tooltip'
import '@/app/styles/styles.css'

installTemporalPolyfill()

const DEFAULT_STORYBOOK_ABAC: AbacSnapshot = {
  subject: {
    id: 'storybook-admin',
    roles: ['admin'],
    attributes: { department: 'Legal', clearance: 3 },
  },
  rules: [
    {
      id: 'storybook-allow-all',
      effect: 'allow',
      actions: ['*'],
      resources: ['*'],
    },
  ],
}

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Цветовая тема',
      toolbar: {
        title: 'Theme',
        icon: 'mirror',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
    locale: {
      description: 'Язык интерфейса',
      toolbar: {
        title: 'Locale',
        icon: 'globe',
        items: [
          { value: 'ru', title: 'Русский' },
          { value: 'en', title: 'English' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: 'light',
    locale: 'ru',
  },
  parameters: {
    layout: 'padded',
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
  decorators: [
    (Story, context) => {
      const theme = context.globals.theme === 'dark' ? 'dark' : 'light'
      const locale = context.globals.locale === 'en' ? 'en' : 'ru'

      useEffect(() => {
        const root = document.documentElement
        root.classList.toggle('dark', theme === 'dark')
        root.classList.toggle('light', theme === 'light')
        root.dataset.theme = theme
        root.lang = locale
      }, [theme, locale])

      return (
        <IntlayerProvider locale={locale}>
          <AbacProvider snapshot={DEFAULT_STORYBOOK_ABAC}>
            <RecordLockProvider holder={{ id: 'storybook-user', name: 'Анна (Storybook)' }}>
              <TooltipProvider>
                <DialogProvider>
                  <div className="min-h-[120px] bg-background text-foreground antialiased">
                    <Story />
                  </div>
                  <Toaster />
                </DialogProvider>
              </TooltipProvider>
            </RecordLockProvider>
          </AbacProvider>
        </IntlayerProvider>
      )
    },
  ],
}

export default preview
