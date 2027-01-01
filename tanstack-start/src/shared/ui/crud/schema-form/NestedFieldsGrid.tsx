import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { Label } from '@/shared/ui/label'
import type { ResolvedCrudField } from '../schema-introspect'

export type NestedFieldRenderFn = (
  field: ResolvedCrudField,
  value: unknown,
  pathKey: string,
  hasError: boolean,
  onChange: (nextValue: unknown) => void,
) => ReactNode

export interface NestedFieldsGridProps {
  fields: readonly ResolvedCrudField[]
  values: Record<string, unknown>
  basePath: string
  getPathError: (pathKey: string) => string | undefined
  onChildChange: (childName: string, nextValue: unknown) => void
  renderField: NestedFieldRenderFn
}

export function NestedFieldsGrid({
  fields,
  values,
  basePath,
  getPathError,
  onChildChange,
  renderField,
}: NestedFieldsGridProps) {
  return (
    <>
      {fields
        .filter((child) => !child.hidden)
        .map((child) => {
          const childPath = `${basePath}.${child.name}`
          const childError = getPathError(childPath)
          return (
            <div
              key={child.name}
              className={cn('flex flex-col gap-1.5', child.colSpan === 2 && 'sm:col-span-2')}
            >
              <Label
                htmlFor={childPath}
                className="text-xs font-medium text-foreground"
              >
                {child.label}
                {child.required && <span className="ml-0.5 text-destructive">*</span>}
              </Label>
              {renderField(
                child,
                values[child.name],
                childPath,
                Boolean(childError),
                (nextChildVal) => onChildChange(child.name, nextChildVal),
              )}
              {childError && (
                <p
                  role="alert"
                  className="text-xs font-medium text-destructive"
                >
                  {childError}
                </p>
              )}
            </div>
          )
        })}
    </>
  )
}
