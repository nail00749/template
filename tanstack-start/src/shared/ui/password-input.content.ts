import { t, type Dictionary } from 'intlayer'

export default {
  key: 'shared-ui-password-input',
  content: {
    show: t({ ru: 'Показать пароль', en: 'Show password' }),
    hide: t({ ru: 'Скрыть пароль', en: 'Hide password' }),
  },
} satisfies Dictionary
