import type { Schema } from 'effect'

export type CrudFieldWidget =
  | 'text'
  | 'textarea'
  | 'password'
  | 'number'
  | 'slider'
  | 'switch'
  | 'select'
  | 'radio'
  | 'tags'
  | 'number-list'
  | 'object'
  | 'object-list'
  | 'record'
  | 'discriminated-union'
  | 'relation'
  | 'relation-multi'
  | 'date'
  | 'date-range'
  | 'file'
  | 'files'

export interface CrudSelectOption {
  value: string
  label: string
}

export interface CrudRelationOption {
  value: string
  label: string
  description?: string
  badge?: string
}

export interface CrudRelationConfig {
  /** Static options for client-side join & Combobox search. */
  options?: readonly CrudRelationOption[]
  /** Optional async loader for server-backed Combobox search. */
  loadOptions?: (query: string) => Promise<readonly CrudRelationOption[]>
  /** Optional resolver for table/detail display when using async options. */
  resolveLabel?: (value: string) => CrudRelationOption | undefined
  searchPlaceholder?: string
  emptyLabel?: string
}

export interface CrudUnionBranch {
  value: string
  label: string
  fields: readonly ResolvedCrudField[]
}

export interface CrudFieldOverride {
  label?: string
  placeholder?: string
  description?: string
  widget?: CrudFieldWidget
  inputType?: 'text' | 'email' | 'url'
  options?: readonly CrudSelectOption[]
  suggestions?: readonly string[]
  allowCustom?: boolean
  relation?: CrudRelationConfig
  accept?: string
  min?: number
  max?: number
  step?: number
  isInteger?: boolean
  numberFormat?: Intl.NumberFormatOptions
  colSpan?: 1 | 2
  hidden?: boolean
  hideInTable?: boolean
  order?: number
  fields?: Record<string, CrudFieldOverride>
  branchLabels?: Record<string, string>
}

export interface ResolvedCrudField {
  name: string
  label: string
  widget: CrudFieldWidget
  inputType?: 'text' | 'email' | 'url'
  required: boolean
  nullable: boolean
  isIsoDateString?: boolean
  defaultValue: unknown
  placeholder?: string
  description?: string
  options?: readonly CrudSelectOption[]
  suggestions?: readonly string[]
  allowCustom?: boolean
  relation?: CrudRelationConfig
  accept?: string
  min?: number
  max?: number
  step?: number
  isInteger?: boolean
  numberFormat?: Intl.NumberFormatOptions
  colSpan: 1 | 2
  hidden: boolean
  hideInTable: boolean
  order: number
  /** Nested fields for `object` or `object-list` widgets. */
  nestedFields?: readonly ResolvedCrudField[]
  /** Element numeric metadata for `number-list` widget. */
  elementMeta?: {
    isInteger: boolean
    min?: number
    max?: number
    step: number
  }
  /** Discriminator key & branches for `discriminated-union` widget. */
  discriminator?: string
  unionBranches?: readonly CrudUnionBranch[]
}

export type CrudObjectSchema = Schema.Decoder<unknown, never>
