import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { IntlayerProvider } from 'react-intlayer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DataGrid, type DataGridColumnDef } from '../DataGrid'

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  useNavigate: () => vi.fn(),
  Link: ({ children, ...props }: React.ComponentProps<'a'>) => <a {...props}>{children}</a>,
}))

interface DemoRow {
  id: string
  name: string
  category: string
}

const rows: DemoRow[] = [
  { id: '1', name: 'Contract A', category: 'Legal' },
  { id: '2', name: 'Contract B', category: 'Finance' },
]

const columns: Array<DataGridColumnDef<DemoRow>> = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'category', header: 'Category' },
]

describe('DataGrid enhancements: floating bulk actions and storageKey persistence', () => {
  afterEach(() => {
    cleanup()
    window.localStorage.clear()
  })

  it('renders a floating bulk actions bar when bulkActionsPosition="floating"', () => {
    const onArchive = vi.fn()

    render(
      <IntlayerProvider
        locale="en"
        isCookieEnabled={false}
      >
        <DataGrid
          columns={columns}
          rows={rows}
          clientSide
          enableRowSelection
          bulkActionsPosition="floating"
          bulkActions={(selected, clear) => (
            <button
              type="button"
              onClick={() => {
                onArchive(selected.map((r) => r.id))
                clear()
              }}
            >
              Archive selected
            </button>
          )}
        />
      </IntlayerProvider>,
    )

    const checkboxes = screen.getAllByRole('checkbox')
    fireEvent.click(checkboxes[1]!)

    const floatingBar = document.querySelector('[data-slot="data-grid-floating-bulk-bar"]')
    expect(floatingBar).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Archive selected' }))
    expect(onArchive).toHaveBeenCalledWith(['1'])
    expect(document.querySelector('[data-slot="data-grid-floating-bulk-bar"]')).toBeNull()
  })

  it('restores persisted column visibility from localStorage when storageKey is set', () => {
    window.localStorage.setItem(
      'datagrid:demo-table:visibility',
      JSON.stringify({ category: false }),
    )

    render(
      <IntlayerProvider
        locale="en"
        isCookieEnabled={false}
      >
        <DataGrid
          columns={columns}
          rows={rows}
          clientSide
          enableColumnVisibility
          storageKey="demo-table"
        />
      </IntlayerProvider>,
    )

    expect(screen.getByText('Contract A')).toBeTruthy()
    expect(screen.queryByText('Legal')).toBeNull()
  })
})
