import { t, type Dictionary } from 'intlayer'

export default {
  key: 'ui-kit-page',
  content: {
    title: t({ ru: 'UI-кит шаблона', en: 'Template UI Kit' }),
    subtitle: t({
      ru: 'Интерактивная витрина компонентов Base UI, DataGrid, Toast и градиентных поверхностей',
      en: 'Interactive showcase of Base UI primitives, DataGrid, native Toast and gradient surfaces',
    }),
    backToDashboard: t({ ru: 'В панель', en: 'Dashboard' }),
    sectionButtons: t({
      ru: 'Кнопки, бейджи и уведомления (Base UI Toast)',
      en: 'Buttons, Badges & Native Toast',
    }),
    sectionOverlays: t({
      ru: 'ContextMenu, PreviewCard и Meter',
      en: 'ContextMenu, PreviewCard & Meter',
    }),
    sectionGrid: t({
      ru: 'DataGrid: плавающие bulk-действия и сохранение колонок',
      en: 'DataGrid: Floating Bulk Actions & Column Persistence',
    }),
    sectionGuard: t({ ru: 'Хук защиты несохранённых изменений', en: 'Unsaved Changes Guard Hook' }),
    sectionSurfaces: t({ ru: 'GradientSurface (WebGL)', en: 'GradientSurface (WebGL)' }),
    toastSuccess: t({ ru: 'Success тост', en: 'Success toast' }),
    toastError: t({ ru: 'Error тост', en: 'Error toast' }),
    toastInfo: t({ ru: 'Info тост', en: 'Info toast' }),
    toastWarning: t({ ru: 'Warning тост', en: 'Warning toast' }),
    contextMenuHint: t({
      ru: 'Кликните правой кнопкой мыши по этой области',
      en: 'Right-click anywhere inside this surface',
    }),
    previewTrigger: t({ ru: 'Наведите на карточку шаблона', en: 'Hover to preview template card' }),
    meterStorage: t({ ru: 'Хранилище шаблонов', en: 'Template storage' }),
    meterQuota: t({ ru: 'Квота API', en: 'API quota' }),
    meterHealth: t({ ru: 'Состояние кластера', en: 'Cluster health' }),
    archiveSelected: t({ ru: 'Архивировать', en: 'Archive' }),
    exportSelected: t({ ru: 'Экспорт CSV', en: 'Export CSV' }),
    dirtyToggleLabel: t({
      ru: 'Симулировать несохранённые изменения (попробуйте перейти на другую страницу)',
      en: 'Simulate unsaved changes (try navigating away to trigger the guard)',
    }),
    dirtyActive: t({ ru: 'Есть несохранённые правки', en: 'Unsaved changes active' }),
    dirtyClean: t({ ru: 'Форма чистая', en: 'Form clean' }),
  },
} satisfies Dictionary
