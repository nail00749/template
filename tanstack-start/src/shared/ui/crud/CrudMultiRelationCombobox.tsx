import { useMemo, useState } from 'react'
import { XIcon } from 'lucide-react'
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

export interface CrudMultiRelationComboboxProps {
  id?: string
  value: readonly string[]
  relation: CrudRelationConfig
  ariaInvalid?: boolean
  onChange: (nextValues: string[]) => void
}

export function CrudMultiRelationCombobox({
  id,
  value,
  relation,
  ariaInvalid,
  onChange,
}: CrudMultiRelationComboboxProps) {
  const content = useIntlayer('shared-ui-crud')
  const anchorRef = useComboboxAnchor()
  const [query, setQuery] = useState('')
  const { options, isLoading } = useRelationOptions(relation, query)

  const availableOptions = useMemo(
    () => options.filter((opt) => !value.includes(opt.value)),
    [options, value],
  )

  const selectedItems = useMemo(
    () =>
      value.map(
        (idVal) =>
          options.find((opt) => opt.value === idVal) ??
          relation.resolveLabel?.(idVal) ?? { value: idVal, label: idVal },
      ),
    [options, relation, value],
  )

  return (
    <div className="flex flex-col gap-2">
      {selectedItems.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {selectedItems.map((item) => (
            <Badge
              key={item.value}
              variant="secondary"
              className="gap-1 pr-1 font-normal"
            >
              <span>{item.label}</span>
              <button
                type="button"
                aria-label={`${content.removeItem.value}: ${item.label}`}
                onClick={() => onChange(value.filter((v) => v !== item.value))}
                className="rounded-sm p-0.5 text-muted-foreground transition-colors hover:bg-muted-foreground/15 hover:text-foreground"
              >
                <XIcon className="size-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      <Combobox<CrudRelationOption>
        items={availableOptions}
        value={null}
        inputValue={query}
        itemToStringLabel={(item) => item.label}
        itemToStringValue={(item) => item.value}
        onInputValueChange={(inputVal) => setQuery(inputVal)}
        onValueChange={(picked) => {
          if (picked && !value.includes(picked.value)) {
            onChange([...value, picked.value])
            setQuery('')
          }
        }}
      >
        <ComboboxInput
          id={id}
          anchorRef={anchorRef}
          aria-invalid={ariaInvalid}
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
    </div>
  )
}
