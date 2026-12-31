import { t, type Dictionary } from 'intlayer'

export default {
  key: 'shared-ui-tags-input',
  content: {
    placeholder: t({ ru: 'Добавить тег…', en: 'Add tag…' }),
    removeTag: t({ ru: 'Удалить тег', en: 'Remove tag' }),
  },
} satisfies Dictionary
