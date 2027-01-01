import { PlusIcon, Trash2Icon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { Button } from '@/shared/ui/button'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
} from '@/shared/ui/number-field'
import type { ResolvedCrudField } from '../schema-introspect'

export interface NumberListFieldProps {
  field: ResolvedCrudField
  value: unknown
  onChange: (nextValue: number[]) => void
}

export function NumberListField({ field, value, onChange }: NumberListFieldProps) {
  const content = useIntlayer('shared-ui-crud')
  const items = Array.isArray(value)
    ? value.map((item) => (typeof item === 'number' ? item : 0))
    : []
  const meta = field.elementMeta ?? { isInteger: false, step: 0.1 }
  const defaultNum = meta.min ?? 0

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border/80 bg-muted/20 p-3">
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">{content.emptyList}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {items.map((num, idx) => (
            <div
              key={idx}
              className="flex items-center gap-1"
            >
              <NumberField
                value={num}
                min={meta.min}
                max={meta.max}
                step={meta.step}
                format={
                  meta.isInteger ? { maximumFractionDigits: 0 } : { maximumFractionDigits: 4 }
                }
                onValueChange={(next) => {
                  if (next === null) {
                    return
                  }
                  const normalized = meta.isInteger ? Math.round(next) : next
                  onChange(items.map((v, i) => (i === idx ? normalized : v)))
                }}
                className="w-32"
              >
                <NumberFieldGroup>
                  <NumberFieldDecrement />
                  <NumberFieldInput aria-label={`${field.label} #${idx + 1}`} />
                  <NumberFieldIncrement />
                </NumberFieldGroup>
              </NumberField>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={content.removeItem.value}
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
              >
                <Trash2Icon className="size-3.5 text-muted-foreground" />
              </Button>
            </div>
          ))}
        </div>
      )}
      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange([...items, defaultNum])}
        >
          <PlusIcon className="size-3.5" />
          <span>{content.addItem}</span>
        </Button>
      </div>
    </div>
  )
}
