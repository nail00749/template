import { Config, Context, Effect, Layer, ManagedRuntime, Schema } from 'effect'
import type { OpenAPISpec } from 'effect/http-api/OpenApi'

const SESSION_COOKIE_NAME = 'session'
const SESSION_COOKIE_VALUE = 'e2e-session'

const E2E_USER = {
  id: 'e2e',
  email: 'e2e@example.com',
  name: 'E2E Admin',
  roles: ['admin'],
} as const

export const AuthenticatedUserSchema = Schema.Struct({
  id: Schema.String,
  email: Schema.NullOr(Schema.String),
  name: Schema.NullOr(Schema.String),
  roles: Schema.Array(Schema.String),
})

export const AuthMeResponseSchema = Schema.Struct({
  user: Schema.NullOr(AuthenticatedUserSchema),
})

export const TemplateSlideSchema = Schema.Struct({
  id: Schema.String,
  slide_number: Schema.Number,
  layout_name: Schema.String,
  preview_url: Schema.String,
  metadata_json: Schema.optional(Schema.NullOr(Schema.Record(Schema.String, Schema.Unknown))),
  is_active: Schema.Boolean,
  created_at: Schema.NullOr(Schema.String),
})

export const TemplateDetailSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  file_path: Schema.String,
  max_capacity_chars: Schema.Number,
  layout_config_json: Schema.optional(Schema.NullOr(Schema.Record(Schema.String, Schema.Unknown))),
  slides: Schema.Array(TemplateSlideSchema),
  created_at: Schema.NullOr(Schema.String),
  updated_at: Schema.NullOr(Schema.String),
})

export const TemplateListItemSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  max_capacity_chars: Schema.Number,
  slide_count: Schema.Number,
  created_at: Schema.NullOr(Schema.String),
})

export const TemplateListResponseSchema = Schema.Struct({
  items: Schema.Array(TemplateListItemSchema),
  total: Schema.Number,
  offset: Schema.Number,
  limit: Schema.Number,
})

export type StoredTemplate = typeof TemplateDetailSchema.Type
export type TemplateListItem = typeof TemplateListItemSchema.Type
export type TemplateListPayload = typeof TemplateListResponseSchema.Type

export interface ListTemplatesParams {
  readonly offset: number
  readonly limit: number
  readonly search?: string
}

export interface TemplateRepositoryService {
  readonly list: (params: ListTemplatesParams) => Effect.Effect<TemplateListPayload>
  readonly getById: (id: string) => Effect.Effect<StoredTemplate | undefined>
  readonly reset: () => Effect.Effect<number>
}

export class TemplateRepository extends Context.Service<
  TemplateRepository,
  TemplateRepositoryService
>()('e2e/TemplateRepository') {}

