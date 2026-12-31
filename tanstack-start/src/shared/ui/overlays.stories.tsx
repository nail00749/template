import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  CommandIcon,
  CopyIcon,
  EyeIcon,
  FilePlus2Icon,
  LayersIcon,
  PencilIcon,
  SettingsIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  Trash2Icon,
} from 'lucide-react'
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
import { Button } from './button'
import { CommandPalette, type CommandPaletteItem } from './command-palette'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from './context-menu'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './dialog'
import { ConfirmDialog } from './dialog-provider/ConfirmDialog'
import { useDialog } from './dialog-provider'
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
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from './dropdown-menu'
import { GradientSurface } from './gradient-surface'
import { Input } from './input'
import { Kbd, KbdGroup } from './kbd'
import { Label } from './label'
import { Popover, PopoverContent, PopoverTrigger } from './popover'
import { PreviewCard, PreviewCardContent, PreviewCardTrigger } from './preview-card'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from './sheet'
import { toast } from './toast'
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip'

const meta = {
  title: 'Overlays/Dialogs, Menus, Popovers & CommandPalette',
  tags: ['autodocs'],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const DialogsAndConfirm: Story = {
  render: function DialogsDemo() {
    const dialog = useDialog()

    return (
      <div className="flex flex-wrap items-center gap-3">
        <Dialog>
          <DialogTrigger render={<Button variant="default">Открыть Dialog</Button>} />
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Создать новый шаблон</DialogTitle>
              <DialogDescription>
                Укажите базовое название и выберите отдел для доступа по ABAC.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 py-2">
              <div className="grid gap-1.5">
                <Label htmlFor="dlg-title">Название</Label>
                <Input
                  id="dlg-title"
                  defaultValue="Annual Strategy 2027"
                />
              </div>
            </div>
            <DialogFooter>
              <DialogClose render={<Button variant="outline">Отмена</Button>} />
              <DialogClose
                render={<Button onClick={() => toast.success('Шаблон создан')}>Сохранить</Button>}
              />
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog>
          <AlertDialogTrigger render={<Button variant="destructive">AlertDialog</Button>} />
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Удалить шаблон навсегда?</AlertDialogTitle>
              <AlertDialogDescription>
                Это действие нельзя отменить. Все версии и история изменений будут удалены.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Отмена</AlertDialogCancel>
              <AlertDialogAction onClick={() => toast.error('Шаблон удалён')}>
                Удалить
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Button
          variant="outline"
          onClick={() => {
            dialog.open(ConfirmDialog, 'sb-confirm', {
              title: 'Сбросить активную блокировку?',
              description: 'Текущий редактор потеряет право сохранения до повторного захвата.',
              confirmLabel: 'Сбросить блокировку',
              confirmVariant: 'destructive',
              onConfirm: async () => {
                await new Promise((resolve) => setTimeout(resolve, 400))
                toast.warning('Блокировка принудительно снята')
              },
            })
          }}
        >
          useDialog() ConfirmDialog
        </Button>
      </div>
    )
  },
}

export const SheetAndDrawer: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Sheet>
        <SheetTrigger render={<Button variant="outline">Открыть Sheet (справа)</Button>} />
        <SheetContent side="right">
          <SheetHeader>
            <SheetTitle>Настройки экспорта</SheetTitle>
            <SheetDescription>Боковая панель Base UI Sheet с плавным выездом.</SheetDescription>
          </SheetHeader>
          <div className="grid gap-4 p-4">
            <div className="grid gap-1.5">
              <Label htmlFor="sheet-name">Имя файла</Label>
              <Input
                id="sheet-name"
                defaultValue="q4-board-deck.pptx"
              />
            </div>
          </div>
          <SheetFooter>
            <SheetClose render={<Button variant="outline">Закрыть</Button>} />
            <SheetClose
              render={
                <Button onClick={() => toast.success('Настройки сохранены')}>Применить</Button>
              }
            />
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <Drawer>
        <DrawerTrigger render={<Button variant="secondary">Открыть Drawer (снизу)</Button>} />
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Быстрые действия</DrawerTitle>
            <DrawerDescription>Выдвижная нижняя шторка Drawer.</DrawerDescription>
          </DrawerHeader>
          <div className="px-4 py-2 text-sm text-muted-foreground">
            Удобно для мобильных фильтров, превью и подтверждений.
          </div>
          <DrawerFooter>
            <DrawerClose render={<Button variant="outline">Закрыть</Button>} />
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  ),
}

