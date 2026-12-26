import { t, type Dictionary } from 'intlayer'

export default {
  key: 'shared-ui-copy-button',
  content: {
    copy: t({ ru: 'Скопировать', en: 'Copy' }),
    copied: t({ ru: 'Скопировано', en: 'Copied' }),
    failed: t({ ru: 'Не удалось скопировать', en: 'Failed to copy' }),
  },
} satisfies Dictionary