function createSeedTemplates(): Array<StoredTemplate> {
  return [
    {
      id: 'tpl-corporate-2026',
      name: 'Корпоративный шаблон 2026',
      file_path: 'templates/corporate-2026.pptx',
      max_capacity_chars: 1800,
      layout_config_json: { theme: 'corporate', columns: 2 },
      slides: [
        {
          id: 'slide-corp-1',
          slide_number: 1,
          layout_name: 'Title Slide',
          preview_url: '/api/v1/admin/templates/tpl-corporate-2026/slides/1/preview',
          metadata_json: { role: 'cover' },
          is_active: true,
          created_at: '2026-01-10T09:00:00.000Z',
        },
        {
          id: 'slide-corp-2',
          slide_number: 2,
          layout_name: 'Two Columns',
          preview_url: '/api/v1/admin/templates/tpl-corporate-2026/slides/2/preview',
          metadata_json: { role: 'content' },
          is_active: true,
          created_at: '2026-01-10T09:05:00.000Z',
        },
      ],
      created_at: '2026-01-10T09:00:00.000Z',
      updated_at: '2026-01-15T12:30:00.000Z',
    },
    {
      id: 'tpl-legal-brief',
      name: 'Юридическая справка',
      file_path: 'templates/legal-brief.pptx',
      max_capacity_chars: 2400,
      layout_config_json: { theme: 'legal', columns: 1 },
      slides: [
        {
          id: 'slide-legal-1',
          slide_number: 1,
          layout_name: 'Executive Summary',
          preview_url: '/api/v1/admin/templates/tpl-legal-brief/slides/1/preview',
          metadata_json: { role: 'summary' },
          is_active: true,
          created_at: '2026-02-01T10:00:00.000Z',
        },
      ],
      created_at: '2026-02-01T10:00:00.000Z',
      updated_at: '2026-02-05T14:20:00.000Z',
    },
    {
      id: 'tpl-board-report',
      name: 'Отчёт для совета директоров',
      file_path: 'templates/board-report.pptx',
      max_capacity_chars: 3200,
      layout_config_json: { theme: 'executive', columns: 2 },
      slides: [
        {
          id: 'slide-board-1',
          slide_number: 1,
          layout_name: 'Cover',
          preview_url: '/api/v1/admin/templates/tpl-board-report/slides/1/preview',
          metadata_json: null,
          is_active: true,
          created_at: '2026-03-01T08:00:00.000Z',
        },
        {
          id: 'slide-board-2',
          slide_number: 2,
          layout_name: 'KPI Grid',
          preview_url: '/api/v1/admin/templates/tpl-board-report/slides/2/preview',
          metadata_json: null,
          is_active: true,
          created_at: '2026-03-01T08:05:00.000Z',
        },
        {
          id: 'slide-board-3',
          slide_number: 3,
          layout_name: 'Risk Matrix',
          preview_url: '/api/v1/admin/templates/tpl-board-report/slides/3/preview',
          metadata_json: null,
          is_active: true,
          created_at: '2026-03-01T08:10:00.000Z',
        },
      ],
      created_at: '2026-03-01T08:00:00.000Z',
      updated_at: '2026-03-02T16:45:00.000Z',
    },
  ]
}

function cloneTemplates(templates: ReadonlyArray<StoredTemplate>): Array<StoredTemplate> {
  return templates.map((template) => ({
    ...template,
    layout_config_json: template.layout_config_json ? { ...template.layout_config_json } : null,
    slides: template.slides.map((slide) => ({
      ...slide,
      metadata_json: slide.metadata_json ? { ...slide.metadata_json } : null,
    })),
  }))
}

function toListItem(template: StoredTemplate): TemplateListItem {
  return {
    id: template.id,
    name: template.name,
    max_capacity_chars: template.max_capacity_chars,
    slide_count: template.slides.length,
    created_at: template.created_at,
  }
}

export function createE2eServerLayer(
  initialTemplates?: ReadonlyArray<StoredTemplate>,
): Layer.Layer<TemplateRepository> {
  return Layer.sync(TemplateRepository, () => {
    const seed = initialTemplates ? cloneTemplates(initialTemplates) : createSeedTemplates()
    let store: Array<StoredTemplate> = cloneTemplates(seed)

    const service: TemplateRepositoryService = {
      list: ({ offset, limit, search }) =>
        Effect.sync(() => {
          const normalizedQuery = search?.trim().toLowerCase()
          const filtered = normalizedQuery
            ? store.filter(
                (item) =>
                  item.name.toLowerCase().includes(normalizedQuery) ||
                  item.id.toLowerCase().includes(normalizedQuery),
              )
            : store
          const sliced = filtered.slice(offset, offset + limit).map(toListItem)

          return {
            items: sliced,
            total: filtered.length,
            offset,
            limit,
          }
        }),

      getById: (id) => Effect.sync(() => store.find((item) => item.id === id)),

      reset: () =>
        Effect.sync(() => {
          store = cloneTemplates(seed)
          return store.length
        }),
    }

    return service
  })
}

