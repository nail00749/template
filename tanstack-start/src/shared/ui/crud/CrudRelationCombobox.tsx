import { useMemo, useState } from 'react'
import { useIntlayer } from 'react-intlayer'
import { Badge } from '@/shared/ui/badge'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  useComboboxAnchor,
} from '@/shared/ui/combobox'
import { useRelationOptions } from './useRelationOptions'
import type { CrudRelationConfig, CrudRelationOption } from './schema-introspect'

export interface CrudRelationComboboxProps {
  id?: string
  value: string
  relation: CrudRelationConfig
  ariaInvalid?: boolean
  onChange: (nextValue: string) => void
}

export function CrudRelationCombobox({
  id,
  value,
  relation,
  ariaInvalid,
  onChange,
}: CrudRelationComboboxProps) {
  const content = useIntlayer('shared-ui-crud')
  const anchorRef = useComboboxAnchor()
  const [query, setQuery] = useState('')
  const { options, isLoading } = useRelationOptions(relation, query)

  const selectedOption = useMemo<CrudRelationOption | null>(() => {
    if (!value) {
      return null
    }
    return (
      options.find((opt) => opt.value === value) ??
      relation.resolveLabel?.(value) ?? { value, label: value }
    )
  }, [options, relation, value])

  return (
    <Combobox<CrudRelationOption>
      items={options}
      value={selectedOption}
      isItemEqualToValue={(item, selected) => item.value === selected.value}
      itemToStringLabel={(item) => item.label}
      itemToStringValue={(item) => item.value}
      onInputValueChange={(inputValue) => setQuery(inputValue)}
      onValueChange={(next) => {
        onChange(next ? next.value : '')
      }}
    >
      <ComboboxInput
        id={id}
        anchorRef={anchorRef}
        aria-invalid={ariaInvalid}
        showClear={Boolean(value)}
        placeholder={relation.searchPlaceholder ?? content.searchRelation.value}
      />
      <ComboboxContent anchor={anchorRef}>
        <ComboboxList>
          {isLoading ? (
            <div className="px-2.5 py-2 text-xs text-muted-foreground">…</div>
          ) : (
            (item: CrudRelationOption) => (
              <ComboboxItem
                key={item.value}
                value={item}
              >
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-medium">{item.label}</span>
                    {item.badge && (
                      <Badge
                        variant="secondary"
                        className="px-1.5 py-0 text-[10px]"
                      >
                        {item.badge}
                      </Badge>
                    )}
                  </div>
                  {item.description && (
                    <span className="truncate text-xs text-muted-foreground">
                      {item.description}
                    </span>
                  )}
                </div>
              </ComboboxItem>
            )
          )}
        </ComboboxList>
        <ComboboxEmpty>{relation.emptyLabel ?? content.emptyRelation}</ComboboxEmpty>
      </ComboboxContent>
    </Combobox>
  )
}
