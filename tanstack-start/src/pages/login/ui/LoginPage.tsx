import { ArrowRightIcon, LockIcon, ShieldCheckIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { LocaleSwitcher } from '@/features/change-locale'
import { ThemeSwitcher } from '@/features/change-theme'
import { env } from '@/shared/config/env'
import { Button } from '@/shared/ui/button'
import { GradientSurface } from '@/shared/ui/gradient-surface'
import { Logo } from '@/shared/ui/Logo'
import { LoginArchitecturalArtwork } from './LoginArchitecturalArtwork'

export function LoginPage() {
  const content = useIntlayer('login-page')
  const loginUrl = new URL('/api/v1/auth/login', env.VITE_API_BASE_URL).href

  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-[1.12fr_1fr]">
      {/* Architectural brand showcase panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#111114] p-10 text-zinc-100 lg:flex xl:p-14 dark:border-r dark:border-border/70">
        <GradientSurface
          preset="blue-crossing"
          grain={0.22}
          glassIntensity={0.48}
          speed={0.18}
          className="pointer-events-none !absolute inset-0 opacity-65"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0b0d14]/75 via-[#0b0d14]/45 to-[#0b0d14]/88"
        />

        <div className="relative z-10 flex items-center gap-3">
          <Logo className="size-8" />
          <span className="text-base font-semibold tracking-[-0.015em] text-zinc-50">
            {content.brand}
          </span>
        </div>

        <div className="relative z-10 my-auto py-8">
          <div className="mb-10 flex justify-start">
            <LoginArchitecturalArtwork />
          </div>
          <div className="max-w-[44ch] space-y-3">
            <h2 className="text-3xl leading-[1.15] font-semibold tracking-[-0.025em] text-zinc-50">
              {content.panelHeadline}
            </h2>
            <p className="text-sm leading-relaxed text-zinc-400 text-pretty">
              {content.panelDescription}
            </p>
          </div>
        </div>

        <p className="relative z-10 text-xs text-zinc-500">{content.panelFooter}</p>
      </aside>

      {/* Distraction-free sign-in workspace */}
      <div className="relative flex min-h-svh flex-col lg:min-h-0">
        {/* Top utility bar: switches tucked cleanly in the corner */}
        <header className="flex items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7">
          <div className="flex items-center gap-2.5 lg:hidden">
            <Logo className="size-7" />
            <span className="text-sm font-semibold tracking-[-0.015em] text-foreground">
              {content.brand}
            </span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <ThemeSwitcher variant="orbit" />
            <LocaleSwitcher className="border-border/70 bg-card/80 shadow-none hover:bg-muted" />
          </div>
        </header>

        {/* Centered sign-in column (slightly above geometric center for optical balance) */}
        <main className="flex flex-1 items-center justify-center px-6 pt-8 pb-16 sm:px-10">
          <div className="w-full max-w-[360px]">
            <div className="surface-reveal space-y-2">
              <h1 className="text-2xl font-semibold tracking-[-0.025em] text-foreground sm:text-[1.75rem]">
                {content.title}
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                {content.subtitle}
              </p>
            </div>

            <div className="surface-reveal mt-7 [animation-delay:60ms]">
              <Button
                render={<a href={loginUrl} />}
                nativeButton={false}
                size="lg"
                className="group h-11 w-full justify-between rounded-lg px-4 text-sm font-medium shadow-xs transition-[transform,background-color,box-shadow] duration-150 active:scale-[0.96]"
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheckIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 opacity-85"
                  />
                  <span>{content.corporateLogin}</span>
                </span>
                <ArrowRightIcon
                  aria-hidden="true"
                  className="size-4 shrink-0 opacity-75 transition-transform duration-150 ease-out group-hover:translate-x-0.5"
                />
              </Button>
            </div>

            <div className="surface-reveal mt-6 flex items-start gap-2.5 border-t border-border/70 pt-5 text-xs leading-relaxed text-muted-foreground [animation-delay:120ms]">
              <LockIcon
                aria-hidden="true"
                className="mt-0.5 size-3.5 shrink-0 text-muted-foreground/80"
              />
              <p className="text-pretty">{content.ssoNote}</p>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
