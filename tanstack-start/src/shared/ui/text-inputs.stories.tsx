import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AtSignIcon, CheckIcon, GlobeIcon, SearchIcon } from 'lucide-react'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from './field'
import { Input } from './input'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from './input-group'
import { Kbd, KbdGroup } from './kbd'
import { PasswordInput } from './password-input'
import { Textarea } from './textarea'
import { toast } from './toast'

const meta = {
  title: 'Inputs/Text, Password & InputGroup',
  tags: ['autodocs'],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const TextInputStates: Story = {
  render: () => (
    <FieldGroup className="max-w-md">
      <Field>
        <FieldLabel htmlFor="sb-input-default">Название проекта</FieldLabel>
        <Input
          id="sb-input-default"
          placeholder="Corporate Q4 Deck"
        />
        <FieldDescription>Отображается в шапке и экспорте презентации.</FieldDescription>
      </Field>

      <Field data-invalid>
        <FieldLabel htmlFor="sb-input-invalid">Рабочий email</FieldLabel>
        <Input
          id="sb-input-invalid"
          type="email"
          defaultValue="invalid-email@"
          aria-invalid
        />
        <FieldError errors={[{ message: 'Введите корректный корпоративный email' }]} />
      </Field>

      <Field data-disabled>
        <FieldLabel htmlFor="sb-input-disabled">Slug (только чтение)</FieldLabel>
        <Input
          id="sb-input-disabled"
          defaultValue="corporate-q4-deck"
          disabled
        />
      </Field>
    </FieldGroup>
  ),
}

export const PasswordAndTextarea: Story = {
  render: function PasswordAndTextareaDemo() {
    const [password, setPassword] = useState('SuperSecret#2026')
    const [notes, setNotes] = useState('')
    const isShort = password.length > 0 && password.length < 8

    return (
      <FieldGroup className="max-w-md">
        <Field data-invalid={isShort || undefined}>
          <FieldLabel htmlFor="sb-password">Пароль (анимированный глазок)</FieldLabel>
          <PasswordInput
            id="sb-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={isShort || undefined}
            placeholder="Минимум 8 символов"
          />
          {isShort ? (
            <FieldError errors={[{ message: 'Пароль должен содержать минимум 8 символов' }]} />
          ) : (
            <FieldDescription>
              Нажмите на иконку глаза справа, чтобы показать пароль.
            </FieldDescription>
          )}
        </Field>

        <Field>
          <div className="flex items-center justify-between">
            <FieldLabel htmlFor="sb-textarea">Комментарий к релизу</FieldLabel>
            <span className="text-xs text-muted-foreground tabular-nums">{notes.length} / 240</span>
          </div>
          <Textarea
            id="sb-textarea"
            maxLength={240}
            rows={4}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Опишите основные изменения в шаблоне..."
          />
        </Field>
      </FieldGroup>
    )
  },
}

export const InputGroups: Story = {
  render: () => (
    <div className="grid max-w-md gap-4">
      <InputGroup>
        <InputGroupAddon align="inline-start">
          <SearchIcon className="size-4" />
        </InputGroupAddon>
        <InputGroupInput placeholder="Поиск по шаблонам..." />
        <InputGroupAddon align="inline-end">
          <KbdGroup>
            <Kbd>⌘</Kbd>
            <Kbd>K</Kbd>
          </KbdGroup>
        </InputGroupAddon>
      </InputGroup>

      <InputGroup>
        <InputGroupAddon align="inline-start">
          <GlobeIcon className="size-4" />
          <InputGroupText>https://</InputGroupText>
        </InputGroupAddon>
        <InputGroupInput defaultValue="docs.proback.ru" />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="xs"
            onClick={() => toast.success('URL проверен')}
          >
            <CheckIcon className="size-3.5" />
            Проверить
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>

      <InputGroup>
        <InputGroupAddon align="inline-start">
          <AtSignIcon className="size-4" />
        </InputGroupAddon>
        <InputGroupInput placeholder="username" />
        <InputGroupAddon align="inline-end">
          <InputGroupText>@proback.ru</InputGroupText>
        </InputGroupAddon>
      </InputGroup>
    </div>
  ),
}
