import { t, type Dictionary } from 'intlayer'

export default {
  key: 'theme-switcher',
  content: {
    label: t({ ru: 'Переключить тему', en: 'Toggle theme' }),
    switchToDark: t({ ru: 'Включить тёмную тему', en: 'Switch to dark theme' }),
    switchToLight: t({ ru: 'Включить светлую тему', en: 'Switch to light theme' }),
  },
} satisfies Dictionary
