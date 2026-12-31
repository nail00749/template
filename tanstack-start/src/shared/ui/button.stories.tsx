import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DownloadIcon, SparklesIcon, Trash2Icon } from 'lucide-react'
import { Button, type ButtonLoadingMode } from './button'
import { CopyButton } from './copy-button'

const meta = {
  title: 'UI/Button & CopyButton',
  component: Button,
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'select',
      options: ['default', 'secondary', 'outline', 'ghost', 'destructive', 'link'],
    },
    size: {
      control: 'select',
      options: ['xs', 'sm', 'default', 'lg', 'icon'],
    },
    loadingMode: {
      control: 'select',
      options: ['expand', 'slot', 'circle', 'beam'],
    },
    loading: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
  args: {
    children: 'Сохранить изменения',
    variant: 'default',
    size: 'default',
    loading: false,
    loadingMode: 'expand',
  },
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}

export const Variants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="default">Default</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="outline">Outline</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="destructive">
        <Trash2Icon className="size-4" />
        Destructive
      </Button>
      <Button variant="link">Link</Button>
    </div>
  ),
}

export const LoadingModes: Story = {
  render: function LoadingModesDemo() {
    const [loading, setLoading] = useState(false)
    const modes: readonly { mode: ButtonLoadingMode; label: string; loadingText?: string }[] = [
      { mode: 'expand', label: 'Expand (default)', loadingText: 'Сохраняю...' },
      { mode: 'slot', label: 'Slot (fixed width)' },
      { mode: 'circle', label: 'Circle morph' },
      { mode: 'beam', label: 'Beam shimmer', loadingText: 'Сборка...' },
    ]

    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setLoading((prev) => !prev)}
          >
            <SparklesIcon className="size-3.5" />
            {loading ? 'Остановить загрузку' : 'Запустить все лоадеры'}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {modes.map((item) => (
            <Button
              key={item.mode}
              type="button"
              loading={loading}
              loadingMode={item.mode}
              loadingText={item.loadingText}
              onClick={() => setLoading((prev) => !prev)}
            >
              <DownloadIcon className="size-4" />
              {item.label}
            </Button>
          ))}
        </div>
      </div>
    )
  },
}

export const CopyButtonInteractive: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <CopyButton
        value="bunx @tanstack/cli create my-app"
        label="Copy CLI"
      />
      <CopyButton
        value="https://template.example.com/ui-kit"
        label="Скопировать ссылку"
        variant="default"
      />
    </div>
  ),
}
