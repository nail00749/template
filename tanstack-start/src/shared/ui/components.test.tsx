import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { InboxIcon } from 'lucide-react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './accordion'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './collapsible'
import { CommandPalette } from './command-palette'
import { CopyButton } from './copy-button'
import { DateRangePicker } from './date-range-picker'
import { EmptyState } from './empty-state'
import { PasswordInput } from './password-input'
import { resolveSidebarState } from './sidebar-cookie'
import { Toggle } from './toggle'
import { ToggleGroup, ToggleGroupItem } from './toggle-group'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('Template UI primitives', () => {
  it('toggles Accordion panels cleanly', () => {
    render(
      <Accordion>
        <AccordionItem value="item-1">
          <AccordionTrigger>Как работает кэш?</AccordionTrigger>
          <AccordionContent>Данные кэшируются на 30 секунд.</AccordionContent>
        </AccordionItem>
      </Accordion>,
    )

    const trigger = screen.getByRole('button', { name: 'Как работает кэш?' })
    fireEvent.click(trigger)
    expect(screen.getByText('Данные кэшируются на 30 секунд.')).toBeTruthy()
  })

  it('toggles Collapsible content', () => {
    render(
      <Collapsible>
        <CollapsibleTrigger>Подробности</CollapsibleTrigger>
        <CollapsibleContent>Скрытый блок</CollapsibleContent>
      </Collapsible>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Подробности' }))
    expect(screen.getByText('Скрытый блок')).toBeTruthy()
  })

  it('handles Toggle and ToggleGroup selection', () => {
    const onValueChange = vi.fn()
    render(
      <>
        <Toggle aria-label="Жирный">B</Toggle>
        <ToggleGroup
          defaultValue={['grid']}
          onValueChange={onValueChange}
        >
          <ToggleGroupItem value="grid">Сетка</ToggleGroupItem>
          <ToggleGroupItem value="list">Список</ToggleGroupItem>
        </ToggleGroup>
      </>,
    )

    const bold = screen.getByRole('button', { name: 'Жирный' })
    fireEvent.click(bold)
    expect(bold.getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'Список' }))
    expect(onValueChange).toHaveBeenCalledWith(['list'], expect.anything())
  })

  it('copies text via CopyButton and updates pressed feedback', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })

    render(
      <CopyButton
        value="tpl-12345"
        showToast={false}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Скопировать' }))

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('tpl-12345')
      expect(screen.getByRole('button', { name: 'Скопировано' })).toBeTruthy()
    })
  })

  it('renders EmptyState with icon, description, and actions', () => {
    render(
      <EmptyState
        icon={InboxIcon}
        title="Список пуст"
        description="Добавьте первый элемент"
        variant="card"
        actions={<button type="button">Добавить</button>}
      />,
    )

    expect(screen.getByRole('status')).toBeTruthy()
    expect(screen.getByText('Список пуст')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Добавить' })).toBeTruthy()
  })

  it('opens CommandPalette via Cmd+K, filters items, and executes Enter selection', async () => {
    const onTemplates = vi.fn()
    const onTheme = vi.fn()

    render(
      <CommandPalette
        items={[
          { id: '1', label: 'Шаблоны', group: 'Навигация', onSelect: onTemplates },
          { id: '2', label: 'Сменить тему', group: 'Действия', onSelect: onTheme },
        ]}
      />,
    )

    fireEvent.keyDown(window, { key: 'k', metaKey: true })

    const input = await screen.findByPlaceholderText('Найти раздел или команду...')
    fireEvent.change(input, { target: { value: 'тему' } })
    expect(screen.queryByRole('option', { name: 'Шаблоны' })).toBeNull()
    expect(screen.getByRole('option', { name: 'Сменить тему' })).toBeTruthy()

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onTheme).toHaveBeenCalledOnce()
  })

  it('toggles PasswordInput visibility', () => {
    render(<PasswordInput aria-label="Пароль" />)

    const input = screen.getByLabelText('Пароль')
    expect(input.getAttribute('type')).toBe('password')

    fireEvent.click(screen.getByRole('button', { name: 'Показать пароль' }))
    expect(input.getAttribute('type')).toBe('text')

    fireEvent.click(screen.getByRole('button', { name: 'Скрыть пароль' }))
    expect(input.getAttribute('type')).toBe('password')
  })

  it('formats and clears selected DateRangePicker value', () => {
    const onChange = vi.fn()
    render(
      <DateRangePicker
        value={{ from: new Date(2026, 0, 10), to: new Date(2026, 0, 20) }}
        onChange={onChange}
      />,
    )

    expect(screen.getByText('10.01.2026 — 20.01.2026')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Очистить период' }))
    expect(onChange).toHaveBeenCalledWith(undefined)
  })

  it('resolves sidebar cookie state with expanded default', () => {
    expect(resolveSidebarState(undefined)).toBe(true)
    expect(resolveSidebarState('false')).toBe(false)
    expect(resolveSidebarState(false)).toBe(false)
    expect(resolveSidebarState('true')).toBe(true)
    expect(resolveSidebarState('invalid')).toBe(true)
  })
})
