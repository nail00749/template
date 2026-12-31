import type { Meta, StoryObj } from '@storybook/react-vite'
import { UiKitChartsSection } from './UiKitChartsSection'

const meta = {
  title: 'Charts/All 12 Charts Showcase',
  component: UiKitChartsSection,
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
  },
} satisfies Meta<typeof UiKitChartsSection>

export default meta
type Story = StoryObj<typeof meta>

export const InteractiveGallery: Story = {}
