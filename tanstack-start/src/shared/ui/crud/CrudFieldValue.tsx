import type { ReactNode } from 'react'
import { DATE_FORMATS, formatDate } from '@/shared/lib/formatDate'
import type { AppLocale } from '@/shared/lib/i18n'
import { Badge } from '@/shared/ui/badge'
import { TruncatedCell } from '@/shared/ui/cells/TruncatedCell'
import { PreviewCard, PreviewCardContent, PreviewCardTrigger } from '@/shared/ui/preview-card'
import { StatusBadge } from '@/shared/ui/status-badge'
import { CrudComplexFieldValue } from './CrudComplexFieldValue'
import { parseSafeDate, resolveRelationOption, type ResolvedCrudField } from './schema-introspect'

function formatNumber(val: number, locale: AppLocale, format?: Intl.NumberFormatOptions): string {
  if (!format) {
    return String(val)
  }
  try {
    return new Intl.NumberFormat(locale, format).format(val)
  } catch {
    return String(val)
  }
}

function formatSafeDate(value: unknown, locale: AppLocale): string | null {
  const parsed = parseSafeDate(value)
  if (!parsed) {
    return null
  }
  return formatDate(parsed, DATE_FORMATS.SHORT_DATE, undefined, locale)
}

export interface CrudFieldValueProps {
  field: ResolvedCrudField
  value: unknown
  locale: AppLocale
  yesLabel: ReactNode
  noLabel: ReactNode
  compact?: boolean
}

