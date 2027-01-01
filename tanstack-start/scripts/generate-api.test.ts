import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'bun:test'
import * as NodeFileSystem from '@effect/platform-node/NodeFileSystem'
import { Effect } from 'effect'
import type { OpenAPISpec } from 'effect/http-api/OpenApi'
import ts from 'typescript'
import {
  API_GROUPS,
  filterOpenApiSpecByTags,
  generateApiFromSpecEffect,
  generateGroupEffect,
  parseCliArgs,
} from './generate-api'

const sampleOpenApiSpec: OpenAPISpec = {
  openapi: '3.1.0',
  info: {
    title: 'Sample Proback Legal API',
    version: '1.0.0',
  },
  security: [],
  tags: [
    { name: 'admin', description: 'Admin operations' },
    { name: 'templates', description: 'Template operations' },
    { name: 'auth', description: 'Auth operations' },
  ],
  paths: {
    '/api/v1/admin/templates': {
      get: {
        tags: ['templates'],
        operationId: 'listTemplates',
        parameters: [],
        security: [],
        responses: {
          '200': {
            description: 'Template list',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TemplateListResponse' },
              },
            },
          },
        },
      },
      post: {
        tags: ['admin'],
        operationId: 'createTemplate',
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
                schema: { $ref: '#/components/schemas/TemplateItem' },
              },
            },
          },
        },
      },
    },
    '/api/v1/auth/me': {
      get: {
        tags: ['auth'],
        operationId: 'getCurrentUser',
        parameters: [],
        security: [],
        responses: {
          '200': {
            description: 'Current user',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AuthUser' },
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
      TemplateListResponse: {
        type: 'object',
        required: ['items'],
        properties: {
          items: {
            type: 'array',
            items: { $ref: '#/components/schemas/TemplateItem' },
          },
        },
      },
      TemplateItem: {
        type: 'object',
        required: ['id', 'title', 'status'],
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          status: { $ref: '#/components/schemas/TemplateStatus' },
        },
      },
      TemplateStatus: {
        type: 'string',
        enum: ['draft', 'published'],
      },
      TemplateCreate: {
        type: 'object',
        required: ['title'],
        properties: {
          title: { type: 'string' },
        },
      },
      AuthUser: {
        type: 'object',
        required: ['id', 'email'],
        properties: {
          id: { type: 'string' },
          email: { type: 'string' },
        },
      },
      UnusedSchema: {
        type: 'object',
        properties: {
          ignored: { type: 'boolean' },
        },
      },
    },
  },
}

describe('generate-api', () => {
  it('filters paths and transitively referenced component schemas by tags', () => {
    const adminSpec = filterOpenApiSpecByTags(sampleOpenApiSpec, ['admin', 'templates'])
    expect(Object.keys(adminSpec.paths)).toEqual(['/api/v1/admin/templates'])
    expect(Object.keys(adminSpec.components?.schemas ?? {}).sort()).toEqual([
      'TemplateCreate',
      'TemplateItem',
      'TemplateListResponse',
      'TemplateStatus',
    ])

    const authSpec = filterOpenApiSpecByTags(sampleOpenApiSpec, ['auth'])
    expect(Object.keys(authSpec.paths)).toEqual(['/api/v1/auth/me'])
    expect(Object.keys(authSpec.components?.schemas ?? {})).toEqual(['AuthUser'])
  })

  it('generates Effect Schema models and HttpClient factory with @effect/openapi-generator', async () => {
    const adminSpec = filterOpenApiSpecByTags(sampleOpenApiSpec, ['admin', 'templates'])
    const source = await Effect.runPromise(
      generateApiFromSpecEffect(adminSpec, { name: 'AdminClient' }),
    )

    expect(source).toContain('import * as Schema from "effect/Schema"')
    expect(source).toContain('export const TemplateItem')
    expect(source).toContain('export const TemplateStatus')
    expect(source).toContain('export const make =')
    expect(source).toContain('listTemplates')
    expect(source).toContain('createTemplate')
    expect(source).not.toContain('AuthUser')
    expect(source).not.toContain('getCurrentUser')

    // Ensure generated TypeScript parses cleanly with zero syntax diagnostics.
    const transpile = ts.transpileModule(source, {
      reportDiagnostics: true,
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
      },
    })
    expect(transpile.diagnostics ?? []).toEqual([])
  })

  it('supports --type-only mode via layerTransformerTs', async () => {
    const authSpec = filterOpenApiSpecByTags(sampleOpenApiSpec, ['auth'])
    const source = await Effect.runPromise(
      generateApiFromSpecEffect(authSpec, { name: 'AuthClient', typeOnly: true }),
    )

    expect(source).toContain('export type AuthUser')
    expect(source).not.toContain('export const AuthUser =')
    expect(source).not.toContain('Schema.Struct')
    expect(source).toContain('export const make =')
    expect(source).toContain('getCurrentUser')
  })

  it('writes generated group output to the requested directory', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'effect-openapi-gen-'))
    try {
      const authGroup = API_GROUPS.find((item) => item.name === 'auth')
      expect(authGroup).toBeDefined()
      if (!authGroup) {
        return
      }

      const result = await Effect.runPromise(
        generateGroupEffect(sampleOpenApiSpec, authGroup, { outDir: tempDir }).pipe(
          Effect.provide(NodeFileSystem.layer),
        ),
      )

      expect(result.group).toBe('auth')
      expect(result.outputPath).toBe(join(tempDir, 'auth', 'generated.ts'))
      const written = readFileSync(result.outputPath, 'utf8')
      expect(written).toBe(result.source)
      expect(written).toContain('export const AuthUser')
      expect(written).toContain('export const make =')
    } finally {
      rmSync(tempDir, { recursive: true, force: true })
    }
  })

  it('parses CLI flags', () => {
    expect(parseCliArgs(['--type-only', '--group', 'auth', '--out=/tmp/api'])).toEqual({
      typeOnly: true,
      group: 'auth',
      outDir: '/tmp/api',
    })
  })
})
