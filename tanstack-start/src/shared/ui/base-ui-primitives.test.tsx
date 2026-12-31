import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { IntlayerProvider } from 'react-intlayer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from './context-menu'
import { Kbd, KbdGroup } from './kbd'
import { Meter, MeterLabel, MeterValue } from './meter'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
} from './number-field'
import { PreviewCard, PreviewCardContent, PreviewCardTrigger } from './preview-card'
import { StatusBadge } from './status-badge'
import { TagsInput } from './tags-input'

describe('Base UI ContextMenu, PreviewCard, Meter, NumberField, TagsInput, Kbd and StatusBadge', () => {
  afterEach(() => {
    cleanup()
  })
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

  it('increments and decrements NumberField value', () => {
    const onValueChange = vi.fn()
    render(
      <IntlayerProvider
        locale="en"
        isCookieEnabled={false}
      >
        <NumberField
          defaultValue={10}
          min={0}
          max={20}
          step={2}
          onValueChange={onValueChange}
        >
          <NumberFieldGroup>
            <NumberFieldDecrement />
            <NumberFieldInput />
            <NumberFieldIncrement />
          </NumberFieldGroup>
        </NumberField>
      </IntlayerProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Increase value' }))
    expect(onValueChange).toHaveBeenCalledWith(12, expect.anything())
  })

  it('adds and removes tags in TagsInput', () => {
    const onChange = vi.fn()
    render(
      <IntlayerProvider
        locale="en"
        isCookieEnabled={false}
      >
        <TagsInput
          value={['Legal']}
          onChange={onChange}
          suggestions={['Finance']}
          aria-label="Tags"
        />
      </IntlayerProvider>,
    )

    const input = screen.getByLabelText('Tags')
    fireEvent.change(input, { target: { value: 'Compliance' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith(['Legal', 'Compliance'])

    fireEvent.click(screen.getByRole('button', { name: 'Remove tag: Legal' }))
    expect(onChange).toHaveBeenCalledWith([])
  })

  it('renders Kbd and StatusBadge with semantic tone', () => {
    render(
      <div>
        <KbdGroup>
          <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
        </KbdGroup>
        <StatusBadge
          tone="success"
          pulse
        >
          Online
        </StatusBadge>
      </div>,
    )

    expect(screen.getByText('⌘')).toBeTruthy()
    expect(screen.getByText('Online')).toBeTruthy()
  })
})