export const DropdownPopoverTooltip: Story = {
  render: function MenusAndPopoversDemo() {
    const [showGrid, setShowGrid] = useState(true)
    const [showGuides, setShowGuides] = useState(false)
    const [density, setDensity] = useState('default')

    return (
      <div className="flex flex-wrap items-center gap-3">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button variant="outline">
                <SlidersHorizontalIcon className="size-4" />
                DropdownMenu
              </Button>
            }
          />
          <DropdownMenuContent className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Отображение</DropdownMenuLabel>
              <DropdownMenuCheckboxItem
                checked={showGrid}
                onCheckedChange={setShowGrid}
              >
                Сетка координат
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={showGuides}
                onCheckedChange={setShowGuides}
              >
                Направляющие
              </DropdownMenuCheckboxItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>Плотность</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={density}
                onValueChange={setDensity}
              >
                <DropdownMenuRadioItem value="compact">Компактная</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="default">Обычная</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="comfortable">Свободная</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => toast.info('Открыты настройки')}>
              <SettingsIcon className="size-4" />
              <span>Настройки</span>
              <DropdownMenuShortcut>⌘,</DropdownMenuShortcut>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Popover>
          <PopoverTrigger render={<Button variant="outline">Popover</Button>} />
          <PopoverContent className="w-72">
            <div className="grid gap-3">
              <div>
                <h4 className="text-sm font-semibold">Быстрый фильтр</h4>
                <p className="text-xs text-muted-foreground">Укажите тег для мгновенной выборки.</p>
              </div>
              <Input placeholder="Например: Legal" />
            </div>
          </PopoverContent>
        </Popover>

        <Tooltip>
          <TooltipTrigger render={<Button variant="secondary">Наведите (Tooltip)</Button>} />
          <TooltipContent side="top">Подсказка Base UI Tooltip</TooltipContent>
        </Tooltip>
      </div>
    )
  },
}

export const ContextMenuAndPreviewCard: Story = {
  render: () => (
    <div className="grid max-w-xl gap-5">
      <ContextMenu>
        <ContextMenuTrigger className="flex h-32 items-center justify-center rounded-xl border border-dashed border-border bg-muted/25 text-sm text-muted-foreground select-none">
          Кликните правой кнопкой мыши по этой области
        </ContextMenuTrigger>
        <ContextMenuContent className="w-52">
          <ContextMenuItem onClick={() => toast.info('Открыт просмотр')}>
            <EyeIcon className="size-4" />
            <span>Просмотр</span>
            <ContextMenuShortcut>⌘O</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem onClick={() => toast.info('Редактирование')}>
            <PencilIcon className="size-4" />
            <span>Редактировать</span>
            <ContextMenuShortcut>⌘E</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem onClick={() => toast.success('Дублировано')}>
            <CopyIcon className="size-4" />
            <span>Дублировать</span>
            <ContextMenuShortcut>⌘D</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem
            variant="destructive"
            onClick={() => toast.error('Удалено')}
          >
            <Trash2Icon className="size-4" />
            <span>Удалить</span>
            <ContextMenuShortcut>⌫</ContextMenuShortcut>
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>

      <div className="flex items-center justify-between rounded-xl border bg-muted/20 p-4">
        <PreviewCard>
          <PreviewCardTrigger
            render={
              <Button
                type="button"
                variant="link"
                className="h-auto p-0 text-sm font-medium"
              >
                Наведите на карточку шаблона
              </Button>
            }
          />
          <PreviewCardContent className="overflow-hidden p-0">
            <GradientSurface
              preset="frosted-0700"
              animated={false}
              className="h-24 w-full"
            />
            <div className="space-y-1 p-3.5">
              <div className="text-sm font-semibold">Corporate Q4 Deck</div>
              <p className="text-xs text-muted-foreground">
                24 слайда · Последнее обновление 2 часа назад · Base UI PreviewCard
              </p>
            </div>
          </PreviewCardContent>
        </PreviewCard>
      </div>
    </div>
  ),
}

export const CommandPaletteDemo: Story = {
  render: function CommandPaletteStory() {
    const [open, setOpen] = useState(false)
    const items: readonly CommandPaletteItem[] = [
      {
        id: 'new-template',
        label: 'Создать шаблон презентации',
        group: 'Действия',
        icon: FilePlus2Icon,
        shortcut: '⌘N',
        keywords: ['create', 'template', 'новый'],
        onSelect: () => toast.success('Создание нового шаблона'),
      },
      {
        id: 'open-charts',
        label: 'Открыть галерею графиков',
        group: 'Навигация',
        icon: SparklesIcon,
        shortcut: 'G C',
        keywords: ['charts', 'графики'],
        onSelect: () => toast.info('Переход к графикам'),
      },
      {
        id: 'manage-abac',
        label: 'Настроить ABAC-политики',
        group: 'Навигация',
        icon: LayersIcon,
        shortcut: 'G A',
        keywords: ['abac', 'права', 'access'],
        onSelect: () => toast.info('Открытие ABAC'),
      },
    ]

    return (
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          onClick={() => setOpen(true)}
        >
          <CommandIcon className="size-4" />
          Открыть CommandPalette
          <KbdGroup className="ml-2">
            <Kbd>⌘</Kbd>
            <Kbd>K</Kbd>
          </KbdGroup>
        </Button>
        <CommandPalette
          open={open}
          onOpenChange={setOpen}
          enableShortcut={false}
          items={items}
        />
      </div>
    )
  },
}
