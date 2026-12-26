import { t, type Dictionary } from 'intlayer'

export default {
  key: 'dashboard-page',
  content: {
    title: t({ ru: 'Аналитика', en: 'Analytics' }),
    subtitle: t({
      ru: 'Генерация презентаций, загрузка по отделам и востребованность шаблонов',
      en: 'Deck generation volume, team workload, and template adoption',
    }),
    range7d: t({ ru: '7 дн.', en: '7d' }),
    range30d: t({ ru: '30 дн.', en: '30d' }),
    range90d: t({ ru: '90 дн.', en: '90d' }),
    periodAriaLabel: t({ ru: 'Период аналитики', en: 'Analytics period' }),
    vsPreviousPeriod: t({ ru: 'к прошлому периоду', en: 'vs previous period' }),

    kpiGenerations: t({ ru: 'Сгенерировано презентаций', en: 'Decks generated' }),
    kpiActiveTemplates: t({ ru: 'Активных шаблонов', en: 'Active templates' }),
    kpiRenderLatency: t({ ru: 'Среднее время сборки', en: 'Avg. build time' }),
    kpiExportRate: t({ ru: 'Успешных экспортов', en: 'Export success' }),

    activityTitle: t({ ru: 'Динамика генераций и экспортов', en: 'Generation & export activity' }),
    activityDescription: t({
      ru: 'Нажмите на серию в легенде, чтобы скрыть или показать её на графике',
      en: 'Click a series in the legend to toggle its visibility',
    }),
    seriesGenerated: t({ ru: 'Сгенерировано', en: 'Generated' }),
    seriesExported: t({ ru: 'Экспортировано', en: 'Exported' }),
    seriesReviewed: t({ ru: 'Согласовано', en: 'Approved' }),

    departmentsTitle: t({ ru: 'Активность по отделам', en: 'Activity by department' }),
    departmentsDescription: t({
      ru: 'Сравнение опубликованных презентаций и черновиков на проверке',
      en: 'Published decks compared with drafts currently in review',
    }),
    barModeGrouped: t({ ru: 'Сравнение', en: 'Grouped' }),
    barModeStacked: t({ ru: 'Накопление', en: 'Stacked' }),
    barModeAriaLabel: t({ ru: 'Режим отображения столбцов', en: 'Bar layout mode' }),
    seriesPublished: t({ ru: 'Опубликовано', en: 'Published' }),
    seriesInReview: t({ ru: 'На проверке', en: 'In review' }),

    categoriesTitle: t({ ru: 'Распределение по категориям', en: 'Distribution by category' }),
    categoriesDescription: t({
      ru: 'Доля каждого направления в общем объёме документов',
      en: 'Share of each category across all generated documents',
    }),
    donutCenterLabel: t({ ru: 'Всего', en: 'Total' }),

    topTemplatesTitle: t({ ru: 'Популярные шаблоны', en: 'Top templates' }),
    topTemplatesDescription: t({
      ru: 'Шаблоны с наибольшим числом генераций за выбранный период',
      en: 'Most frequently generated templates in the selected period',
    }),
    generationsUnit: t({ ru: 'генераций', en: 'runs' }),
  },
} satisfies Dictionary
