# DataGrid

Import from `@/shared/ui/DataGrid`. Use for all new tables — never use raw `<Table>`.

## Basic Usage

```tsx
import { DataGrid } from '@/shared/ui/DataGrid'
import type { DataGridColumnDef } from '@/shared/ui/DataGrid'
import { useDataGridState } from '@/shared/lib/hooks/use-data-grid-sorting'

interface Item {
  id: string
  name: string
}

const columns: Array<DataGridColumnDef<Item>> = [
  { accessorKey: 'name', header: 'Название' },
  {
    id: 'actions',
    enableSorting: false,
    cell: ({ row }) => <ActionsMenu item={row.original} />,
  },
]

function MyPage() {
  const { sorting, onSortingChange, pagination, onPaginationChange } = useDataGridState()

  const { data, isLoading, isFetching } = useQuery(
    itemsQueryOptions({ ...sortState, ...paginationState }),
  )

  return (
    <DataGrid
      columns={columns}
      rows={data?.items}
      totalCount={data?.total}
      isLoading={isLoading}
      isFetching={isFetching}
      sorting={sorting}
      onSortingChange={onSortingChange}
      pagination={pagination}
      onPaginationChange={onPaginationChange}
    />
  )
}
```

## URL pagination

For URL-backed lists, pass `pagination` and `onPaginationChange` together to
`useDataGridState`. Derive `pageIndex` from `search.page - 1` and `pageSize`
from `search.perPage`. Resolve functional updaters inside the navigation
`search(previous)` callback using that previous URL state, preserving other
search params. Pass the hook's pagination and handler to DataGrid.

The URL owns pagination in this mode. Do not copy it into local state with an
effect or reset local pagination before navigation; set `page: 1` in the same
URL update as a filter change. Lists without URL state can continue using
`initialPageIndex` and `initialPageSize` for local pagination.

## Column Definitions

- `accessorKey` — for direct field access
- `accessorFn` + `id` — for computed or nested values
- `cell` — only for custom rendering (badges, buttons, formatted dates)
- `header` — string or component

## Action Columns

```ts
{
  id: 'actions',
  enableSorting: false,
  size: 60,
  cell: ({ row }) => <RowActions item={row.original} />,
}
```

## Clickable Rows

Pass `rowLink` to make the entire row act as a single clickable surface (cursor changes to pointer). Two variants:

### `href` — wrap the row in a TanStack Router `<Link>`

Renders a stretched `<Link>` inside the first cell. Cmd/right-click "open in new tab", copy link and prefetch work out of the box.

```tsx
import { linkOptions } from '@tanstack/react-router'
;<DataGrid
  columns={columns}
  rows={rows}
  totalCount={total}
  rowLink={{
    kind: 'href',
    href: (row) =>
      linkOptions({
        to: '/admin/items/$id',
        params: { id: row.id },
      }),
  }}
/>
```

### `callback` — run an arbitrary click handler

Use when the action is not a route navigation (open a dialog, toggle a row, etc.).

```tsx
<DataGrid
  columns={columns}
  rows={rows}
  totalCount={total}
  rowLink={{
    kind: 'callback',
    onClick: (row) => openDetails(row),
  }}
/>
```

### Combining with interactive cells

The stretched link uses `z-0`; cell content stacks above it in the normal flow. Any interactive child (button, badge-as-button) inside a cell receives clicks as expected — they do not trigger the link. No `stopPropagation` needed in cell renderers.

## Empty State

DataGrid показывает empty state из коробки. Для кастомного содержимого передай
`emptyContent`; DataGrid сам не покажет его во время initial loading:

```tsx
<DataGrid
  {...props}
  emptyContent={<EmptyState action={<Button>Создать первый</Button>} />}
/>
```

Никогда не показывай empty state во время загрузки — передавай `isLoading` для
первой загрузки и `isFetching` для фонового обновления. DataGrid сохраняет
старые строки во время refetch и объявляет обновление assistive technology.

