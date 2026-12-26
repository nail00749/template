import { t, type Dictionary } from 'intlayer'

export default {
  key: 'login-page',
  content: {
    brand: t({ ru: 'Proback Legal', en: 'Proback Legal' }),
    title: t({ ru: 'Вход в систему', en: 'Sign in' }),
    subtitle: t({
      ru: 'Используйте корпоративную учётную запись для доступа к панели управления.',
      en: 'Use your corporate account to access the admin workspace.',
    }),
    corporateLogin: t({
      ru: 'Войти через корпоративный аккаунт',
      en: 'Sign in with your corporate account',
    }),
    ssoNote: t({
      ru: 'Авторизация проходит через защищённый корпоративный OIDC-провайдер. Учётные данные не сохраняются в браузере.',
      en: 'Authentication is handled by your corporate OIDC provider. Credentials are never stored in the browser.',
    }),
    panelHeadline: t({
      ru: 'Шаблоны, разметка слайдов и аналитика в одном пространстве',
      en: 'Templates, slide structure, and analytics in one workspace',
    }),
    panelDescription: t({
      ru: 'Единая платформа для управления корпоративными презентациями и контроля качества документов команды.',
      en: 'A unified platform for managing corporate decks and monitoring document quality across teams.',
    }),
    panelFooter: t({
      ru: 'Корпоративная платформа управления шаблонами',
      en: 'Enterprise presentation template platform',
    }),
  },
} satisfies Dictionary
