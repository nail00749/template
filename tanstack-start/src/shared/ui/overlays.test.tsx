import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from './alert-dialog'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from './drawer'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs'

afterEach(cleanup)

describe('Base UI primitives', () => {
  it('renders Base UI Drawer with bottom sheet semantics and closes cleanly', async () => {
    render(
      <Drawer direction="bottom">
        <DrawerTrigger>Открыть шторку</DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Настройки фильтров</DrawerTitle>
            <DrawerDescription>Выберите параметры отображения</DrawerDescription>
          </DrawerHeader>
          <DrawerFooter>
            <DrawerClose>Готово</DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Открыть шторку' }))

    const dialog = await screen.findByRole('dialog', { name: 'Настройки фильтров' })
    expect(dialog.getAttribute('data-swipe-direction')).toBe('down')

    fireEvent.click(screen.getByRole('button', { name: 'Готово' }))
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Настройки фильтров' })).toBeNull()
    })
  })

  it('binds AlertDialogTitle to AlertDialogPrimitive context', async () => {
    render(
      <AlertDialog>
        <AlertDialogTrigger>Удалить</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Подтвердите удаление</AlertDialogTitle>
            <AlertDialogDescription>Действие необратимо</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction>Подтвердить</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Удалить' }))
    expect(await screen.findByRole('alertdialog', { name: 'Подтвердите удаление' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Отмена' }))
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog', { name: 'Подтвердите удаление' })).toBeNull()
    })
  })

  it('renders Select chevron cleanly without injected Base UI triangle glyph', async () => {
    render(
      <Select defaultValue="ru">
        <SelectTrigger aria-label="Язык">
          <SelectValue>Русский</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ru">Русский</SelectItem>
          <SelectItem value="en">English</SelectItem>
        </SelectContent>
      </Select>,
    )

    const trigger = screen.getByRole('combobox', { name: 'Язык' })
    expect(trigger.textContent).not.toContain('▼')
    expect(trigger.querySelector('[data-slot="select-icon"] svg')).toBeTruthy()

    fireEvent.click(trigger)
    expect(await screen.findByRole('option', { name: 'English' })).toBeTruthy()
  })

  it('renders Tabs with animated indicator and switches panels', () => {
    render(
      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">Общие</TabsTrigger>
          <TabsTrigger value="security">Безопасность</TabsTrigger>
        </TabsList>
        <TabsContent value="general">Содержимое общих настроек</TabsContent>
        <TabsContent value="security">Содержимое безопасности</TabsContent>
      </Tabs>,
    )

    expect(document.querySelector('[data-slot="tabs-indicator"]')).toBeTruthy()
    expect(screen.getByText('Содержимое общих настроек')).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: 'Безопасность' }))
    expect(screen.getByText('Содержимое безопасности')).toBeTruthy()
  })
})