Когда строк нет, вместо всей таблицы (включая заголовки) показывается отдельный
блок по ширине контейнера с декоративной иконкой Inbox и `role="status"`.
Он не зависит от суммарной ширины колонок и поддерживает любой ReactNode в
`emptyContent`, включая кнопки. При `totalCount === 0` нижний счётчик и
пагинация скрыты. Если текущая страница пустая, но `totalCount > 0`, счётчик
показывает диапазон `0-0`, а навигация назад остаётся доступна даже после
сокращения списка до одной страницы.

## Filtering via Search Params

Фильтры таблицы — в URL search params (см. `.docs/router.md`):

```tsx
// routes/admin/items/index.tsx — adapter
export const Route = createFileRoute('/admin/items/')({
  validateSearch: itemsSearchSchema,
  component: ItemsRoute,
})

function ItemsRoute() {
  const search = Route.useSearch()
  return <ItemsPage search={search} />
}

// pages/items/ui/ItemsPage.tsx
function ItemsPage({ search }: ItemsPageProps) {
  const params = mapItemsSearchToParams(search)
  const gridState = useDataGridState()

  const { data, isLoading } = useQuery(itemsQueryOptions({ ...params, ...gridState }))

  return (
    <>
      <ItemsFilters /> {/* внутри navigate({ search: (prev) => ({ ...prev, status: 'active' }) }) */}
      <DataGrid ... />
    </>
  )
}
```

## Sticky Header, Pinning, Filtering, Visibility, Density, Selection & Expand

`DataGrid` is built on TanStack Table v9 features inside a single scroll
container (`maxHeight` default `600px`, `'none'` to disable):

- **Floating sticky header**: enabled by default (`stickyHeader={true}`) with
  backdrop blur and automatic scroll shadow (`data-scrolled-y`).
- **Sorting**: 1-click header sorting with `aria-sort` and optional
  `enableMultiSort` (priority badges `1`, `2`). Server-side by default; pass
  `clientSide` for local tables (enables sorted/filtered/paginated/faceted row
  models).
- **Search & Column Filters**: pass `enableGlobalFilter` for the search bar;
  declare `meta.filter` on columns (`type: 'text' | 'select' | 'date-range'`)
  for inline header popovers, faceted toolbar pills with counts, and removable
  active filter chips + reset-all action.
- **Column Pinning**: `enableColumnPinning` + `initialColumnPinning` /
  `columnPinning` / `onColumnPinningChange` (sticky left/right cells with edge
  shadows and header menu actions).
- **Column Visibility & Density**: `enableColumnVisibility` (`Колонки` checkbox
  dropdown) and `enableDensityToggle` (`compact` / `default` / `comfortable`).
- **Row Selection & Bulk Bar**: `enableRowSelection`, `getRowId`, and
  `bulkActions={(selectedRows, clear) => ...}` — prepends a checkbox column
  with indeterminate header state and renders a bulk actions bar when rows are
  selected. Keep selection state local, not in URL.
- **Expandable Rows**: pass `renderSubRow={(row) => ...}` to prepend an expand
  chevron column and render full-width detail panels.
- **Toolbar & Pagination**: optional `toolbar` slot, `pageSizeOptions` (e.g.
  `[10, 25, 50]`), first/last page buttons when `pageCount > 2`, and a subtle
  top progress bar during background `isFetching` refetches. Column headers
  support drag resizing and double-click size reset out of the box.

## Rules

- Always use `useDataGridState` for API-backed tables
- Keep `columns` in a separate file or a `const` outside the component
- Do not create local `DataTable` wrappers around `DataGrid`
- Do not use `ColumnDef` with `any` — always type the row data
- Pass the query loading state to `DataGrid.isLoading`; do not replace the
  table with a generic spinner while its data is loading
- When an entity has a detail page, make the row navigate to it with `rowLink`
  (`href`); keep action controls in the action column for their own operations
