import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  BarChart3Icon,
  ChevronRightIcon,
  ComponentIcon,
  FileTextIcon,
  LayoutTemplateIcon,
  LogOutIcon,
  SettingsIcon,
  ShieldCheckIcon,
  UsersIcon,
} from 'lucide-react'
import { Avatar, AvatarFallback } from './avatar'
import { Badge } from './badge'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './collapsible'
import { Kbd, KbdGroup } from './kbd'
import { Logo } from './Logo'
import { Separator } from './separator'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from './sidebar'
import { toast } from './toast'

interface SidebarDemoProps {
  variant?: 'sidebar' | 'floating' | 'inset'
  collapsible?: 'offcanvas' | 'icon' | 'none'
  defaultOpen?: boolean
}

function SidebarDemoShell({
  variant = 'sidebar',
  collapsible = 'icon',
  defaultOpen = true,
}: SidebarDemoProps) {
  const [active, setActive] = useState('dashboard')
  const [adminOpen, setAdminOpen] = useState(true)

  const primaryNav = [
    { id: 'dashboard', label: 'Дашборд', icon: BarChart3Icon, badge: '12' },
    { id: 'templates', label: 'Шаблоны', icon: LayoutTemplateIcon, badge: '48' },
    { id: 'ui-kit', label: 'UI-кит', icon: ComponentIcon },
  ] as const

  const adminSubNav = [
    { id: 'abac', label: 'ABAC-политики', icon: ShieldCheckIcon },
    { id: 'users', label: 'Пользователи', icon: UsersIcon },
    { id: 'audit', label: 'Журнал аудита', icon: FileTextIcon },
  ] as const

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <Sidebar
        variant={variant}
        collapsible={collapsible}
      >
        <SidebarHeader className="border-b border-sidebar-border px-3 py-2.5">
          <div className="flex items-center gap-2 overflow-hidden">
            <Logo />
            <Badge
              variant="secondary"
              className="ml-auto shrink-0 text-[10px] group-data-[collapsible=icon]:hidden"
            >
              v2.4
            </Badge>
          </div>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Навигация</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {primaryNav.map((item) => {
                  const Icon = item.icon
                  return (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        isActive={active === item.id}
                        tooltip={item.label}
                        onClick={() => setActive(item.id)}
                      >
                        <Icon className="size-4" />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                      {'badge' in item && item.badge && (
                        <SidebarMenuBadge>{item.badge}</SidebarMenuBadge>
                      )}
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup>
            <SidebarGroupLabel>Администрирование</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <Collapsible
                  open={adminOpen}
                  onOpenChange={setAdminOpen}
                  className="group/collapsible"
                >
                  <SidebarMenuItem>
                    <CollapsibleTrigger
                      render={
                        <SidebarMenuButton tooltip="Безопасность">
                          <SettingsIcon className="size-4" />
                          <span>Безопасность</span>
                          <ChevronRightIcon
                            className={`ml-auto size-4 transition-transform duration-200 ${adminOpen ? 'rotate-90' : ''}`}
                          />
                        </SidebarMenuButton>
                      }
                    />
                    <CollapsibleContent>
                      <SidebarMenuSub>
                        {adminSubNav.map((sub) => (
                          <SidebarMenuSubItem key={sub.id}>
                            <SidebarMenuSubButton
                              isActive={active === sub.id}
                              onClick={() => setActive(sub.id)}
                            >
                              <span>{sub.label}</span>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        ))}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="border-t border-sidebar-border p-2">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip="Выйти"
                onClick={() => toast.info('Выход из аккаунта')}
              >
                <Avatar className="size-6">
                  <AvatarFallback className="text-[10px]">АК</AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-1 flex-col text-left leading-tight">
                  <span className="truncate text-xs font-medium">Анна Кузнецова</span>
                  <span className="truncate text-[10px] text-muted-foreground">Legal Lead</span>
                </div>
                <LogOutIcon className="ml-auto size-3.5 text-muted-foreground" />
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>

        <SidebarRail />
      </Sidebar>

      <SidebarInset>
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4">
          <SidebarTrigger />
          <Separator
            orientation="vertical"
            className="mr-1 h-4"
          />
          <span className="text-sm font-medium capitalize">{active}</span>
          <div className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>Свернуть:</span>
            <KbdGroup>
              <Kbd>⌘</Kbd>
              <Kbd>B</Kbd>
            </KbdGroup>
          </div>
        </header>
        <main className="flex flex-1 flex-col gap-4 p-6">
          <div className="rounded-xl border border-border bg-card p-5">
            <h3 className="text-base font-semibold">Активный раздел: {active}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              На десктопе сайдбар сворачивается в иконки (`collapsible=&quot;{collapsible}&quot;`,
              `variant=&quot;{variant}&quot;`). На мобильном экране (`&lt; 768px`) кнопка триггера
              открывает боковую панель `Sheet`.
            </p>
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}

const meta = {
  title: 'Navigation & Layout/Sidebar',
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const CollapsibleIcon: Story = {
  render: () => (
    <SidebarDemoShell
      variant="sidebar"
      collapsible="icon"
    />
  ),
}

export const InsetLayout: Story = {
  render: () => (
    <SidebarDemoShell
      variant="inset"
      collapsible="icon"
    />
  ),
}

export const FloatingRail: Story = {
  render: () => (
    <SidebarDemoShell
      variant="floating"
      collapsible="icon"
    />
  ),
}

export const CollapsedByDefault: Story = {
  render: () => (
    <SidebarDemoShell
      variant="sidebar"
      collapsible="icon"
      defaultOpen={false}
    />
  ),
}
