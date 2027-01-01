import type { CrudFieldWidget, ResolvedCrudField } from '../schema-introspect'
import { ComplexFieldRenderer } from './ComplexFieldRenderer'
import type { NestedFieldRenderFn } from './NestedFieldsGrid'
import { ScalarFieldRenderer } from './ScalarFieldRenderer'

const COMPLEX_WIDGETS: ReadonlySet<CrudFieldWidget> = new Set([
  'relation',
  'relation-multi',
  'record',
  'discriminated-union',
  'object',
  'object-list',
])

export interface SchemaFieldRendererProps {
  field: ResolvedCrudField
  value: unknown
  pathKey: string
  hasError: boolean
  getPathError: (pathKey: string) => string | undefined
  onChange: (nextValue: unknown) => void
}

export function SchemaFieldRenderer({
  field,
  value,
  pathKey,
  hasError,
  getPathError,
  onChange,
}: SchemaFieldRendererProps) {
  if (COMPLEX_WIDGETS.has(field.widget)) {
    const renderNestedField: NestedFieldRenderFn = (
      childField,
      childValue,
      childPathKey,
      childHasError,
      onChildChange,
    ) => (
      <SchemaFieldRenderer
        field={childField}
        value={childValue}
        pathKey={childPathKey}
        hasError={childHasError}
        getPathError={getPathError}
        onChange={onChildChange}
      />
    )

    return (
      <ComplexFieldRenderer
        field={field}
        value={value}
        pathKey={pathKey}
        hasError={hasError}
        getPathError={getPathError}
        onChange={onChange}
        renderField={renderNestedField}
      />
    )
  }

  return (
    <ScalarFieldRenderer
      field={field}
      value={value}
      pathKey={pathKey}
      hasError={hasError}
      onChange={onChange}
    />
  )
}
