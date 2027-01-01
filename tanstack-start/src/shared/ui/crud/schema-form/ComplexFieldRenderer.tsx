import { PlusIcon, Trash2Icon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { TagsInput } from '@/shared/ui/tags-input'
import { CrudMultiRelationCombobox } from '../CrudMultiRelationCombobox'
import { CrudRelationCombobox } from '../CrudRelationCombobox'
import type { ResolvedCrudField } from '../schema-introspect'
import { NestedFieldsGrid, type NestedFieldRenderFn } from './NestedFieldsGrid'
import { RecordField } from './RecordField'
import { buildSchemaFormDefaults } from './schema-form-values'

export interface ComplexFieldRendererProps {
  field: ResolvedCrudField
  value: unknown
  pathKey: string
  hasError: boolean
  getPathError: (pathKey: string) => string | undefined
  onChange: (nextValue: unknown) => void
  renderField: NestedFieldRenderFn
}

export function ComplexFieldRenderer({
  field,
  value,
  pathKey,
  hasError,
  getPathError,
  onChange,
  renderField,
}: ComplexFieldRendererProps) {
  const content = useIntlayer('shared-ui-crud')
  const fieldId = pathKey

  switch (field.widget) {
    case 'relation':
      if (field.relation) {
        return (
          <CrudRelationCombobox
            id={fieldId}
            value={typeof value === 'string' ? value : ''}
            relation={field.relation}
            ariaInvalid={hasError || undefined}
            onChange={(next) => onChange(next)}
          />
        )
      }
      return (
        <Input
          id={fieldId}
          value={typeof value === 'string' ? value : ''}
          placeholder={field.placeholder}
          aria-invalid={hasError || undefined}
          onChange={(event) => onChange(event.target.value)}
        />
      )

    case 'relation-multi':
      if (field.relation) {
        return (
          <CrudMultiRelationCombobox
            id={fieldId}
            value={Array.isArray(value) ? (value as string[]) : []}
            relation={field.relation}
            ariaInvalid={hasError || undefined}
            onChange={(next) => onChange(next)}
          />
        )
      }
      return (
        <TagsInput
          id={fieldId}
          value={Array.isArray(value) ? (value as string[]) : []}
          onChange={(next) => onChange(next)}
          placeholder={field.placeholder}
        />
      )

    case 'record':
      return (
        <RecordField
          field={field}
          value={value}
          onChange={(next) => onChange(next)}
        />
      )

    case 'discriminated-union': {
      const discKey = field.discriminator ?? 'type'
      const branches = field.unionBranches ?? []
      const objVal = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
      const currentBranchValue =
        typeof objVal[discKey] === 'string'
          ? (objVal[discKey] as string)
          : (branches[0]?.value ?? '')
      const activeBranch = branches.find((b) => b.value === currentBranchValue) ?? branches[0]

      return (
        <div className="flex flex-col gap-3 rounded-lg border border-border/80 bg-muted/20 p-3">
          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor={`${fieldId}-${discKey}`}
              className="text-xs font-medium text-muted-foreground"
            >
              {content.variantLabel}
            </Label>
            <Select
              value={activeBranch?.value ?? ''}
              onValueChange={(nextBranchValue) => {
                const picked = branches.find((b) => b.value === nextBranchValue)
                if (!picked) {
                  return
                }
                onChange({
                  [discKey]: picked.value,
                  ...buildSchemaFormDefaults(picked.fields),
                })
              }}
            >
              <SelectTrigger
                id={`${fieldId}-${discKey}`}
                className="w-full sm:max-w-xs"
              >
                <SelectValue>{activeBranch?.label}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {branches.map((branch) => (
                  <SelectItem
                    key={branch.value}
                    value={branch.value}
                  >
                    {branch.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {activeBranch && activeBranch.fields.length > 0 && (
            <div className="grid grid-cols-1 gap-3 border-t border-border/60 pt-3 sm:grid-cols-2">
              <NestedFieldsGrid
                fields={activeBranch.fields}
                values={objVal}
                basePath={pathKey}
                getPathError={getPathError}
                onChildChange={(childName, nextChildVal) =>
                  onChange({ ...objVal, [childName]: nextChildVal })
                }
                renderField={renderField}
              />
            </div>
          )}
        </div>
      )
    }

    case 'object': {
      const nested = field.nestedFields ?? []
      const objVal = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
      return (
        <div className="grid grid-cols-1 gap-3 rounded-lg border border-border/80 bg-muted/20 p-3 sm:grid-cols-2">
          <NestedFieldsGrid
            fields={nested}
            values={objVal}
            basePath={pathKey}
            getPathError={getPathError}
            onChildChange={(childName, nextChildVal) =>
              onChange({ ...objVal, [childName]: nextChildVal })
            }
            renderField={renderField}
          />
        </div>
      )
    }

    case 'object-list': {
      const nested = field.nestedFields ?? []
      const listVal = Array.isArray(value) ? (value as Array<Record<string, unknown>>) : []
      return (
        <div className="flex flex-col gap-2.5 rounded-lg border border-border/80 bg-muted/20 p-3">
          {listVal.length === 0 ? (
            <p className="text-xs text-muted-foreground">{content.emptyList}</p>
          ) : (
            listVal.map((itemObj, idx) => (
              <div
                key={idx}
                className="relative grid grid-cols-1 gap-3 rounded-md border border-border/70 bg-background/80 p-3 pr-9 sm:grid-cols-2"
              >
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={content.removeItem.value}
                  className="absolute right-2 top-2"
                  onClick={() => onChange(listVal.filter((_, i) => i !== idx))}
                >
                  <Trash2Icon className="size-3.5 text-muted-foreground" />
                </Button>
                <NestedFieldsGrid
                  fields={nested}
                  values={itemObj}
                  basePath={`${pathKey}.${idx}`}
                  getPathError={getPathError}
                  onChildChange={(childName, nextChildVal) =>
                    onChange(
                      listVal.map((entry, i) =>
                        i === idx ? { ...entry, [childName]: nextChildVal } : entry,
                      ),
                    )
                  }
                  renderField={renderField}
                />
              </div>
            ))
          )}
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onChange([...listVal, buildSchemaFormDefaults(nested)])}
            >
              <PlusIcon className="size-3.5" />
              <span>{content.addItem}</span>
            </Button>
          </div>
        </div>
      )
    }

    default:
      return null
  }
}
