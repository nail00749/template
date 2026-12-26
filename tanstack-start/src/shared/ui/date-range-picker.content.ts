import { t, type Dictionary } from 'intlayer'

export default {
  key: 'shared-ui-date-range-picker',
  content: {
    chooseRange: t({ ru: 'Выберите период', en: 'Select date range' }),
    clearRange: t({ ru: 'Очистить период', en: 'Clear date range' }),
  },
} satisfies Dictionary
