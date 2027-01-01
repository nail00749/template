import { useState } from 'react'
import { Link, linkOptions } from '@tanstack/react-router'
import { ArrowLeftIcon, ComponentIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { LocaleSwitcher } from '@/features/change-locale'
import { ThemeSwitcher } from '@/features/change-theme'
import { useUnsavedChangesGuard } from '@/shared/lib/hooks/use-unsaved-changes-guard'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card'
import { GradientSurface } from '@/shared/ui/gradient-surface'
import { Logo } from '@/shared/ui/Logo'
import { MorphWidth } from '@/shared/ui/morph-size'
import { Switch } from '@/shared/ui/switch'
import { UiKitButtonsSection } from './UiKitButtonsSection'
import { UiKitChartsSection } from './UiKitChartsSection'
import { UiKitCrudSection } from './UiKitCrudSection'
import { UiKitDataGridSection } from './UiKitDataGridSection'
import { UiKitInputsAbacSection } from './UiKitInputsAbacSection'
import { UiKitOverlaysSection } from './UiKitOverlaysSection'

export function UiKitPage() {
  const content = useIntlayer('ui-kit-page')
  const [isDirty, setIsDirty] = useState(false)

  useUnsavedChangesGuard({ when: isDirty })

  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-3 px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<Link {...linkOptions({ to: '/dashboard' })} />}
            >
              <ArrowLeftIcon className="size-4" />
              <span className="hidden sm:inline">{content.backToDashboard}</span>
            </Button>
            <div className="flex items-center gap-2">
              <Logo className="size-5" />
              <span className="font-semibold tracking-tight">{content.title}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeSwitcher variant="orbit" />
            <LocaleSwitcher />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 pb-24 lg:px-6">
        <section className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <Badge
              variant="secondary"
              className="gap-1"
            >
              <ComponentIcon className="size-3" />
              <span>Base UI + Tailwind v4</span>
            </Badge>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">{content.title}</h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">{content.subtitle}</p>
        </section>

        {/* 1. Buttons & Native Base UI Toast */}
        <UiKitButtonsSection />

        {/* 2. ContextMenu, PreviewCard & Meter */}
        <UiKitOverlaysSection />

        {/* 3. DataGrid with Floating Bulk Actions & Column Persistence */}
        <UiKitDataGridSection />

        {/* 4. NumberField, TagsInput, Kbd, StatusBadge & ABAC */}
        <UiKitInputsAbacSection />

        {/* 5. Schema-driven CRUD Builder */}
        <UiKitCrudSection />

        {/* 6. Charts (@tanstack/charts) */}
        <UiKitChartsSection />

        {/* 7. Unsaved Changes Guard + GradientSurface */}
        <section className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{content.sectionGuard}</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">{content.dirtyToggleLabel}</p>
                <Badge variant={isDirty ? 'destructive' : 'secondary'}>
                  <MorphWidth contentKey={isDirty}>
                    {isDirty ? content.dirtyActive : content.dirtyClean}
                  </MorphWidth>
                </Badge>
              </div>
              <Switch
                checked={isDirty}
                onCheckedChange={(checked) => setIsDirty(Boolean(checked))}
                aria-label="Toggle unsaved changes"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{content.sectionSurfaces}</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-3">
              {(['reeded-0540', 'hot-silk', 'solar-prism'] as const).map((preset) => (
                <GradientSurface
                  key={preset}
                  preset={preset}
                  animated={false}
                  className="h-24 rounded-xl border border-border/60"
                />
              ))}
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  )
}