export const E2E_OPENAPI_SPEC: OpenAPISpec = {
  openapi: '3.1.0',
  info: {
    title: 'Proback Legal E2E Mock API',
    version: '1.0.0',
  },
  security: [],
  tags: [
    { name: 'auth', description: 'Authentication endpoints' },
    { name: 'admin', description: 'Admin endpoints' },
    { name: 'templates', description: 'Template management endpoints' },
  ],
  paths: {
    '/api/v1/auth/me': {
      get: {
        tags: ['auth'],
        operationId: 'meApiV1AuthMeGet',
        parameters: [],
        security: [],
        responses: {
          '200': {
            description: 'Current authenticated user',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AuthMeResponse' },
              },
            },
          },
          '401': {
            description: 'Unauthorized',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorDetail' },
              },
            },
          },
        },
      },
    },
    '/api/v1/auth/login': {
      post: {
        tags: ['auth'],
        operationId: 'loginApiV1AuthLoginPost',
        parameters: [],
        security: [],
        responses: {
          '200': {
            description: 'Authenticated session created',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AuthMeResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/auth/logout': {
      post: {
        tags: ['auth'],
        operationId: 'logoutApiV1AuthLogoutPost',
        parameters: [],
        security: [],
        responses: {
          '200': {
            description: 'Session cleared',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/LogoutResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/admin/templates': {
      get: {
        tags: ['admin', 'templates'],
        operationId: 'listTemplatesApiV1AdminTemplatesGet',
        parameters: [
          {
            name: 'offset',
            in: 'query',
            required: false,
            schema: { type: 'integer', minimum: 0 },
          },
          {
            name: 'limit',
            in: 'query',
            required: false,
            schema: { type: 'integer', minimum: 1, maximum: 500 },
          },
          {
            name: 'search',
            in: 'query',
            required: false,
            schema: { type: 'string' },
          },
        ],
        security: [],
        responses: {
          '200': {
            description: 'Paginated list of templates',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TemplateListResponse' },
              },
            },
          },
        },
      },
      post: {
        tags: ['admin', 'templates'],
        operationId: 'uploadTemplateApiV1AdminTemplatesPost',
        parameters: [],
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/TemplateCreate' },
            },
          },
        },
        responses: {
          '201': {
            description: 'Created template',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TemplateDetailResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/admin/templates/{templateId}': {
      get: {
        tags: ['admin', 'templates'],
        operationId: 'getTemplateApiV1AdminTemplatesTemplateIdGet',
        parameters: [
          {
            name: 'templateId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        security: [],
        responses: {
          '200': {
            description: 'Template details',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TemplateDetailResponse' },
              },
            },
          },
          '404': {
            description: 'Template not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorDetail' },
              },
            },
          },
        },
      },
      put: {
        tags: ['admin', 'templates'],
        operationId: 'updateTemplateApiV1AdminTemplatesTemplateIdPut',
        parameters: [
          {
            name: 'templateId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/TemplateUpdate' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Updated template',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TemplateDetailResponse' },
              },
            },
          },
          '404': {
            description: 'Template not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorDetail' },
              },
            },
          },
        },
      },
      delete: {
        tags: ['admin', 'templates'],
        operationId: 'deleteTemplateApiV1AdminTemplatesTemplateIdDelete',
        parameters: [
          {
            name: 'templateId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        security: [],
        responses: {
          '204': {
            description: 'Template deleted',
          },
          '404': {
            description: 'Template not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorDetail' },
              },
            },
          },
        },
      },
    },
  },
  components: {
    securitySchemes: {},
    schemas: {
      AuthenticatedUser: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', minLength: 1, maxLength: 256 },
          email: { type: ['string', 'null'] },
          name: { type: ['string', 'null'] },
          roles: { type: 'array', items: { type: 'string' } },
        },
      },
      AuthMeResponse: {
        type: 'object',
        properties: {
          user: {
            anyOf: [{ $ref: '#/components/schemas/AuthenticatedUser' }, { type: 'null' }],
          },
        },
      },
      LogoutResponse: {
        type: 'object',
        required: ['ok'],
        properties: {
          ok: { type: 'boolean' },
        },
      },
      ErrorDetail: {
        type: 'object',
        required: ['detail'],
        properties: {
          detail: { type: 'string' },
        },
      },
      TemplateSlideResponse: {
        type: 'object',
        required: ['id', 'slide_number', 'layout_name', 'preview_url', 'is_active'],
        properties: {
          id: { type: 'string' },
          slide_number: { type: 'integer' },
          layout_name: { type: 'string' },
          preview_url: { type: 'string' },
          metadata_json: { type: ['object', 'null'] },
          is_active: { type: 'boolean' },
          created_at: { type: ['string', 'null'] },
        },
      },
      TemplateListItemResponse: {
        type: 'object',
        required: ['id', 'name', 'max_capacity_chars', 'slide_count'],
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          max_capacity_chars: { type: 'integer' },
          slide_count: { type: 'integer' },
          created_at: { type: ['string', 'null'] },
        },
      },
      TemplateListResponse: {
        type: 'object',
        required: ['items', 'total', 'offset', 'limit'],
        properties: {
          items: {
            type: 'array',
            items: { $ref: '#/components/schemas/TemplateListItemResponse' },
          },
          total: { type: 'integer' },
          offset: { type: 'integer' },
          limit: { type: 'integer' },
        },
      },
      TemplateDetailResponse: {
        type: 'object',
        required: ['id', 'name', 'file_path', 'max_capacity_chars', 'slides'],
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          file_path: { type: 'string' },
          max_capacity_chars: { type: 'integer' },
          layout_config_json: { type: ['object', 'null'] },
          slides: {
            type: 'array',
            items: { $ref: '#/components/schemas/TemplateSlideResponse' },
          },
          created_at: { type: ['string', 'null'] },
          updated_at: { type: ['string', 'null'] },
        },
      },
      TemplateCreate: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string', minLength: 1 },
          max_capacity_chars: { type: 'integer' },
          file_path: { type: 'string' },
          layout_config_json: { type: ['object', 'null'] },
        },
      },
      TemplateUpdate: {
        type: 'object',
        properties: {
          name: { type: ['string', 'null'] },
          max_capacity_chars: { type: ['integer', 'null'] },
          layout_config_json: { type: ['object', 'null'] },
        },
      },
    },
  },
}