export function CrudFieldValue({
  field,
  value: val,
  locale,
  yesLabel,
  noLabel,
  compact = true,
}: CrudFieldValueProps) {
  if (field.widget === 'switch') {
    return <StatusBadge tone={val ? 'success' : 'neutral'}>{val ? yesLabel : noLabel}</StatusBadge>
  }

  if (field.widget === 'relation') {
    const resolved = resolveRelationOption(field.relation, val)
    if (!resolved) {
      return (
        <span className="text-muted-foreground">{typeof val === 'string' && val ? val : '—'}</span>
      )
    }
    if (compact && resolved.description) {
      return (
        <PreviewCard>
          <PreviewCardTrigger
            render={
              <span className="cursor-default underline decoration-muted-foreground/40 decoration-dotted underline-offset-4">
                {resolved.label}
              </span>
            }
          />
          <PreviewCardContent className="w-64 space-y-1.5 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">{resolved.label}</span>
              {resolved.badge && <Badge variant="secondary">{resolved.badge}</Badge>}
            </div>
            <p className="text-xs text-muted-foreground">{resolved.description}</p>
          </PreviewCardContent>
        </PreviewCard>
      )
    }
    return (
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex min-w-0 items-center gap-1.5">
          {compact ? (
            <TruncatedCell
              value={resolved.label}
              className="font-medium"
            />
          ) : (
            <span className="font-medium">{resolved.label}</span>
          )}
          {resolved.badge && (
            <Badge
              variant="secondary"
              className="text-[10px]"
            >
              {resolved.badge}
            </Badge>
          )}
        </div>
        {!compact && resolved.description && (
          <span className="text-xs text-muted-foreground">{resolved.description}</span>
        )}
      </div>
    )
  }

  if (field.widget === 'relation-multi' && Array.isArray(val)) {
    if (val.length === 0) {
      return <span className="text-muted-foreground">—</span>
    }
    return (
      <div className="flex flex-wrap gap-1">
        {val.map((itemId) => {
          const resolved = resolveRelationOption(field.relation, itemId)
          return (
            <Badge
              key={String(itemId)}
              variant="secondary"
              className="text-[11px] font-normal"
            >
              {resolved?.label ?? String(itemId)}
            </Badge>
          )
        })}
      </div>
    )
  }

  if ((field.widget === 'number' || field.widget === 'slider') && typeof val === 'number') {
    return <span className="tabular-nums">{formatNumber(val, locale, field.numberFormat)}</span>
  }

  if (field.widget === 'date-range' && val && typeof val === 'object') {
    const range = val as { from?: unknown; to?: unknown }
    const fromText = formatSafeDate(range.from, locale)
    const toText = formatSafeDate(range.to, locale)
    if (!fromText && !toText) {
      return <span className="text-muted-foreground">—</span>
    }
    const rangeText = `${fromText ?? '…'} — ${toText ?? '…'}`
    return compact ? (
      <TruncatedCell
        value={rangeText}
        className="tabular-nums"
      />
    ) : (
      <span className="tabular-nums">{rangeText}</span>
    )
  }

  if (
    (field.widget === 'record' && val && typeof val === 'object' && !Array.isArray(val)) ||
    (field.widget === 'discriminated-union' &&
      val &&
      typeof val === 'object' &&
      field.discriminator &&
      field.unionBranches) ||
    (field.widget === 'object' && val && typeof val === 'object' && field.nestedFields) ||
    (field.widget === 'object-list' && Array.isArray(val) && field.nestedFields)
  ) {
    return (
      <CrudComplexFieldValue
        field={field}
        value={val}
        renderValue={(childField, childVal, childCompact = false) => (
          <CrudFieldValue
            field={childField}
            value={childVal}
            locale={locale}
            yesLabel={yesLabel}
            noLabel={noLabel}
            compact={childCompact}
          />
        )}
      />
    )
  }

  if (field.widget === 'file' && val instanceof File) {
    return (
      <Badge
        variant="outline"
        className="max-w-full"
      >
        {compact ? (
          <TruncatedCell
            value={val.name}
            className="max-w-36"
          />
        ) : (
          val.name
        )}
      </Badge>
    )
  }

  if (field.widget === 'files' && Array.isArray(val)) {
    if (val.length === 0) {
      return <span className="text-muted-foreground">—</span>
    }
    return (
      <div className="flex flex-wrap gap-1">
        {val.map((file, idx) => (
          <Badge
            key={idx}
            variant="outline"
          >
            {file instanceof File ? file.name : String(file)}
          </Badge>
        ))}
      </div>
    )
  }

  if (field.widget === 'number-list' && Array.isArray(val)) {
    if (val.length === 0) {
      return <span className="text-muted-foreground">—</span>
    }
    return (
      <div className="flex flex-wrap gap-1">
        {val.map((num, idx) => (
          <Badge
            key={idx}
            variant="outline"
            className="font-mono text-[11px] tabular-nums"
          >
            {typeof num === 'number' ? String(num) : JSON.stringify(num)}
          </Badge>
        ))}
      </div>
    )
  }

  if (field.widget === 'tags' && Array.isArray(val)) {
    if (val.length === 0) {
      return <span className="text-muted-foreground">—</span>
    }
    return (
      <div className="flex flex-wrap gap-1">
        {val.map((tag) => (
          <Badge
            key={String(tag)}
            variant="secondary"
            className="text-[11px] font-normal"
          >
            {String(tag)}
          </Badge>
        ))}
      </div>
    )
  }

  if (field.widget === 'select' && typeof val === 'string') {
    const label = field.options?.find((opt) => opt.value === val)?.label ?? val
    return <Badge variant="outline">{label}</Badge>
  }

  if (val instanceof Date || field.widget === 'date') {
    const formatted = formatSafeDate(val, locale)
    if (formatted) {
      return compact ? (
        <TruncatedCell
          value={formatted}
          className="tabular-nums"
        />
      ) : (
        <span className="tabular-nums">{formatted}</span>
      )
    }
  }

  if (val === undefined || val === null || val === '') {
    return <span className="text-muted-foreground">—</span>
  }

  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    const text = String(val)
    return compact ? (
      <TruncatedCell
        value={text}
        className={typeof val === 'number' ? 'tabular-nums' : undefined}
      />
    ) : (
      <span>{text}</span>
    )
  }

  const serialized = JSON.stringify(val)
  return compact ? <TruncatedCell value={serialized} /> : <span>{serialized}</span>
}
