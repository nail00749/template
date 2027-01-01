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
    sectionChartsArea: t({
      ru: 'Area / Line график',
      en: 'Area / Line Chart',
    }),
    chartsAreaSubtitle: t({
      ru: 'Интерактивная легенда, плавная кривая monotoneX и crosshair-тултип',
      en: 'Interactive legend, smooth monotoneX curve, and crosshair tooltip',
    }),
    sectionChartsBar: t({
      ru: 'Bar график по отделам',
      en: 'Department Bar Chart',
    }),
    chartsBarSubtitle: t({
      ru: 'Скруглённые столбцы, адаптивная шкала и плавный морфинг высоты',
      en: 'Rounded bars, responsive band scale, and smooth height morphing',
    }),
    sectionChartsDonut: t({
      ru: 'Donut / Pie график',
      en: 'Donut / Pie Chart',
    }),
    chartsDonutSubtitle: t({
      ru: 'Полярная система координат, подпись итога в центре и легенда',
      en: 'Polar coordinate system, centered total label, and legend',
    }),
    sectionChartsHorizontal: t({
      ru: 'Horizontal Bar (рейтинг)',
      en: 'Horizontal Bar (Ranking)',
    }),
    chartsHorizontalSubtitle: t({
      ru: 'Горизонтальные полосы barX для сравнения топ-шаблонов',
      en: 'Horizontal barX ranking for top templates comparison',
    }),
    sectionChartsStacked: t({
      ru: 'Stacked Bar (по каналам)',
      en: 'Stacked Bar (by Channel)',
    }),
    chartsStackedSubtitle: t({
      ru: 'Накопительные столбцы через stackRowsY: Web + API + Batch',
      en: 'Stacked columns via stackRowsY: Web + API + Batch',
    }),
    sectionChartsScatter: t({
      ru: 'Scatter / Bubble график',
      en: 'Scatter / Bubble Chart',
    }),
    chartsScatterSubtitle: t({
      ru: 'Точки dot: объём слайдов против времени генерации по отделам',
      en: 'Dot marks: slide volume vs generation latency by department',
    }),
    sectionChartsTreemap: t({
      ru: 'Treemap (иерархия долей)',
      en: 'Treemap (Hierarchy)',
    }),
    chartsTreemapSubtitle: t({
      ru: 'Плиточная карта распределения шаблонов по отделам и проектам',
      en: 'Squarified hierarchy map of templates across departments and projects',
    }),
    sectionChartsSunburst: t({
      ru: 'Sunburst (многоуровневый круг)',
      en: 'Sunburst (Radial Hierarchy)',
    }),
    chartsSunburstSubtitle: t({
      ru: 'Концентрические кольца иерархии отделов и подкатегорий',
      en: 'Concentric polar rings breaking down departments into subcategories',
    }),
    sectionChartsTree: t({
      ru: 'Tree (дерево пайплайна)',
      en: 'Tidy Tree (Pipeline Hierarchy)',
    }),
    chartsTreeSubtitle: t({
      ru: 'Дерево узлов и связей модулей платформы с объёмом запусков',
      en: 'Tidy node-link hierarchy of platform modules sized by throughput',
    }),
    sectionChartsSankey: t({
      ru: 'Sankey (потоки генерации)',
      en: 'Sankey Flow Diagram',
    }),
    chartsSankeySubtitle: t({
      ru: 'Потоки от источников (Web/API/Batch) через пайплайн к форматам',
      en: 'Proportional flow from sources through pipelines to output formats',
    }),
    sectionChartsRadar: t({
      ru: 'Radar (профиль метрик)',
      en: 'Radar Profile',
    }),
    chartsRadarSubtitle: t({
      ru: 'Многоосевое сравнение команд по 6 ключевым показателям',
      en: 'Multi-axis polar comparison of teams across 6 key metrics',
    }),
    sectionChartsHeatmap: t({
      ru: 'Heatmap (тепловая карта)',
      en: 'Activity Heatmap',
    }),
    chartsHeatmapSubtitle: t({
      ru: 'Интенсивность генераций по дням недели и временным слотам',
      en: 'Generation intensity across weekdays and time slots',
    }),
    chartsHeading: t({
      ru: 'Графики (@tanstack/charts + svgAnimation)',
      en: 'Charts (@tanstack/charts + svgAnimation)',
    }),
    chartsShuffle: t({
      ru: 'Перемешать данные',
      en: 'Shuffle data',
    }),
    toastSuccess: t({ ru: 'Success тост', en: 'Success toast' }),
    toastError: t({ ru: 'Error тост', en: 'Error toast' }),
    toastInfo: t({ ru: 'Info тост', en: 'Info toast' }),
    toastWarning: t({ ru: 'Warning тост', en: 'Warning toast' }),
    toastPromise: t({ ru: 'Promise тост', en: 'Promise toast' }),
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
    sectionInputs: t({
      ru: 'NumberField, TagsInput, Kbd и StatusBadge',
      en: 'NumberField, TagsInput, Kbd & StatusBadge',
    }),
    numberFieldLabel: t({
      ru: 'Лимит слайдов (потяните за подпись для скраббинга)',
      en: 'Slide limit (drag label to scrub)',
    }),
    tagsLabel: t({ ru: 'Теги и отделы', en: 'Tags & departments' }),
    sectionAbac: t({
      ru: 'ABAC-доступ (SSR + гидратация через __root)',
      en: 'ABAC Authorization (SSR + Hydration via __root)',
    }),
    abacSubtitle: t({
      ru: 'Проверка прав по атрибутам пользователя и сущности, а не только по ролям',
      en: 'Evaluate permissions against user and resource attributes, not just static roles',
    }),
    sectionCrud: t({
      ru: 'CRUD-конструктор по Effect-схеме (React-Admin style)',
      en: 'Schema-Driven CRUD Resource Builder',
    }),
    crudSubtitle: t({
      ru: 'Одна Effect-схема автоматически строит таблицу, форму создания/редактирования и валидацию',
      en: 'A single Effect Schema automatically generates columns, create/edit forms, and validation',
    }),
  },
} satisfies Dictionary
