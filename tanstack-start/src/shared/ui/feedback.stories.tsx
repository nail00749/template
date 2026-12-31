import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AlertTriangleIcon, InboxIcon, PlusIcon, RefreshCwIcon } from 'lucide-react'
import { Avatar, AvatarFallback } from './avatar'
import { Badge } from './badge'
import { Button } from './button'
import { EmptyState } from './empty-state'
import { Kbd, KbdGroup } from './kbd'
import { Logo } from './Logo'
import { Meter, MeterLabel, MeterValue } from './meter'
import { PageState } from './page-state'
import { Progress } from './progress'
import { Skeleton } from './skeleton'
import { Spinner, type SpinnerVariant } from './spinner'
import { StatusBadge } from './status-badge'
import { toast } from './toast'

const meta = {
  title: 'Feedback/Spinners, Progress, Badges & States',
  tags: ['autodocs'],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const SpinnersGallery: Story = {
  render: () => {
    const variants: readonly SpinnerVariant[] = ['default', 'sphere', 'helix', 'torus']
    return (
      <div className="grid max-w-2xl gap-6">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {variants.map((variant) => (
            <div
              key={`mono-${variant}`}
              className="flex flex-col items-center gap-3 rounded-xl border border-border p-4"
            >
              <Spinner
                variant={variant}
                tone="mono"
                className="size-8"
              />
              <span className="text-xs font-medium text-muted-foreground">{variant} (mono)</span>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {variants
            .filter((variant) => variant !== 'default')
            .map((variant) => (
              <div
                key={`accent-${variant}`}
                className="flex flex-col items-center gap-3 rounded-xl border border-border p-4"
              >
                <Spinner
                  variant={variant}
                  tone="accent"
                  className="size-8"
                />
                <span className="text-xs font-medium text-muted-foreground">
                  {variant} (accent)
                </span>
              </div>
            ))}
        </div>
      </div>
    )
  },
}

export const ProgressAndMeters: Story = {
  render: function ProgressAndMetersDemo() {
    const [progress, setProgress] = useState(64)

    return (
      <div className="grid max-w-md gap-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">Экспорт презентации (Progress)</span>
            <span className="font-mono text-muted-foreground tabular-nums">{progress}%</span>
          </div>
          <Progress value={progress} />
          <div className="flex gap-2">
            <Button
              size="xs"
              variant="outline"
              onClick={() => setProgress((v) => Math.max(0, v - 15))}
            >
              −15%
            </Button>
            <Button
              size="xs"
              variant="outline"
              onClick={() => setProgress((v) => Math.min(100, v + 15))}
            >
              +15%
            </Button>
          </div>
        </div>

        <div className="grid gap-4">
          <Meter
            value={42}
            tone="default"
          >
            <div className="flex items-center justify-between text-xs">
              <MeterLabel>Хранилище шаблонов</MeterLabel>
              <MeterValue />
            </div>
          </Meter>
          <Meter
            value={78}
            tone="warning"
          >
            <div className="flex items-center justify-between text-xs">
              <MeterLabel>Квота API</MeterLabel>
              <MeterValue />
            </div>
          </Meter>
          <Meter
            value={96}
            tone="destructive"
          >
            <div className="flex items-center justify-between text-xs">
              <MeterLabel>Нагрузка Redis</MeterLabel>
              <MeterValue />
            </div>
          </Meter>
          <Meter
            value={100}
            tone="success"
          >
            <div className="flex items-center justify-between text-xs">
              <MeterLabel>Состояние кластера</MeterLabel>
              <MeterValue />
            </div>
          </Meter>
        </div>
      </div>
    )
  },
}

export const BadgesAvatarsKbdAndLogo: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2.5">
        <Badge variant="default">Default</Badge>
        <Badge variant="secondary">Secondary</Badge>
        <Badge variant="outline">Outline</Badge>
        <Badge variant="destructive">Destructive</Badge>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <StatusBadge
          tone="success"
          pulse
        >
          Активен
        </StatusBadge>
        <StatusBadge
          tone="warning"
          pulse
        >
          Редактирует: Анна К.
        </StatusBadge>
        <StatusBadge tone="error">Ошибка экспорта</StatusBadge>
        <StatusBadge tone="info">Синхронизация</StatusBadge>
        <StatusBadge tone="neutral">Черновик</StatusBadge>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <Avatar>
          <AvatarFallback>АК</AvatarFallback>
        </Avatar>
        <Avatar>
          <AvatarFallback>ДВ</AvatarFallback>
        </Avatar>
        <Logo />
        <KbdGroup>
          <Kbd>⌘</Kbd>
          <Kbd>⇧</Kbd>
          <Kbd>P</Kbd>
        </KbdGroup>
      </div>
    </div>
  ),
}

export const SkeletonAndEmptyState: Story = {
  render: () => (
    <div className="grid max-w-2xl gap-6">
      <div className="flex items-center gap-4 rounded-xl border border-border p-4">
        <Skeleton className="size-12 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-3 w-72" />
        </div>
      </div>

      <EmptyState
        variant="card"
        icon={InboxIcon}
        title="Шаблонов пока нет"
        description="Создайте первый шаблон презентации или импортируйте готовый файл PPTX."
        actions={
          <Button
            size="sm"
            onClick={() => toast.info('Создание шаблона')}
          >
            <PlusIcon className="size-4" />
            Создать шаблон
          </Button>
        }
      />
    </div>
  ),
}

export const PageStateError: Story = {
  render: () => (
    <PageState
      className="min-h-[360px] rounded-xl border border-border"
      tone="destructive"
      icon={AlertTriangleIcon}
      title="Не удалось загрузить данные"
      description="Сервер не ответил вовремя. Проверьте подключение и повторите попытку."
      actions={
        <div className="flex justify-center">
          <Button
            size="sm"
            onClick={() => toast.info('Повторный запрос...')}
          >
            <RefreshCwIcon className="size-4" />
            Повторить
          </Button>
        </div>
      }
    />
  ),
}
