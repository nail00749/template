import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from './context-menu'
import { Meter, MeterLabel, MeterValue } from './meter'
import { PreviewCard, PreviewCardContent, PreviewCardTrigger } from './preview-card'

describe('Base UI ContextMenu, PreviewCard and Meter', () => {
  it('opens ContextMenu on right-click and invokes item handler', async () => {
    const onDuplicate = vi.fn()
    render(
      <ContextMenu>
        <ContextMenuTrigger>
          <div>Right-click target</div>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onClick={onDuplicate}>Duplicate</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    )

    fireEvent.contextMenu(screen.getByText('Right-click target'))
    const item = await screen.findByRole('menuitem', { name: 'Duplicate' })
    fireEvent.click(item)
    expect(onDuplicate).toHaveBeenCalledTimes(1)
  })

  it('renders Meter with accessible value, label and tone', () => {
    render(
      <Meter
        value={72}
        min={0}
        max={100}
        tone="warning"
      >
        <div className="flex items-center justify-between">
          <MeterLabel>Storage quota</MeterLabel>
          <MeterValue />
        </div>
      </Meter>,
    )

    const meter = screen.getByRole('meter', { name: 'Storage quota' })
    expect(meter.getAttribute('aria-valuenow')).toBe('72')
    expect(meter.getAttribute('data-tone')).toBe('warning')
  })

  it('renders PreviewCard trigger and opens when controlled', async () => {
    render(
      <PreviewCard open>
        <PreviewCardTrigger render={<a href="#doc">Template spec</a>} />
        <PreviewCardContent>Preview card body</PreviewCardContent>
      </PreviewCard>,
    )

    expect(screen.getByText('Template spec')).toBeTruthy()
    expect(await screen.findByText('Preview card body')).toBeTruthy()
  })
})
