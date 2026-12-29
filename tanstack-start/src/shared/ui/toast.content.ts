import { t, type Dictionary } from 'intlayer'

export default {
  key: 'shared-ui-toast',
  content: {
    viewportLabel: t({ ru: 'Уведомления', en: 'Notifications' }),
    closeLabel: t({ ru: 'Закрыть уведомление', en: 'Close notification' }),
  },
} satisfies Dictionary
