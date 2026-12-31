import { useMemo, useState } from 'react'
import { Link, Outlet, linkOptions, useLocation, useRouter } from '@tanstack/react-router'
import {
  BarChart3Icon,
  ComponentIcon,
  GlobeIcon,
  LayoutTemplateIcon,
  LogOutIcon,
  SunMoonIcon,
} from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { LocaleSwitcher } from '@/features/change-locale'
import { ThemeSwitcher, useThemeSwitch } from '@/features/change-theme'
import { useLogout } from '@/features/logout'
import { useAppLocale } from '@/shared/lib/i18n'
import { Button } from '@/shared/ui/button'
import {
  CommandPalette,
  CommandPaletteTrigger,
  type CommandPaletteItem,
} from '@/shared/ui/command-palette'
import { Logo } from '@/shared/ui/Logo'
import { Separator } from '@/shared/ui/separator'
import { AdminBreadcrumbs } from './AdminBreadcrumbs'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from '@/shared/ui/sidebar'

const adminNavItems = [
  {
    key: 'dashboard' as const,
    link: linkOptions({ to: '/dashboard' }),
    activePath: '/dashboard',
    icon: BarChart3Icon,
  },
  {
    key: 'templates' as const,
    link: linkOptions({ to: '/templates' }),
    activePath: '/templates',
    icon: LayoutTemplateIcon,
  },
  {
    key: 'uiKit' as const,
    link: linkOptions({ to: '/ui-kit' }),
    activePath: '/ui-kit',
    icon: ComponentIcon,
  },
]

interface AdminLayoutProps {
  templateId?: string
  defaultSidebarOpen?: boolean
}

export function AdminLayout({ templateId, defaultSidebarOpen = true }: AdminLayoutProps) {
  const content = useIntlayer('admin-layout')
  const router = useRouter()
  const { locale, setLocale } = useAppLocale()
  const { toggleTheme } = useThemeSwitch()
  const [commandOpen, setCommandOpen] = useState(false)
  const logoutMutation = useLogout({
    onSuccess: async () => {
      await router.navigate({ to: '/login', replace: true })
    },
  })
  const location = useLocation()

  const isNavItemActive = (path: string) => {
    return location.pathname === path || location.pathname.startsWith(`${path}/`)
  }

  const commandItems = useMemo<CommandPaletteItem[]>(
    () => [
      {
        id: 'nav-dashboard',
        label: content.dashboard.value,
        group: content.navigation.value,
        icon: BarChart3Icon,
        keywords: ['dashboard', 'analytics', 'charts', 'дашборд', 'аналитика', 'графики'],
        onSelect: () => {
          void router.navigate({ to: '/dashboard' })
        },
      },
      {
        id: 'nav-templates',
        label: content.templates.value,
        group: content.navigation.value,
        icon: LayoutTemplateIcon,
        keywords: ['templates', 'шаблоны', 'slides'],
        onSelect: () => {
          void router.navigate({ to: '/templates' })
        },
      },
      {
        id: 'nav-ui-kit',
        label: content.uiKit.value,
        group: content.navigation.value,
        icon: ComponentIcon,
        keywords: ['ui kit', 'storybook', 'components', 'компоненты', 'кит'],
        onSelect: () => {
          void router.navigate({ to: '/ui-kit' })
        },
      },
      {
        id: 'action-theme',
        label: content.toggleTheme.value,
        group: content.actions.value,
        icon: SunMoonIcon,
        keywords: ['theme', 'dark', 'light', 'тема', 'тёмная', 'светлая'],
        onSelect: () => {
          toggleTheme()
        },
      },
      {
        id: 'action-locale',
        label: content.switchLanguage.value,
        group: content.actions.value,
        icon: GlobeIcon,
        keywords: ['language', 'locale', 'ru', 'en', 'язык'],
        onSelect: () => {
          setLocale(locale === 'ru' ? 'en' : 'ru')
        },
      },
      {
        id: 'action-logout',
        label: content.logout.value,
        group: content.actions.value,
        icon: LogOutIcon,
        keywords: ['logout', 'sign out', 'выйти'],
        onSelect: () => {
          void logoutMutation.mutateAsync()
        },
      },
    ],
    [
      content.actions.value,
      content.dashboard.value,
      content.uiKit.value,
      content.logout.value,
      content.navigation.value,
      content.switchLanguage.value,
      content.templates.value,
      content.toggleTheme.value,
      locale,
      logoutMutation,
      router,
      setLocale,
      toggleTheme,
    ],
  )

  return (
    <SidebarProvider defaultOpen={defaultSidebarOpen}>
      <div className="flex min-h-svh w-full bg-muted/30">
        <Sidebar collapsible="icon">
          <SidebarHeader>
            <div className="flex items-center gap-2 px-2 py-1">
              <Logo className="size-5" />
              <span className="font-semibold group-data-[collapsible=icon]:hidden">Admin</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="ml-auto group-data-[collapsible=icon]:hidden"
                onClick={() => void logoutMutation.mutateAsync()}
                loading={logoutMutation.isPending}
                aria-label={content.logout.value}
              >
                <LogOutIcon className="h-4 w-4" />
              </Button>
            </div>
          </SidebarHeader>

          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>{content.navigation}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {adminNavItems.map((item) => {
                    const Icon = item.icon
                    const labelMap = {
                      dashboard: content.dashboard,
                      templates: content.templates,
                      uiKit: content.uiKit,
                    }
                    const label = labelMap[item.key]

                    return (
                      <SidebarMenuItem key={item.activePath}>
                        <SidebarMenuButton
                          render={<Link {...item.link} />}
                          isActive={isNavItemActive(item.activePath)}
                          tooltip={label.value}
                        >
                          <Icon className="size-4" />
                          <span>{label}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarRail />
        </Sidebar>

        <SidebarInset>
          <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
            <SidebarTrigger />
            <Separator
              orientation="vertical"
              className="mx-1 my-auto h-4 self-center"
            />
            <h1 className="sr-only">{content.adminPanel}</h1>
            <AdminBreadcrumbs templateId={templateId} />
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <CommandPaletteTrigger onClick={() => setCommandOpen(true)} />
              <ThemeSwitcher variant="orbit" />
              <LocaleSwitcher />
            </div>
          </header>

          <main className="page-transition-main mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-6 lg:px-6">
            <Outlet />
          </main>
        </SidebarInset>
      </div>

      <CommandPalette
        items={commandItems}
        open={commandOpen}
        onOpenChange={setCommandOpen}
      />
    </SidebarProvider>
  )
}
