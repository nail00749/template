import { t, type Dictionary } from 'intlayer'

export default {
  key: 'shared-hooks-unsaved-changes',
  content: {
    confirmMessage: t({
      ru: 'Есть несохранённые изменения. Покинуть страницу без сохранения?',
      en: 'You have unsaved changes. Leave this page without saving?',
    }),
  },
} satisfies Dictionary
