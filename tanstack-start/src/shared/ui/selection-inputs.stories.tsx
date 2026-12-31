import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon, BoldIcon, ItalicIcon } from 'lucide-react'
import { Checkbox } from './checkbox'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  useComboboxAnchor,
} from './combobox'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from './field'
import { Label } from './label'
import { RadioGroup, RadioGroupItem } from './radio-group'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from './select'
import { Slider } from './slider'
import { Switch } from './switch'
import { Toggle } from './toggle'
import { ToggleGroup, ToggleGroupItem } from './toggle-group'

interface DepartmentOption {
  value: string
  label: string
}

const DEPARTMENTS: readonly DepartmentOption[] = [
  { value: 'legal', label: 'Legal' },
  { value: 'finance', label: 'Finance' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'executive', label: 'Executive' },
  { value: 'ops', label: 'Operations' },
]

const meta = {
  title: 'Inputs/Select, Combobox & Choices',
  tags: ['autodocs'],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const SelectAndCombobox: Story = {
  render: function SelectAndComboboxDemo() {
    const [selectVal, setSelectVal] = useState<string>('legal')
    const [comboVal, setComboVal] = useState<(typeof DEPARTMENTS)[number] | null>(DEPARTMENTS[1])
    const anchor = useComboboxAnchor()

    return (
      <FieldGroup className="max-w-md">
        <Field>
          <FieldLabel htmlFor="sb-select">Отдел (Base UI Select)</FieldLabel>
          <Select
            value={selectVal}
            onValueChange={(value) => {
              if (value) setSelectVal(value)
            }}
          >
            <SelectTrigger id="sb-select">
              <SelectValue placeholder="Выберите отдел" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>Основные отделы</SelectLabel>
                {DEPARTMENTS.map((dept) => (
                  <SelectItem
                    key={dept.value}
                    value={dept.value}
                  >
                    {dept.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Field data-invalid>
          <FieldLabel htmlFor="sb-select-invalid">Обязательный выбор (ошибка)</FieldLabel>
          <Select value="">
            <SelectTrigger
              id="sb-select-invalid"
              aria-invalid
            >
              <SelectValue placeholder="Не выбрано..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="a">Вариант A</SelectItem>
              <SelectItem value="b">Вариант B</SelectItem>
            </SelectContent>
          </Select>
          <FieldError errors={[{ message: 'Выберите значение из списка' }]} />
        </Field>

        <Field>
          <FieldLabel>Combobox с поиском</FieldLabel>
          <Combobox
            items={DEPARTMENTS}
            value={comboVal}
            onValueChange={setComboVal}
            itemToStringLabel={(item) => item?.label ?? ''}
            itemToStringValue={(item) => item?.value ?? ''}
          >
            <div ref={anchor}>
              <ComboboxInput
                placeholder="Начните вводить отдел..."
                showClear
              />
            </div>
            <ComboboxContent anchor={anchor}>
              <ComboboxEmpty>Ничего не найдено</ComboboxEmpty>
              <ComboboxList>
                {(item: (typeof DEPARTMENTS)[number]) => (
                  <ComboboxItem
                    key={item.value}
                    value={item}
                  >
                    {item.label}
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
          <FieldDescription>Выбрано: {comboVal ? comboVal.label : 'не выбрано'}</FieldDescription>
        </Field>
      </FieldGroup>
    )
  },
}

export const CheckboxesSwitchesRadios: Story = {
  render: function ChoiceControlsDemo() {
    const [checked, setChecked] = useState(true)
    const [enabled, setEnabled] = useState(true)
    const [tier, setTier] = useState('pro')

    return (
      <div className="grid max-w-md gap-6">
        <div className="flex items-center gap-2.5">
          <Checkbox
            id="sb-chk-1"
            checked={checked}
            onCheckedChange={(value) => setChecked(Boolean(value))}
          />
          <Label htmlFor="sb-chk-1">Включить распределённую блокировку (Redis + WS)</Label>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-border p-3">
          <div>
            <Label htmlFor="sb-sw-1">Автосохранение черновика</Label>
            <p className="text-xs text-muted-foreground">Сохранять изменения каждые 15 секунд</p>
          </div>
          <Switch
            id="sb-sw-1"
            checked={enabled}
            onCheckedChange={setEnabled}
          />
        </div>

        <div className="space-y-2">
          <Label>Тариф экспорта</Label>
          <RadioGroup
            value={tier}
            onValueChange={(value) => setTier(String(value))}
          >
            <div className="flex items-center gap-2">
              <RadioGroupItem
                id="tier-std"
                value="standard"
              />
              <Label htmlFor="tier-std">Standard (до 50 слайдов)</Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem
                id="tier-pro"
                value="pro"
              />
              <Label htmlFor="tier-pro">Pro (до 200 слайдов + приоритет)</Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem
                id="tier-ent"
                value="enterprise"
              />
              <Label htmlFor="tier-ent">Enterprise (без лимита)</Label>
            </div>
          </RadioGroup>
        </div>
      </div>
    )
  },
}

export const SliderAndToggles: Story = {
  render: function SliderAndTogglesDemo() {
    const [quality, setQuality] = useState<number>(85)
    const [bold, setBold] = useState(true)
    const [align, setAlign] = useState<string[]>(['left'])

    return (
      <div className="grid max-w-md gap-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Качество рендера PPTX</span>
            <span className="font-mono text-muted-foreground tabular-nums">{quality}%</span>
          </div>
          <Slider
            value={quality}
            onValueChange={(val) => setQuality(Array.isArray(val) ? (val[0] ?? 85) : val)}
            min={30}
            max={100}
            step={5}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Toggle
            variant="outline"
            pressed={bold}
            onPressedChange={setBold}
            aria-label="Жирный"
          >
            <BoldIcon className="size-4" />
          </Toggle>
          <Toggle
            variant="outline"
            aria-label="Курсив"
          >
            <ItalicIcon className="size-4" />
          </Toggle>

          <ToggleGroup
            variant="outline"
            value={align}
            onValueChange={setAlign}
          >
            <ToggleGroupItem
              value="left"
              aria-label="По левому краю"
            >
              <AlignLeftIcon className="size-4" />
            </ToggleGroupItem>
            <ToggleGroupItem
              value="center"
              aria-label="По центру"
            >
              <AlignCenterIcon className="size-4" />
            </ToggleGroupItem>
            <ToggleGroupItem
              value="right"
              aria-label="По правому краю"
            >
              <AlignRightIcon className="size-4" />
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>
    )
  },
}