function buildCorsHeaders(request: Request): Headers {
  const origin = request.headers.get('origin') ?? '*'
  const requestedHeaders =
    request.headers.get('access-control-request-headers') ??
    'Content-Type, Authorization, X-Requested-With'
  const headers = new Headers()
  headers.set('Access-Control-Allow-Origin', origin)
  headers.set('Access-Control-Allow-Credentials', 'true')
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
  headers.set('Access-Control-Allow-Headers', requestedHeaders)
  headers.set('Vary', 'Origin')
  return headers
}

function jsonResponse(
  request: Request,
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  const headers = buildCorsHeaders(request)
  headers.set('Content-Type', 'application/json; charset=utf-8')
  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) {
      headers.set(key, value)
    }
  }
  return new Response(JSON.stringify(body), { status, headers })
}

function emptyResponse(
  request: Request,
  status: number,
  extraHeaders?: Record<string, string>,
): Response {
  const headers = buildCorsHeaders(request)
  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) {
      headers.set(key, value)
    }
  }
  return new Response(null, { status, headers })
}

function hasValidSessionCookie(request: Request): boolean {
  const cookieHeader = request.headers.get('cookie')
  if (!cookieHeader) {
    return false
  }
  return cookieHeader.split(';').some((part) => {
    const [rawName, ...rest] = part.trim().split('=')
    return rawName === SESSION_COOKIE_NAME && rest.join('=') === SESSION_COOKIE_VALUE
  })
}

function parseNonNegativeInt(value: string | null, fallback: number): number {
  if (!value) {
    return fallback
  }
  const parsed = Number.parseInt(value, 10)
  if (!Number.isFinite(parsed) || parsed < 0) {
    return fallback
  }
  return parsed
}

