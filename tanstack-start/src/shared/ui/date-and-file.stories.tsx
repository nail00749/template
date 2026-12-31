import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { DateRange } from 'react-day-picker'
import { Calendar } from './calendar'
import { DatePicker } from './date-picker'
import { DateRangePicker } from './date-range-picker'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from './field'
import { FileDropzone } from './file-dropzone'
import { toast } from './toast'

const meta = {
  title: 'Inputs/Date, Calendar & FileDropzone',
  tags: ['autodocs'],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const DatePickers: Story = {
  render: function DatePickersDemo() {
    const [date, setDate] = useState<Date | undefined>(() => new Date('2026-12-30T12:00:00Z'))
    const [range, setRange] = useState<DateRange | undefined>(() => ({
      from: new Date('2026-12-20T12:00:00Z'),
      to: new Date('2026-12-30T12:00:00Z'),
    }))

    return (
      <FieldGroup className="max-w-md">
        <Field>
          <FieldLabel htmlFor="sb-date-picker">Дата публикации</FieldLabel>
          <DatePicker
            id="sb-date-picker"
            value={date}
            onChange={setDate}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="sb-date-range">Период отчёта (DateRangePicker)</FieldLabel>
          <DateRangePicker
            id="sb-date-range"
            value={range}
            onChange={setRange}
          />
          <FieldDescription>Поддерживает очистку и выбор диапазона дат.</FieldDescription>
        </Field>

        <Field data-invalid>
          <FieldLabel htmlFor="sb-date-invalid">Дедлайн (состояние ошибки)</FieldLabel>
          <DatePicker
            id="sb-date-invalid"
            aria-invalid
          />
          <FieldError errors={[{ message: 'Укажите дату дедлайна' }]} />
        </Field>
      </FieldGroup>
    )
  },
}

export const InlineCalendar: Story = {
  render: function InlineCalendarDemo() {
    const [selected, setSelected] = useState<Date | undefined>(
      () => new Date('2026-12-30T12:00:00Z'),
    )
    return (
      <div className="w-fit rounded-xl border border-border bg-card p-2">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={setSelected}
        />
      </div>
    )
  },
}

export const FileDropzones: Story = {
  render: function FileDropzonesDemo() {
    const [singleFile, setSingleFile] = useState<File | null>(null)
    const [multiFiles, setMultiFiles] = useState<File[]>([])

    return (
      <div className="grid max-w-xl gap-6">
        <Field>
          <FieldLabel>Один файл (PDF / PPTX до 5 МБ)</FieldLabel>
          <FileDropzone
            value={singleFile}
            onValueChange={setSingleFile}
            allowedExtensions={['.pdf', '.pptx']}
            maxSize={5 * 1024 * 1024}
            onReject={(rejection) => toast.error(rejection.message)}
          />
        </Field>

        <Field>
          <FieldLabel>Несколько файлов (до 4 изображений)</FieldLabel>
          <FileDropzone
            multiple
            maxFiles={4}
            value={multiFiles}
            onValueChange={setMultiFiles}
            accept="image/*"
            onReject={(rejection) => toast.warning(rejection.message)}
          />
        </Field>
      </div>
    )
  },
}
