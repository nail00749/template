import { t, type Dictionary } from 'intlayer'

export default {
  key: 'shared-ui-number-field',
  content: {
    decrement: t({ ru: 'Уменьшить значение', en: 'Decrease value' }),
    increment: t({ ru: 'Увеличить значение', en: 'Increase value' }),
  },
} satisfies Dictionary