function handleRequestEffect(request: Request): Effect.Effect<Response, never, TemplateRepository> {
  return Effect.gen(function* () {
    const method = request.method.toUpperCase()
    if (method === 'OPTIONS') {
      return emptyResponse(request, 204)
    }

    const url = new URL(request.url)
    const pathname = url.pathname

    if (method === 'GET' && pathname === '/health') {
      return jsonResponse(request, { ok: true })
    }

    if (method === 'GET' && pathname === '/openapi.json') {
      return jsonResponse(request, E2E_OPENAPI_SPEC)
    }

    if (method === 'GET' && pathname === '/api/v1/auth/me') {
      if (!hasValidSessionCookie(request)) {
        return jsonResponse(request, { detail: 'Unauthorized' }, 401)
      }
      return jsonResponse(request, { user: E2E_USER })
    }

    if (method === 'POST' && pathname === '/api/v1/auth/login') {
      return jsonResponse(request, { user: E2E_USER }, 200, {
        'Set-Cookie': `${SESSION_COOKIE_NAME}=${SESSION_COOKIE_VALUE}; Path=/; SameSite=Lax`,
      })
    }

    if (method === 'POST' && pathname === '/api/v1/auth/logout') {
      return jsonResponse(request, { ok: true }, 200, {
        'Set-Cookie': `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`,
      })
    }

    const repo = yield* TemplateRepository

    if (method === 'POST' && pathname === '/api/v1/e2e/reset') {
      const total = yield* repo.reset()
      return jsonResponse(request, { ok: true, total })
    }

    if (pathname.startsWith('/api/v1/admin/')) {
      if (!hasValidSessionCookie(request)) {
        return jsonResponse(request, { detail: 'Unauthorized' }, 401)
      }

      if (pathname === '/api/v1/admin/templates' && method === 'GET') {
        const offset = parseNonNegativeInt(url.searchParams.get('offset'), 0)
        const rawLimit = parseNonNegativeInt(url.searchParams.get('limit'), 100)
        const limit = Math.min(Math.max(rawLimit, 1), 500)
        const search = url.searchParams.get('search') ?? url.searchParams.get('q') ?? undefined

        const payload = yield* repo.list({ offset, limit, search })
        return jsonResponse(request, payload)
      }

      const templateMatch = /^\/api\/v1\/admin\/templates\/([^/]+)$/.exec(pathname)
      if (templateMatch && method === 'GET') {
        const templateId = decodeURIComponent(templateMatch[1])
        const found = yield* repo.getById(templateId)
        if (!found) {
          return jsonResponse(request, { detail: 'Template not found' }, 404)
        }
        return jsonResponse(request, found)
      }
    }

    return jsonResponse(request, { detail: 'Not found' }, 404)
  })
}

const E2eApiPortConfig = Config.Port('E2E_API_PORT').pipe(Config.withDefault(4174))

export interface StartE2eServerOptions {
  readonly port?: number
  readonly initialTemplates?: ReadonlyArray<StoredTemplate>
}

export interface RunningE2eServer {
  readonly server: ReturnType<typeof Bun.serve>
  readonly port: number
  readonly url: string
  readonly runtime: ManagedRuntime.ManagedRuntime<TemplateRepository, never>
  readonly stop: () => Promise<void>
}

export async function startE2eServer(options?: StartE2eServerOptions): Promise<RunningE2eServer> {
  const port =
    options?.port ??
    (await Effect.runPromise(
      Effect.gen(function* () {
        return yield* E2eApiPortConfig
      }),
    ))

  const runtime = ManagedRuntime.make(createE2eServerLayer(options?.initialTemplates))

  const server = Bun.serve({
    port,
    fetch: (request) => runtime.runPromise(handleRequestEffect(request)),
  })

  const actualPort = server.port ?? port
  const url = `http://localhost:${actualPort}`

  return {
    server,
    port: actualPort,
    url,
    runtime,
    stop: async () => {
      await server.stop(true)
      await runtime.dispose()
    },
  }
}

if (import.meta.main) {
  const running = await startE2eServer()
  console.log(`E2E Effect mock server listening on ${running.url}`)

  const shutdown = () => {
    void running.stop().finally(() => {
      process.exit(0)
    })
  }

  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}
