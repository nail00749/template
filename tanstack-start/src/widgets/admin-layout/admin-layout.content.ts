import { t, type Dictionary } from 'intlayer'

export default {
  key: 'admin-layout',
  content: {
    dashboard: t({ ru: 'Аналитика', en: 'Analytics' }),
    templates: t({ ru: 'Шаблоны', en: 'Templates' }),
    uiKit: t({ ru: 'UI-кит', en: 'UI Kit' }),
    template: t({ ru: 'Шаблон', en: 'Template' }),
    navigation: t({ ru: 'Навигация', en: 'Navigation' }),
    actions: t({ ru: 'Действия', en: 'Actions' }),
    toggleTheme: t({ ru: 'Переключить тему', en: 'Toggle theme' }),
    switchLanguage: t({ ru: 'Переключить язык (RU / EN)', en: 'Switch language (RU / EN)' }),
    logout: t({ ru: 'Выйти', en: 'Log out' }),
    adminPanel: t({ ru: 'Панель администратора', en: 'Admin panel' }),
  },
} satisfies Dictionary
