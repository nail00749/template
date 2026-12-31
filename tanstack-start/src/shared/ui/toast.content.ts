import { t, type Dictionary } from 'intlayer'

export default {
  key: 'shared-ui-toast',
  content: {
    viewportLabel: t({ ru: 'Уведомления', en: 'Notifications' }),
    closeLabel: t({ ru: 'Закрыть уведомление', en: 'Close notification' }),
    copyDetails: t({ ru: 'Копировать детали', en: 'Copy details' }),
    copiedDetails: t({ ru: 'Скопировано', en: 'Copied' }),
  },
} satisfies Dictionary
