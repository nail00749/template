import { useMemo, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { DateRange } from 'react-day-picker'
import { z } from 'zod'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { toast } from '@/shared/ui/toast'
import type { AsyncComboboxOption } from './AsyncComboboxFieldForm'
import { Form, useAppForm } from './index'

const registrationSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Введите имя (минимум 2 символа)'),
    email: z.string().trim().email('Некорректный формат email'),
    password: z
      .string()
      .min(8, 'Пароль должен содержать минимум 8 символов')
      .regex(/[A-Z]/, 'Добавьте хотя бы одну заглавную букву')
      .regex(/\d/, 'Добавьте хотя бы одну цифру'),
    confirmPassword: z.string().min(1, 'Повторите пароль'),
    department: z.string().min(1, 'Выберите отдел'),
    slideQuota: z
      .number()
      .int('Квота должна быть целым числом')
      .min(10, 'Минимум 10 слайдов')
      .max(500, 'Максимум 500 слайдов')
      .nullable()
      .refine((val) => val !== null, { message: 'Укажите числовое значение квоты' }),
    priority: z.string().min(1, 'Выберите приоритет'),
    publishDate: z
      .date()
      .nullable()
      .refine((val) => val !== null, { message: 'Выберите дату публикации' }),
    reportRange: z.custom<DateRange | undefined>(),
    bio: z.string().max(200, 'Максимум 200 символов'),
    enableLocks: z.boolean(),
    acceptTerms: z.boolean().refine((val) => val, {
      message: 'Необходимо принять политику обработки данных',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Пароли не совпадают',
  })

const meta = {
  title: 'Forms/TanStack Form & Zod Validation',
  tags: ['autodocs'],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const FullValidatedForm: Story = {
  render: function FullValidatedFormDemo() {
    const [submitted, setSubmitted] = useState<Record<string, unknown> | null>(null)

    const form = useAppForm({
      defaultValues: {
        fullName: '',
        email: '',
        password: '',
        confirmPassword: '',
        department: '',
        slideQuota: null as number | null,
        priority: 'normal',
        publishDate: null as Date | null,
        reportRange: undefined as DateRange | undefined,
        bio: '',
        enableLocks: true,
        acceptTerms: false,
      },
      validators: {
        onSubmit: registrationSchema,
      },
      onSubmit: async ({ value }) => {
        await new Promise((resolve) => setTimeout(resolve, 450))
        setSubmitted(value)
        toast.success('Форма успешно прошла валидацию', {
          description: `Пользователь ${value.fullName} (${value.email}) сохранён`,
        })
      },
    })

    return (
      <div className="grid max-w-2xl gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Полная форма с Zod v4 валидацией и сводкой ошибок
            </CardTitle>
            <CardDescription>
              Нажмите «Отправить» сразу, чтобы увидеть FormErrorSummary, подсветку невалидных полей
              и кросс-полевую проверку совпадения паролей.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form
              form={form}
              className="flex flex-col gap-5"
            >
              <form.AppForm>
                <form.FormErrorSummary />
              </form.AppForm>

              <div className="grid gap-4 sm:grid-cols-2">
                <form.AppField name="fullName">
                  {(field) => (
                    <field.TextFieldForm
                      label="Имя и фамилия *"
                      placeholder="Анна Кузнецова"
                    />
                  )}
                </form.AppField>

                <form.AppField name="email">
                  {(field) => (
                    <field.TextFieldForm
                      label="Корпоративный email *"
                      type="email"
                      placeholder="anna@proback.ru"
                    />
                  )}
                </form.AppField>

                <form.AppField name="password">
                  {(field) => (
                    <field.PasswordFieldForm
                      label="Пароль *"
                      placeholder="Минимум 8 символов, A-Z, 0-9"
                    />
                  )}
                </form.AppField>

                <form.AppField name="confirmPassword">
                  {(field) => (
                    <field.PasswordFieldForm
                      label="Повтор пароля *"
                      placeholder="Повторите пароль"
                    />
                  )}
                </form.AppField>

                <form.AppField name="department">
                  {(field) => (
                    <field.SelectFieldForm
                      label="Отдел *"
                      placeholder="Выберите отдел..."
                      options={[
                        { value: 'legal', label: 'Legal' },
                        { value: 'finance', label: 'Finance' },
                        { value: 'marketing', label: 'Marketing' },
                        { value: 'executive', label: 'Executive' },
                      ]}
                    />
                  )}
                </form.AppField>

                <form.AppField name="slideQuota">
                  {(field) => (
                    <field.NumberFieldForm
                      label="Квота слайдов (10–500) *"
                      mode="integer"
                      placeholder="120"
                    />
                  )}
                </form.AppField>

                <form.AppField name="publishDate">
                  {(field) => <field.DatePickerForm label="Дата публикации *" />}
                </form.AppField>

                <form.AppField name="reportRange">
                  {(field) => <field.DateRangePickerForm label="Отчётный период" />}
                </form.AppField>
              </div>

              <form.AppField name="priority">
                {(field) => (
                  <field.RadioGroupForm
                    label="Приоритет очереди"
                    items={[
                      { value: 'low', title: 'Обычный (Batch)' },
                      { value: 'normal', title: 'Стандартный' },
                      { value: 'high', title: 'Высокий (SLA < 5с)' },
                    ]}
                  />
                )}
              </form.AppField>

              <form.AppField name="bio">
                {(field) => (
                  <field.TextAreaForm
                    label="Комментарий"
                    placeholder="Краткое описание задач команды..."
                  />
                )}
              </form.AppField>

              <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/20 p-3.5">
                <form.AppField name="enableLocks">
                  {(field) => (
                    <field.SwitchForm
                      label="Блокировка одновременного редактирования"
                      description="Предотвращает перезапись карточки двумя редакторами"
                    />
                  )}
                </form.AppField>

                <form.AppField name="acceptTerms">
                  {(field) => (
                    <field.CheckboxForm label="Согласен с политикой обработки персональных данных *" />
                  )}
                </form.AppField>
              </div>

              <div className="flex items-center gap-3">
                <form.AppForm>
                  <form.SubmitButton>Отправить</form.SubmitButton>
                </form.AppForm>
              </div>
            </Form>
          </CardContent>
        </Card>

        {submitted && (
          <pre className="overflow-auto rounded-xl border border-border bg-muted/40 p-4 text-xs">
            {JSON.stringify(submitted, null, 2)}
          </pre>
        )}
      </div>
    )
  },
}

interface ReviewerItem {
  id: string
  name: string
  email: string
}

const reviewersSchema = z.object({
  reviewers: z
    .array(
      z.object({
        id: z.string(),
        name: z.string().trim().min(2, 'Укажите имя ревьюера'),
        email: z.string().trim().email('Некорректный email'),
      }),
    )
    .min(1, 'Добавьте хотя бы одного ревьюера'),
})

export const DynamicFieldArray: Story = {
  render: function FieldArrayDemo() {
    const form = useAppForm({
      defaultValues: {
        reviewers: [
          { id: 'r-1', name: 'Анна Кузнецова', email: 'anna@proback.ru' },
          { id: 'r-2', name: '', email: 'invalid-email' },
        ] as ReviewerItem[],
      },
      validators: {
        onSubmit: reviewersSchema,
      },
      onSubmit: ({ value }) => {
        toast.success(`Сохранено ревьюеров: ${value.reviewers.length}`)
      },
    })

    return (
      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle className="text-base">
            FieldArrayForm — динамический список с валидацией
          </CardTitle>
          <CardDescription>
            Добавление, удаление, перестановка элементов вверх/вниз и проверка каждого поля через
            Zod.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form
            form={form}
            className="flex flex-col gap-4"
          >
            <form.AppField name="reviewers">
              {(field) => (
                <field.FieldArrayForm
                  label="Согласующие лица"
                  description="Нажмите «Сохранить» для проверки валидации второй строки"
                  addLabel="Добавить ревьюера"
                  itemLabel="Ревьюер"
                  minItems={1}
                  maxItems={5}
                  createItem={() => ({
                    id: `r-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    name: '',
                    email: '',
                  })}
                  getItemKey={(item) => item.id}
                >
                  {({ index }) => (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <form.AppField name={`reviewers[${index}].name`}>
                        {(subField) => (
                          <subField.TextFieldForm
                            label="Имя"
                            placeholder="Дмитрий Волков"
                          />
                        )}
                      </form.AppField>
                      <form.AppField name={`reviewers[${index}].email`}>
                        {(subField) => (
                          <subField.TextFieldForm
                            label="Email"
                            placeholder="dmitry@proback.ru"
                          />
                        )}
                      </form.AppField>
                    </div>
                  )}
                </field.FieldArrayForm>
              )}
            </form.AppField>

            <form.AppForm>
              <form.SubmitButton>Сохранить список</form.SubmitButton>
            </form.AppForm>
          </Form>
        </CardContent>
      </Card>
    )
  },
}

const ALL_USERS: readonly AsyncComboboxOption[] = [
  { value: 'u1', label: 'Анна Кузнецова (Legal)' },
  { value: 'u2', label: 'Дмитрий Волков (Finance)' },
  { value: 'u3', label: 'Елена Смирнова (Marketing)' },
  { value: 'u4', label: 'Игорь Петров (Executive)' },
  { value: 'u5', label: 'Мария Соколова (Ops)' },
  { value: 'u6', label: 'Алексей Морозов (Security)' },
]

export const AsyncComboboxSearch: Story = {
  render: function AsyncComboboxDemo() {
    const [query, setQuery] = useState('')
    const [isLoading, setIsLoading] = useState(false)
    const [limit, setLimit] = useState(3)

    const filtered = useMemo(() => {
      const q = query.trim().toLowerCase()
      return q ? ALL_USERS.filter((u) => u.label.toLowerCase().includes(q)) : ALL_USERS
    }, [query])

    const visibleOptions = filtered.slice(0, limit)
    const hasNextPage = visibleOptions.length < filtered.length

    const form = useAppForm({
      defaultValues: { ownerId: '' },
      validators: {
        onSubmit: z.object({
          ownerId: z.string().min(1, 'Выберите ответственного'),
        }),
      },
      onSubmit: ({ value }) => {
        const user = ALL_USERS.find((u) => u.value === value.ownerId)
        toast.success(`Назначен: ${user?.label ?? value.ownerId}`)
      },
    })

    return (
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle className="text-base">AsyncComboboxFieldForm</CardTitle>
          <CardDescription>
            Поиск с debounce, индикатором загрузки и кнопкой «Загрузить ещё».
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form
            form={form}
            className="flex flex-col gap-4"
          >
            <form.AppField name="ownerId">
              {(field) => (
                <field.AsyncComboboxFieldForm
                  label="Ответственный менеджер *"
                  placeholder="Начните вводить имя..."
                  options={visibleOptions}
                  isLoading={isLoading}
                  hasNextPage={hasNextPage}
                  onLoadMore={() => setLimit((prev) => prev + 3)}
                  onSearchValueChange={(nextQuery) => {
                    setIsLoading(true)
                    setQuery(nextQuery)
                    setLimit(3)
                    setTimeout(() => setIsLoading(false), 260)
                  }}
                />
              )}
            </form.AppField>

            <form.AppForm>
              <form.SubmitButton>Назначить</form.SubmitButton>
            </form.AppForm>
          </Form>
        </CardContent>
      </Card>
    )
  },
}
