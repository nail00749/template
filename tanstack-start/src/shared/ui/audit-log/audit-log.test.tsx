import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { IntlayerProvider } from 'react-intlayer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseInstant } from '@/shared/lib/temporal'
import { AuditLog, AuditLogSheet, type AuditLogEntry } from './index'

afterEach(() => {
  cleanup()
})

const SAMPLE_ENTRIES: AuditLogEntry[] = [
  {
    id: 'evt-1',
    action: 'updated',
    actor: { name: 'Анна Соколова', role: 'Legal' },
    timestamp: parseInstant('2026-12-30T11:30:00Z')!,
    changes: [{ field: 'slides', label: 'Слайдов', before: 10, after: 12 }],
    meta: { ip: '10.0.0.5' },
  },
  {
    id: 'evt-2',
    action: 'created',
    actor: { name: 'Дмитрий Волков' },
    timestamp: '2026-12-29T09:15:00Z',
  },
]

describe('AuditLog', () => {
  it('renders timeline entries with Temporal timestamps and field diffs', () => {
    render(
      <IntlayerProvider
        locale="ru"
        isCookieEnabled={false}
      >
        <AuditLog
          title="История изменений"
          entries={SAMPLE_ENTRIES}
        />
      </IntlayerProvider>,
    )

    expect(screen.getByText('История изменений')).toBeTruthy()
    expect(screen.getByText('Анна Соколова')).toBeTruthy()
    expect(screen.getByText('Legal')).toBeTruthy()
    expect(screen.getByText('Слайдов:')).toBeTruthy()
    expect(screen.getByText('10')).toBeTruthy()
    expect(screen.getByText('12')).toBeTruthy()
    expect(screen.getByText('ip: 10.0.0.5')).toBeTruthy()
    expect(screen.getByText('Дмитрий Волков')).toBeTruthy()
  })

  it('collapses long timelines and expands on click', () => {
    const many: AuditLogEntry[] = Array.from({ length: 4 }, (_, idx) => ({
      id: `e-${idx}`,
      action: 'updated',
      actor: { name: `User ${idx + 1}` },
      timestamp: '2026-12-30T10:00:00Z',
    }))

    render(
      <IntlayerProvider
        locale="ru"
        isCookieEnabled={false}
      >
        <AuditLog
          entries={many}
          maxVisible={2}
        />
      </IntlayerProvider>,
    )

    expect(screen.getByText('User 1')).toBeTruthy()
    expect(screen.queryByText('User 3')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Показать все события/ }))
    expect(screen.getByText('User 3')).toBeTruthy()
    expect(screen.getByText('User 4')).toBeTruthy()
  })

  it('renders empty state when entries list is empty', () => {
    render(
      <IntlayerProvider
        locale="ru"
        isCookieEnabled={false}
      >
        <AuditLog entries={[]} />
      </IntlayerProvider>,
    )

    expect(screen.getByText('Событий пока нет')).toBeTruthy()
  })

  it('lazy-loads AuditLogSheet only when opened and supports cursor pagination', async () => {
    const loadPage = vi.fn().mockImplementation(async ({ cursor }: { cursor?: string | null }) => {
      if (!cursor) {
        return { items: [SAMPLE_ENTRIES[0]!], nextCursor: 'page-2' }
      }
      return { items: [SAMPLE_ENTRIES[1]!], nextCursor: null }
    })

    const { rerender } = render(
      <IntlayerProvider
        locale="ru"
        isCookieEnabled={false}
      >
        <AuditLogSheet
          open={false}
          onOpenChange={() => undefined}
          loadPage={loadPage}
        />
      </IntlayerProvider>,
    )

    // Closed sheet must not trigger any fetch
    expect(loadPage).not.toHaveBeenCalled()

    rerender(
      <IntlayerProvider
        locale="ru"
        isCookieEnabled={false}
      >
        <AuditLogSheet
          open
          onOpenChange={() => undefined}
          loadPage={loadPage}
        />
      </IntlayerProvider>,
    )

    await waitFor(() => {
      expect(screen.getByText('Анна Соколова')).toBeTruthy()
    })
    expect(loadPage).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'Загрузить ещё' }))
    await waitFor(() => {
      expect(screen.getByText('Дмитрий Волков')).toBeTruthy()
    })
    expect(loadPage).toHaveBeenCalledTimes(2)
  })
})
