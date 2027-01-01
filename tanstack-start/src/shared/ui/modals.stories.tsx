import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  AlertTriangleIcon,
  LayersIcon,
  PanelBottomIcon,
  PanelLeftIcon,
  PanelRightIcon,
  PanelTopIcon,
  ShieldAlertIcon,
  SparklesIcon,
} from 'lucide-react'
import { Schema } from 'effect'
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
import { DialogProvider, useDialog, type DialogProps } from './dialog-provider'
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
import { Form, useAppForm } from './form'
import { ScrollArea } from './scroll-area'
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

const modalFormSchema = Schema.toStandardSchemaV1(
  Schema.Struct({
    title: Schema.Trim.pipe(Schema.check(Schema.isMinLength(3, { message: 'Минимум 3 символа' }))),
    department: Schema.String.pipe(
      Schema.check(Schema.isMinLength(1, { message: 'Выберите отдел' })),
    ),
    slides: Schema.NullOr(
      Schema.Number.pipe(
        Schema.check(
          Schema.isInt(),
          Schema.isGreaterThanOrEqualTo(1, { message: 'Минимум 1 слайд' }),
          Schema.isLessThanOrEqualTo(200, { message: 'Максимум 200 слайдов' }),
        ),
      ),
    ).pipe(Schema.check(Schema.makeFilter((v) => v !== null || 'Укажите число слайдов'))),
  }),
)

interface CustomStackedModalProps {
  level: number
}

function CustomStackedModal({ level, onClose }: DialogProps<CustomStackedModalProps>) {
  const dialog = useDialog()

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Программная модалка #{level}</DialogTitle>
        <DialogDescription>
          Открыта через `useDialog().open(...)`. Поддерживает стек из нескольких диалогов и единый
          `closeAll()`.
        </DialogDescription>
      </DialogHeader>
      <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm text-muted-foreground">
        Глубина стека: <strong className="text-foreground">{level}</strong>
      </div>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={() => onClose('cancelled')}
        >
          Закрыть текущую
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() =>
            dialog.open(CustomStackedModal, `stacked-${level + 1}`, { level: level + 1 })
          }
        >
          <LayersIcon className="size-4" />
          Открыть поверх (#{level + 1})
        </Button>
        {level > 1 && (
          <Button
            type="button"
            variant="destructive"
            onClick={() => dialog.closeAll('dismissed')}
          >
            Закрыть все
          </Button>
        )}
      </DialogFooter>
    </DialogContent>
  )
}

