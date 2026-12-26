import { t, type Dictionary } from 'intlayer'

export default {
  key: 'shared-ui-file-dropzone',
  content: {
    title: t({
      ru: 'Перетащите файл сюда или нажмите для выбора',
      en: 'Drag and drop a file here, or click to browse',
    }),
    titleMultiple: t({
      ru: 'Перетащите файлы сюда или нажмите для выбора',
      en: 'Drag and drop files here, or click to browse',
    }),
    dropActive: t({
      ru: 'Отпустите файл для загрузки',
      en: 'Drop file to upload',
    }),
    dropActiveMultiple: t({
      ru: 'Отпустите файлы для загрузки',
      en: 'Drop files to upload',
    }),
    choose: t({ ru: 'Выбрать файл', en: 'Choose file' }),
    replace: t({ ru: 'Заменить', en: 'Replace' }),
    addMore: t({ ru: 'Добавить ещё', en: 'Add more' }),
    remove: t({ ru: 'Удалить файл {{name}}', en: 'Remove file {{name}}' }),
    invalidType: t({
      ru: 'Выбран файл недопустимого формата',
      en: 'The selected file has an unsupported format',
    }),
    tooLarge: t({
      ru: 'Файл превышает максимальный размер {{maxSize}}',
      en: 'File exceeds the maximum size of {{maxSize}}',
    }),
    tooManyFiles: t({
      ru: 'Можно загрузить не более {{maxFiles}} файлов',
      en: 'You can upload up to {{maxFiles}} files',
    }),
    maxSizeHint: t({ ru: 'До {{maxSize}}', en: 'Up to {{maxSize}}' }),
    uploading: t({ ru: 'Загрузка…', en: 'Uploading…' }),
    uploaded: t({ ru: 'Загружено', en: 'Uploaded' }),
    cancelUpload: t({ ru: 'Отменить загрузку', en: 'Cancel upload' }),
  },
} satisfies Dictionary
