import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from './button'
import { toast } from './toast'

const meta = {
  title: 'UI/Toast',
  tags: ['autodocs'],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const InteractiveShowcase: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2.5">
      <Button
        variant="default"
        size="sm"
        onClick={() =>
          toast.success('Шаблон опубликован', {
            description: 'Corporate Q4 Deck v2.4 доступен команде Legal.',
            badge: 'v2.4',
            meta: 'только что',
          })
        }
      >
        Success
      </Button>
      <Button
        variant="destructive"
        size="sm"
        onClick={() =>
          toast.error('Ошибка синхронизации', {
            description: 'Сервер блокировок вернул 503 Service Unavailable.',
            badge: 'ERR_LOCK_503',
            details: 'trace_id=9f2a8c4e-71b0-42c1-a9c3-00182b12e4f0',
            action: {
              label: 'Повторить',
              onClick: () => toast.info('Повторная попытка отправлена'),
            },
          })
        }
      >
        Error + Details
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() =>
          toast.warning('Запись редактируется', {
            description: 'Анна К. сейчас изменяет эту карточку. Форма открыта только для чтения.',
            badge: 'Lock TTL 30s',
          })
        }
      >
        Warning
      </Button>
      <Button
        variant="secondary"
        size="sm"
        onClick={() =>
          toast.info('Доступно обновление', {
            description: 'Загружена новая версия словарей Intlayer.',
            action: {
              label: 'Обновить',
              onClick: () => toast.success('Готово'),
            },
            secondaryAction: {
              label: 'Позже',
              onClick: () => {},
            },
          })
        }
      >
        Info + Actions
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          const task = new Promise<string>((resolve) => {
            setTimeout(() => resolve('Экспортировано 24 слайда'), 1400)
          })
          void toast.promise(task, {
            loading: 'Генерация PPTX...',
            success: (msg) => msg,
            error: 'Не удалось собрать файл',
          })
        }}
      >
        Promise
      </Button>
    </div>
  ),
}
