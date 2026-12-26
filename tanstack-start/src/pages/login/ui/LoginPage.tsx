import { ArrowRightIcon, LockIcon, ShieldCheckIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { LocaleSwitcher } from '@/features/change-locale'
import { ThemeSwitcher } from '@/features/change-theme'
import { env } from '@/shared/config/env'
import { Button } from '@/shared/ui/button'
import { Logo } from '@/shared/ui/Logo'

function LoginArchitecturalArtwork() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 460 320"
      fill="none"
      className="h-auto w-full max-w-[440px] select-none"
    >
      <defs>
        <linearGradient
          id="login-area-fill"
          x1="0"
          y1="0"
          x2="0"
          y2="1"
        >
          <stop
            offset="0%"
            stopColor="#60a5fa"
            stopOpacity="0.28"
          />
          <stop
            offset="100%"
            stopColor="#60a5fa"
            stopOpacity="0"
          />
        </linearGradient>
        <linearGradient
          id="login-card-surface"
          x1="0"
          y1="0"
          x2="1"
          y2="1"
        >
          <stop
            offset="0%"
            stopColor="#ffffff"
            stopOpacity="0.09"
          />
          <stop
            offset="100%"
            stopColor="#ffffff"
            stopOpacity="0.02"
          />
        </linearGradient>
      </defs>

      {/* Subtle architectural coordinate grid */}
      <g
        stroke="#ffffff"
        strokeOpacity="0.07"
        strokeWidth="1"
      >
        <line
          x1="20"
          y1="64"
          x2="440"
          y2="64"
        />
        <line
          x1="20"
          y1="128"
          x2="440"
          y2="128"
        />
        <line
          x1="20"
          y1="192"
          x2="440"
          y2="192"
        />
        <line
          x1="20"
          y1="256"
          x2="440"
          y2="256"
        />
        <line
          x1="120"
          y1="20"
          x2="120"
          y2="300"
        />
        <line
          x1="230"
          y1="20"
          x2="230"
          y2="300"
        />
        <line
          x1="340"
          y1="20"
          x2="340"
          y2="300"
        />
      </g>

      {/* Back deck frame */}
      <rect
        x="74"
        y="34"
        width="336"
        height="210"
        rx="16"
        fill="url(#login-card-surface)"
        stroke="#ffffff"
        strokeOpacity="0.12"
      />

      {/* Front primary workspace sheet */}
      <rect
        x="34"
        y="62"
        width="344"
        height="222"
        rx="16"
        fill="#18181b"
        fillOpacity="0.92"
        stroke="#ffffff"
        strokeOpacity="0.16"
      />

      {/* Minimalist structural header lines */}
      <rect
        x="58"
        y="86"
        width="108"
        height="8"
        rx="4"
        fill="#ffffff"
        fillOpacity="0.78"
      />
      <rect
        x="58"
        y="102"
        width="68"
        height="5"
        rx="2.5"
        fill="#ffffff"
        fillOpacity="0.28"
      />

      {/* Bar cluster representing slide zone distribution */}
      <g>
        <rect
          x="298"
          y="88"
          width="10"
          height="20"
          rx="3"
          fill="#2dd4bf"
          fillOpacity="0.45"
        />
        <rect
          x="314"
          y="82"
          width="10"
          height="26"
          rx="3"
          fill="#60a5fa"
          fillOpacity="0.68"
        />
        <rect
          x="330"
          y="76"
          width="10"
          height="32"
          rx="3"
          fill="#60a5fa"
        />
        <rect
          x="346"
          y="86"
          width="10"
          height="22"
          rx="3"
          fill="#ffffff"
          fillOpacity="0.22"
        />
      </g>

      {/* Precision analytics curve */}
      <path
        d="M58 238 L106 218 L156 226 L206 184 L256 196 L306 150 L354 136 L354 252 L58 252 Z"
        fill="url(#login-area-fill)"
      />
      <path
        d="M58 238 L106 218 L156 226 L206 184 L256 196 L306 150 L354 136"
        stroke="#60a5fa"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M58 244 L106 236 L156 232 L206 214 L256 218 L306 194 L354 182"
        stroke="#2dd4bf"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.85"
      />

      {/* Focused data anchor */}
      <line
        x1="306"
        y1="126"
        x2="306"
        y2="252"
        stroke="#ffffff"
        strokeOpacity="0.18"
        strokeDasharray="3 3"
      />
      <circle
        cx="306"
        cy="150"
        r="5"
        fill="#18181b"
        stroke="#60a5fa"
        strokeWidth="2.5"
      />
      <circle
        cx="306"
        cy="194"
        r="4"
        fill="#18181b"
        stroke="#2dd4bf"
        strokeWidth="2"
      />
    </svg>
  )
}

export function LoginPage() {
  const content = useIntlayer('login-page')
  const loginUrl = new URL('/api/v1/auth/login', env.VITE_API_BASE_URL).href

  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-[1.12fr_1fr]">
      {/* Architectural brand showcase panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#111114] p-10 text-zinc-100 lg:flex xl:p-14 dark:border-r dark:border-border/70">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_20%_15%,rgba(96,165,250,0.14),transparent_65%),radial-gradient(50%_45%_at_85%_85%,rgba(45,212,191,0.1),transparent_65%)]"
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
            <ThemeSwitcher className="border-border/70 bg-card/80 shadow-none hover:bg-muted" />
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
