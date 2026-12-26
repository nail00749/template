import { t, type Dictionary } from 'intlayer'

export default {
  key: 'shared-ui-command-palette',
  content: {
    title: t({ ru: 'Быстрые действия', en: 'Quick actions' }),
    description: t({
      ru: 'Поиск разделов и быстрых команд',
      en: 'Search pages and quick commands',
    }),
    placeholder: t({ ru: 'Найти раздел или команду...', en: 'Search a page or command...' }),
    triggerLabel: t({ ru: 'Поиск...', en: 'Search...' }),
    empty: t({ ru: 'Ничего не найдено', en: 'No matching commands' }),
  },
} satisfies Dictionary
