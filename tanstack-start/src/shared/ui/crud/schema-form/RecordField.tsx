import { PlusIcon, Trash2Icon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import type { ResolvedCrudField } from '../schema-introspect'

export interface RecordFieldProps {
  field: ResolvedCrudField
  value: unknown
  onChange: (nextValue: Record<string, string>) => void
}

export function RecordField({ field, value, onChange }: RecordFieldProps) {
  const content = useIntlayer('shared-ui-crud')
  const recordObj =
    value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {}
  const entries = Object.entries(recordObj).map(([k, v]): [string, string] => [
    k,
    typeof v === 'string' || typeof v === 'number' ? String(v) : '',
  ])

  const rebuildRecord = (pairs: Array<[string, string]>) => {
    const out: Record<string, string> = {}
    for (const [k, v] of pairs) {
      out[k] = v
    }
    onChange(out)
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border/80 bg-muted/20 p-3">
      {entries.length === 0 ? (
        <p className="text-xs text-muted-foreground">{content.emptyList}</p>
      ) : (
        entries.map(([k, v], idx) => (
          <div
            key={idx}
            className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2"
          >
            <Input
              value={k}
              placeholder={content.keyPlaceholder.value}
              aria-label={`${field.label} key ${idx + 1}`}
              onChange={(event) => {
                const nextKey = event.target.value
                if (entries.some(([other], i) => i !== idx && other === nextKey)) {
                  return
                }
                const next = entries.map((pair, i): [string, string] =>
                  i === idx ? [nextKey, pair[1]] : pair,
                )
                rebuildRecord(next)
              }}
            />
            <Input
              value={v}
              placeholder={content.valuePlaceholder.value}
              aria-label={`${field.label} value ${idx + 1}`}
              onChange={(event) => {
                const next = entries.map((pair, i): [string, string] =>
                  i === idx ? [pair[0], event.target.value] : pair,
                )
                rebuildRecord(next)
              }}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={content.removeItem.value}
              onClick={() => rebuildRecord(entries.filter((_, i) => i !== idx))}
            >
              <Trash2Icon className="size-3.5 text-muted-foreground" />
            </Button>
          </div>
        ))
      )}
      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            const existingKeys = new Set(entries.map(([key]) => key))
            let suffix = entries.length + 1
            while (existingKeys.has(`key_${suffix}`)) {
              suffix += 1
            }
            rebuildRecord([...entries, [`key_${suffix}`, '']])
          }}
        >
          <PlusIcon className="size-3.5" />
          <span>{content.addPair}</span>
        </Button>
      </div>
    </div>
  )
}
