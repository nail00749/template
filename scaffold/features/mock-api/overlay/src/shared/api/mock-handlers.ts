import type { ApiRequestConfig } from './client'

interface MockSlide {
  id: string
  order: number
  title: string
  imageUrl: string
  zones: Array<{
    id: string
    name: string
    type: string
    x: number
    y: number
    width: number
    height: number
  }>
}

interface MockTemplate {
  id: string
  name: string
  description: string
  category: string
  department: string
  status: string
  slidesCount: number
  createdAt: string
  updatedAt: string
  slides: MockSlide[]
}

let isAuthenticated = true

let templatesStore: MockTemplate[] = [
  {
    id: 'tpl-corporate-q4',
    name: 'Corporate Q4 Executive Deck',
    description: 'Quarterly leadership deck with KPI cards and legal disclaimers.',
    category: 'Executive',
    department: 'Legal',
    status: 'active',
    slidesCount: 2,
    createdAt: '2026-11-12T10:00:00.000Z',
    updatedAt: '2026-12-20T14:30:00.000Z',
    slides: [
      {
        id: 'slide-1',
        order: 1,
        title: 'Cover Slide',
        imageUrl: '/logo.svg',
        zones: [
          { id: 'z-1', name: 'Headline', type: 'text', x: 8, y: 12, width: 64, height: 18 },
        ],
      },
      {
        id: 'slide-2',
        order: 2,
        title: 'Quarterly Summary',
        imageUrl: '/logo.svg',
        zones: [
          { id: 'z-2', name: 'KPI Block', type: 'chart', x: 10, y: 20, width: 80, height: 52 },
        ],
      },
    ],
  },
  {
    id: 'tpl-compliance-2026',
    name: 'Compliance & Risk Overview',
    description: 'Standard board compliance review presentation.',
    category: 'Compliance',
    department: 'Risk',
    status: 'active',
    slidesCount: 1,
    createdAt: '2026-12-01T09:15:00.000Z',
    updatedAt: '2026-12-24T11:00:00.000Z',
    slides: [
      {
        id: 'slide-3',
        order: 1,
        title: 'Risk Matrix',
        imageUrl: '/logo.svg',
        zones: [],
      },
    ],
  },
]

function normalizePathname(rawUrl: string): string {
  try {
    return new URL(rawUrl, 'http://mock.local').pathname
  } catch {
    return rawUrl.split('?')[0] ?? rawUrl
  }
}

export function isMockApiEnabled(): boolean {
  const flag =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_MOCK_API as string | undefined)
      : undefined
  return flag !== 'false'
}

export async function handleMockRequest<T>(config: ApiRequestConfig): Promise<{ handled: true; data: T } | { handled: false }> {
  if (!isMockApiEnabled()) {
    return { handled: false }
  }

  const method = (config.method ?? 'GET').toUpperCase()
  const pathname = normalizePathname(config.url)

  // Auth endpoints
  if (pathname.endsWith('/auth/me') && method === 'GET') {
    return {
      handled: true,
      data: (isAuthenticated
        ? {
            user: {
              id: 'mock-admin-1',
              email: 'admin@demo.local',
              name: 'Demo Admin',
              roles: ['admin'],
            },
          }
        : { user: null }) as T,
    }
  }

  if (pathname.endsWith('/auth/logout') && method === 'POST') {
    isAuthenticated = false
    return { handled: true, data: undefined as T }
  }

  // Templates list
  if (/\/templates\/?$/.test(pathname) && method === 'GET') {
    const items = templatesStore.map(({ slides: _slides, ...summary }) => summary)
    return {
      handled: true,
      data: {
        items,
        total: items.length,
        page: 1,
        pageSize: items.length || 10,
      } as T,
    }
  }

  // Template detail / update / delete
  const detailMatch = /\/templates\/([^/]+)\/?$/.exec(pathname)
  if (detailMatch) {
    const templateId = detailMatch[1]
    const index = templatesStore.findIndex((item) => item.id === templateId)

    if (method === 'GET' && index >= 0) {
      return { handled: true, data: templatesStore[index] as T }
    }

    if ((method === 'PATCH' || method === 'PUT') && index >= 0) {
      const patch =
        config.data && typeof config.data === 'object' ? (config.data as Partial<MockTemplate>) : {}
      templatesStore[index] = {
        ...templatesStore[index]!,
        ...patch,
        updatedAt: new Date().toISOString(),
      }
      return { handled: true, data: templatesStore[index] as T }
    }

    if (method === 'DELETE' && index >= 0) {
      templatesStore = templatesStore.filter((item) => item.id !== templateId)
      return { handled: true, data: undefined as T }
    }
  }

  return { handled: false }
}
