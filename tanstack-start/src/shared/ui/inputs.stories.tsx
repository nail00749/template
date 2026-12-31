import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from './field'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldScrubArea,
} from './number-field'
import { TagsInput } from './tags-input'

const meta = {
  title: 'Inputs/NumberField & TagsInput',
  tags: ['autodocs'],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const NumberFieldScrubbing: Story = {
  render: function NumberFieldDemo() {
    const [slides, setSlides] = useState<number | null>(24)
    const [price, setPrice] = useState<number | null>(149.5)

    return (
      <FieldGroup className="max-w-md">
        <NumberField
          value={slides}
          onValueChange={setSlides}
          min={1}
          max={200}
        >
          <NumberFieldScrubArea>
            <span className="text-sm font-medium text-foreground">
              Лимит слайдов (потяните за подпись влево/вправо)
            </span>
          </NumberFieldScrubArea>
          <NumberFieldGroup className="w-44">
            <NumberFieldDecrement />
            <NumberFieldInput />
            <NumberFieldIncrement />
          </NumberFieldGroup>
        </NumberField>

        <NumberField
          value={price}
          onValueChange={setPrice}
          min={0}
          step={0.5}
          format={{ style: 'currency', currency: 'USD' }}
        >
          <NumberFieldScrubArea>
            <span className="text-sm font-medium text-foreground">Бюджет ($ USD, шаг 0.5)</span>
          </NumberFieldScrubArea>
          <NumberFieldGroup className="w-44">
            <NumberFieldDecrement />
            <NumberFieldInput />
            <NumberFieldIncrement />
          </NumberFieldGroup>
        </NumberField>
      </FieldGroup>
    )
  },
}

export const TagsInputStates: Story = {
  render: function TagsInputDemo() {
    const [tags, setTags] = useState<string[]>(['Legal', 'Executive'])
    const [limitedTags, setLimitedTags] = useState<string[]>(['Q4', 'Board'])

    return (
      <FieldGroup className="max-w-md">
        <Field>
          <FieldLabel>Теги и отделы (с подсказками и Enter/Backspace)</FieldLabel>
          <TagsInput
            value={tags}
            onChange={setTags}
            suggestions={['Legal', 'Finance', 'Marketing', 'Executive', 'Ops', 'Security']}
            placeholder="Добавить тег..."
          />
          <FieldDescription>Поддерживает стрелки ↑↓, Enter, запятую и Backspace.</FieldDescription>
        </Field>

        <Field data-invalid={limitedTags.length === 0 || undefined}>
          <FieldLabel>Максимум 3 тега</FieldLabel>
          <TagsInput
            value={limitedTags}
            onChange={setLimitedTags}
            maxTags={3}
            suggestions={['Q1', 'Q2', 'Q3', 'Q4', 'Board', 'Audit']}
            placeholder="До 3 тегов..."
          />
          {limitedTags.length === 0 && (
            <FieldError errors={[{ message: 'Добавьте хотя бы один тег' }]} />
          )}
        </Field>
      </FieldGroup>
    )
  },
}
