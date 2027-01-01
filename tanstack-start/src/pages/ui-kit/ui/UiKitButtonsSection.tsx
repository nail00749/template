import { useState } from 'react'
import { useIntlayer } from 'react-intlayer'
import { Button, type ButtonLoadingMode } from '@/shared/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card'
import { CopyButton } from '@/shared/ui/copy-button'
import { toast } from '@/shared/ui/toast'

export function UiKitButtonsSection() {
  const content = useIntlayer('ui-kit-page')
  const [loadingModes, setLoadingModes] = useState<Record<ButtonLoadingMode, boolean>>({
    expand: false,
    slot: false,
    circle: false,
    beam: false,
  })

  const triggerLoadingDemo = (mode: ButtonLoadingMode, doneLabel: string) => {
    setLoadingModes((prev) => ({ ...prev, [mode]: true }))
    window.setTimeout(() => {
      setLoadingModes((prev) => ({ ...prev, [mode]: false }))
      toast.success(doneLabel, { badge: mode })
    }, 1700)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{content.sectionButtons}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button">Primary</Button>
          <Button
            type="button"
            variant="secondary"
          >
            Secondary
          </Button>
          <Button
            type="button"
            variant="outline"
          >
            Outline
          </Button>
          <Button
            type="button"
            variant="ghost"
          >
            Ghost
          </Button>
          <Button
            type="button"
            variant="destructive"
          >
            Destructive
          </Button>
          <Button
            type="button"
            loading
          >
            Loading
          </Button>
          <CopyButton
            value="bun run gvozdla -- create ./my-app"
            variant="outline"
            label="Copy CLI"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t pt-4">
          <span className="mr-1 text-xs font-medium text-muted-foreground">
            Loading-режимы (кликни):
          </span>
          <Button
            type="button"
            size="sm"
            loading={loadingModes.expand}
            loadingMode="expand"
            loadingText="Сохранение…"
            onClick={() => triggerLoadingDemo('expand', 'Сохранено (expand)')}
          >
            Expand (Spring Pill)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            loading={loadingModes.slot}
            loadingMode="slot"
            loadingText="Публикация…"
            onClick={() => triggerLoadingDemo('slot', 'Опубликовано (slot)')}
          >
            Slot (Vertical Roll)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            loading={loadingModes.circle}
            loadingMode="circle"
            onClick={() => triggerLoadingDemo('circle', 'Готово (circle)')}
          >
            Circle (Morph)
          </Button>
          <Button
            type="button"
            size="sm"
            loading={loadingModes.beam}
            loadingMode="beam"
            loadingText="Экспорт…"
            onClick={() => triggerLoadingDemo('beam', 'Экспорт завершён (beam)')}
          >
            Beam (Sweep)
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t pt-4">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              toast.success('Шаблон опубликован', {
                badge: 'v2.4.1',
                description: 'Изменения синхронизированы для всех участников команды.',
                action: {
                  label: 'Открыть',
                  onClick: () => toast.info('Открыт просмотр версии v2.4.1'),
                },
              })
            }
          >
            {content.toastSuccess}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              toast.error('Ошибка синхронизации', {
                badge: 'HTTP 503',
                description: 'Сервер временно недоступен. Приоритет high (role="alert").',
                details: 'trace_id=req_8f92a1c0 · region=eu-central',
                action: {
                  label: 'Повторить',
                  onClick: () => toast.success('Синхронизация восстановлена'),
                },
                secondaryAction: {
                  label: 'Игнорировать',
                  onClick: () => undefined,
                },
              })
            }
          >
            {content.toastError}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              toast.warning('Квота почти заполнена', {
                badge: '88% / 10 GB',
                description: 'Очистите устаревшие черновики или расширьте тариф.',
                action: {
                  label: 'Управление квотой',
                  onClick: () => toast.info('Открыт раздел квот'),
                },
              })
            }
          >
            {content.toastWarning}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              toast.info('Обновление шаблона доступно', {
                badge: 'Новое',
                description: 'Добавлены новые поля для юридического согласования.',
                action: {
                  label: 'Обновить',
                  onClick: () => toast.success('Обновление применено'),
                },
              })
            }
          >
            {content.toastInfo}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              const task = new Promise<{ count: number }>((resolve) => {
                window.setTimeout(() => resolve({ count: 14 }), 1400)
              })
              void toast.promise(task, {
                loading: {
                  title: 'Экспорт презентаций...',
                  description: 'Собираем слайды и метаданные в архив.',
                  badge: 'ZIP',
                },
                success: (res) => ({
                  title: `Экспортировано ${res.count} файлов`,
                  description: 'Архив готов к скачиванию.',
                  badge: 'Готово',
                }),
                error: 'Не удалось собрать архив',
              })
            }}
          >
            {content.toastPromise}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