const meta = {
  title: 'Overlays/Modals, Sheets & Drawers',
  tags: ['autodocs'],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

function MobileBottomSheetTrigger() {
  const dialog = useDialog()
  return (
    <Button
      variant="default"
      onClick={() =>
        dialog.open(ConfirmDialog, 'responsive-mobile-preview', {
          title: 'Удалить шаблон (Mobile Bottom Sheet)',
          description:
            'Тот же самый ConfirmDialog, вызванный через useDialog().open(...), на экране < 768px автоматически рендерится как swipeable Bottom Sheet.',
          confirmLabel: 'Удалить',
          confirmVariant: 'destructive',
          onConfirm: async () => {
            await new Promise((resolve) => setTimeout(resolve, 450))
            toast.success('Подтверждено из мобильного Bottom Sheet')
          },
        })
      }
    >
      <PanelBottomIcon className="size-4" />
      Превью на мобилке (Bottom Sheet)
    </Button>
  )
}

export const ResponsiveAdaptiveHook: Story = {
  render: function ResponsiveAdaptiveDemo() {
    const dialog = useDialog()

    return (
      <div className="flex flex-col gap-4">
        <p className="max-w-xl text-sm text-muted-foreground">
          Любая модалка, открытая через <code>useDialog().open(...)</code>, на десктопе (
          <code>&gt;= 768px</code>) открывается как центрированный <code>Dialog</code>, а на мобилке
          (<code>&lt; 768px</code>) — как swipeable <code>Bottom Sheet</code>.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            onClick={() =>
              dialog.open(ConfirmDialog, 'responsive-auto', {
                title: 'Адаптивная модалка',
                description:
                  'Сузьте окно браузера меньше 768px — эта же модалка автоматически переключится в Bottom Sheet со свайпом вниз.',
                confirmLabel: 'Подтвердить',
                confirmVariant: 'default',
                onConfirm: async () => {
                  await new Promise((resolve) => setTimeout(resolve, 400))
                  toast.success('Выполнено')
                },
              })
            }
          >
            <SparklesIcon className="size-4" />
            Авто (ПК = Modal / Mobile = Bottom Sheet)
          </Button>

          <DialogProvider forceMobile>
            <MobileBottomSheetTrigger />
          </DialogProvider>

          <Button
            variant="secondary"
            onClick={() =>
              dialog.open(
                ConfirmDialog,
                'responsive-force-dialog',
                {
                  title: 'Всегда центрированная модалка',
                  description:
                    'Вызвано с опцией { mobileVariant: "dialog" } — остаётся модалкой даже на узком экране.',
                  confirmLabel: 'Ок',
                  confirmVariant: 'default',
                  onConfirm: async () => undefined,
                },
                { mobileVariant: 'dialog' },
              )
            }
          >
            Всегда Modal (mobileVariant: &apos;dialog&apos;)
          </Button>
        </div>
      </div>
    )
  },
}

export const DialogWithFormValidation: Story = {
  render: function ModalFormDemo() {
    const [open, setOpen] = useState(false)
    const form = useAppForm({
      defaultValues: {
        title: '',
        department: '',
        slides: null as number | null,
      },
      validators: {
        onSubmit: modalFormSchema,
      },
      onSubmit: async ({ value }) => {
        await new Promise((resolve) => setTimeout(resolve, 350))
        toast.success(`Создан шаблон «${value.title}»`)
        setOpen(false)
        form.reset()
      },
    })

    return (
      <div className="flex flex-wrap items-center gap-3">
        <Dialog
          open={open}
          onOpenChange={setOpen}
        >
          <DialogTrigger
            render={
              <Button>
                <SparklesIcon className="size-4" />
                Модалка с формой и Effect Schema валидацией
              </Button>
            }
          />
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Новый шаблон презентации</DialogTitle>
              <DialogDescription>
                Попробуйте нажать «Создать» с пустыми полями, чтобы проверить валидацию внутри
                модального окна.
              </DialogDescription>
            </DialogHeader>

            <Form
              form={form}
              className="flex flex-col gap-4"
            >
              <form.AppField name="title">
                {(field) => (
                  <field.TextFieldForm
                    label="Название *"
                    placeholder="Corporate Q4 Deck"
                  />
                )}
              </form.AppField>

              <div className="grid gap-4 sm:grid-cols-2">
                <form.AppField name="department">
                  {(field) => (
                    <field.SelectFieldForm
                      label="Отдел *"
                      placeholder="Выберите..."
                      options={[
                        { value: 'legal', label: 'Legal' },
                        { value: 'finance', label: 'Finance' },
                        { value: 'marketing', label: 'Marketing' },
                      ]}
                    />
                  )}
                </form.AppField>

                <form.AppField name="slides">
                  {(field) => (
                    <field.NumberFieldForm
                      label="Слайдов *"
                      mode="integer"
                      placeholder="24"
                    />
                  )}
                </form.AppField>
              </div>

              <DialogFooter>
                <DialogClose render={<Button variant="outline">Отмена</Button>} />
                <form.AppForm>
                  <form.SubmitButton>Создать</form.SubmitButton>
                </form.AppForm>
              </DialogFooter>
            </Form>
          </DialogContent>
        </Dialog>

        <Dialog>
          <DialogTrigger render={<Button variant="outline">Модалка со скроллом</Button>} />
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Политика безопасности и ABAC</DialogTitle>
              <DialogDescription>Длинный контент внутри ScrollArea.</DialogDescription>
            </DialogHeader>
            <ScrollArea className="h-60 rounded-lg border border-border p-3 text-sm text-muted-foreground">
              <div className="space-y-3">
                {Array.from({ length: 10 }, (_, idx) => (
                  <p key={idx}>
                    {idx + 1}. Правило доступа вычисляется на сервере и гидрируется на клиенте.
                    Запрещающие правила (deny) всегда имеют приоритет над разрешающими
                    (fail-closed).
                  </p>
                ))}
              </div>
            </ScrollArea>
            <DialogFooter>
              <DialogClose render={<Button>Понятно</Button>} />
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    )
  },
}

export const ProgrammaticDialogProvider: Story = {
  render: function DialogProviderDemo() {
    const dialog = useDialog()

    return (
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="default"
          onClick={() => dialog.open(CustomStackedModal, 'stacked-1', { level: 1 })}
        >
          <LayersIcon className="size-4" />
          Открыть стек модалок
        </Button>

        <Button
          variant="destructive"
          onClick={() =>
            dialog.open(ConfirmDialog, 'confirm-delete', {
              title: 'Удалить выбранные шаблоны?',
              description:
                'Выбранные 3 записи будут удалены без возможности восстановления. Активные блокировки будут сняты.',
              confirmLabel: 'Удалить 3 записи',
              confirmVariant: 'destructive',
              onConfirm: async () => {
                await new Promise((resolve) => setTimeout(resolve, 650))
                toast.error('3 шаблона удалены')
              },
            })
          }
        >
          <AlertTriangleIcon className="size-4" />
          ConfirmDialog (destructive + async)
        </Button>

        <Button
          variant="outline"
          onClick={() =>
            dialog.open(ConfirmDialog, 'confirm-publish', {
              title: 'Опубликовать новую версию?',
              description: 'Шаблон станет доступен всем сотрудникам отдела Legal и Finance.',
              confirmLabel: 'Опубликовать',
              confirmVariant: 'default',
              onConfirm: async () => {
                await new Promise((resolve) => setTimeout(resolve, 500))
                toast.success('Версия опубликована')
              },
            })
          }
        >
          ConfirmDialog (default)
        </Button>

        <AlertDialog>
          <AlertDialogTrigger
            render={
              <Button variant="secondary">
                <ShieldAlertIcon className="size-4" />
                AlertDialog
              </Button>
            }
          />
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Отозвать все API-токены?</AlertDialogTitle>
              <AlertDialogDescription>
                Текущие интеграции перестанут работать до выпуска новых ключей.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Отмена</AlertDialogCancel>
              <AlertDialogAction onClick={() => toast.warning('Токены отозваны')}>
                Отозвать
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    )
  },
}

export const AllSheetSides: Story = {
  render: () => {
    const sides = [
      { side: 'left' as const, label: 'Sheet слева', icon: PanelLeftIcon },
      { side: 'right' as const, label: 'Sheet справа', icon: PanelRightIcon },
      { side: 'top' as const, label: 'Sheet сверху', icon: PanelTopIcon },
      { side: 'bottom' as const, label: 'Sheet снизу', icon: PanelBottomIcon },
    ]

    return (
      <div className="flex flex-wrap items-center gap-3">
        {sides.map(({ side, label, icon: Icon }) => (
          <Sheet key={side}>
            <SheetTrigger
              render={
                <Button variant="outline">
                  <Icon className="size-4" />
                  {label}
                </Button>
              }
            />
            <SheetContent side={side}>
              <SheetHeader>
                <SheetTitle>{label}</SheetTitle>
                <SheetDescription>
                  Боковая панель `@base-ui/react/dialog` со стороной `side=&quot;{side}&quot;`.
                </SheetDescription>
              </SheetHeader>
              <div className="p-4 text-sm text-muted-foreground">
                Сейчас мобильный `Sidebar` использует именно `Sheet` с `side=&quot;left&quot;`.
              </div>
              <SheetFooter>
                <SheetClose render={<Button variant="outline">Закрыть</Button>} />
              </SheetFooter>
            </SheetContent>
          </Sheet>
        ))}
      </div>
    )
  },
}

export const SwipeableBottomSheetAndDrawers: Story = {
  render: () => {
    const directions = [
      { direction: 'bottom' as const, label: 'Bottom Sheet (свайп вниз)', icon: PanelBottomIcon },
      { direction: 'right' as const, label: 'Drawer справа', icon: PanelRightIcon },
      { direction: 'left' as const, label: 'Drawer слева', icon: PanelLeftIcon },
      { direction: 'top' as const, label: 'Drawer сверху', icon: PanelTopIcon },
    ]

    return (
      <div className="flex flex-wrap items-center gap-3">
        {directions.map(({ direction, label, icon: Icon }) => (
          <Drawer
            key={direction}
            direction={direction}
          >
            <DrawerTrigger
              render={
                <Button variant={direction === 'bottom' ? 'default' : 'outline'}>
                  <Icon className="size-4" />
                  {label}
                </Button>
              }
            />
            <DrawerContent>
              <DrawerHeader>
                <DrawerTitle>{label}</DrawerTitle>
                <DrawerDescription>
                  Нативный `@base-ui/react/drawer` с поддержкой свайпа (`direction=&quot;{direction}
                  &quot;`) и ручкой-индикатором.
                </DrawerDescription>
              </DrawerHeader>
              <div className="px-4 py-3 text-sm text-muted-foreground">
                Потяните за шторку для плавного закрытия жестом.
              </div>
              <DrawerFooter>
                <DrawerClose render={<Button variant="outline">Закрыть</Button>} />
              </DrawerFooter>
            </DrawerContent>
          </Drawer>
        ))}
      </div>
    )
  },
}
