import type { ReactNode } from 'react'
import { Badge } from '@/shared/ui/badge'
import type { ResolvedCrudField } from './schema-introspect'

export interface CrudComplexFieldValueProps {
  field: ResolvedCrudField
  value: unknown
  renderValue: (field: ResolvedCrudField, value: unknown, compact?: boolean) => ReactNode
}

export function CrudComplexFieldValue({ field, value, renderValue }: CrudComplexFieldValueProps) {
  if (field.widget === 'record' && value && typeof value === 'object' && !Array.isArray(value)) {
    const entries = Object.entries(value as Record<string, unknown>)
    if (entries.length === 0) {
      return <span className="text-muted-foreground">—</span>
    }
    return (
      <div className="flex flex-wrap gap-1.5">
        {entries.map(([k, v]) => (
          <Badge
            key={k}
            variant="outline"
            className="font-mono text-[11px]"
          >
            {`${k}: ${typeof v === 'string' || typeof v === 'number' ? String(v) : JSON.stringify(v)}`}
          </Badge>
        ))}
      </div>
    )
  }

  if (
    field.widget === 'discriminated-union' &&
    value &&
    typeof value === 'object' &&
    field.discriminator &&
    field.unionBranches
  ) {
    const record = value as Record<string, unknown>
    const rawDisc = record[field.discriminator]
    const discVal = typeof rawDisc === 'string' ? rawDisc : ''
    const branch = field.unionBranches.find((b) => b.value === discVal)
    return (
      <div className="flex flex-col gap-2 rounded-lg border bg-muted/25 p-2.5 text-xs">
        <Badge
          variant="secondary"
          className="w-fit"
        >
          {branch?.label ?? discVal}
        </Badge>
        {branch && (
          <div className="grid grid-cols-2 gap-2">
            {branch.fields.map((child) => (
              <div
                key={child.name}
                className="space-y-0.5"
              >
                <div className="text-[11px] text-muted-foreground">{child.label}</div>
                <div>{renderValue(child, record[child.name], false)}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  if (field.widget === 'object' && value && typeof value === 'object' && field.nestedFields) {
    const record = value as Record<string, unknown>
    return (
      <div className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/25 p-2.5 text-xs">
        {field.nestedFields.map((child) => (
          <div
            key={child.name}
            className="space-y-0.5"
          >
            <div className="text-[11px] text-muted-foreground">{child.label}</div>
            <div>{renderValue(child, record[child.name], false)}</div>
          </div>
        ))}
      </div>
    )
  }

  if (field.widget === 'object-list' && Array.isArray(value) && field.nestedFields) {
    if (value.length === 0) {
      return <span className="text-muted-foreground">—</span>
    }
    const nestedFields = field.nestedFields
    return (
      <div className="flex flex-col gap-2">
        {value.map((item, idx) => {
          const record = item && typeof item === 'object' ? (item as Record<string, unknown>) : {}
          return (
            <div
              key={idx}
              className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/25 p-2.5 text-xs"
            >
              {nestedFields.map((child) => (
                <div
                  key={child.name}
                  className="space-y-0.5"
                >
                  <div className="text-[11px] text-muted-foreground">{child.label}</div>
                  <div>{renderValue(child, record[child.name], false)}</div>
                </div>
              ))}
            </div>
          )
        })}
      </div>
    )
  }

  return null
}
