import type { Meta, StoryObj } from '@storybook/react-vite'
import { GRADIENT_PRESETS } from './gradient-presets'
import { GradientSurface } from './GradientSurface'

const meta = {
  title: 'Surfaces/GradientSurface',
  component: GradientSurface,
  tags: ['autodocs'],
  argTypes: {
    preset: {
      control: 'select',
      options: GRADIENT_PRESETS.map((p) => p.id),
    },
    animated: { control: 'boolean' },
  },
  args: {
    preset: 'frosted-0700',
    animated: true,
  },
} satisfies Meta<typeof GradientSurface>

export default meta
type Story = StoryObj<typeof meta>

export const Interactive: Story = {
  render: (args) => (
    <div className="overflow-hidden rounded-2xl border border-border">
      <GradientSurface
        {...args}
        className="h-64 w-full"
      />
    </div>
  ),
}

export const AllPresets: Story = {
  render: () => (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {GRADIENT_PRESETS.map((preset) => (
        <div
          key={preset.id}
          className="overflow-hidden rounded-xl border border-border"
        >
          <GradientSurface
            preset={preset.id}
            animated={false}
            className="h-32 w-full"
          />
          <div className="flex items-center justify-between px-3 py-2 text-xs">
            <span className="font-medium text-foreground">{preset.name}</span>
            <span className="font-mono text-muted-foreground">{preset.id}</span>
          </div>
        </div>
      ))}
    </div>
  ),
}
