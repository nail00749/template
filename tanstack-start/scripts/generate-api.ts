import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import type * as HttpApiTransformer from '@effect/openapi-generator/HttpApiTransformer'
import * as OpenApiGenerator from '@effect/openapi-generator/OpenApiGenerator'
import * as NodeFileSystem from '@effect/platform-node/NodeFileSystem'
import { Console, Effect, FileSystem } from 'effect'
import { FetchHttpClient, HttpClient } from 'effect/http'
import type { OpenAPISpec, OpenAPISpecPathItem } from 'effect/http-api/OpenApi'

const PROJECT_ROOT = resolve(import.meta.dir, '..')

const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'] as const

const COMPONENT_SECTIONS = [
  'schemas',
  'parameters',
  'responses',
  'requestBodies',
  'headers',
  'examples',
  'links',
  'callbacks',
] as const

type ComponentSection = (typeof COMPONENT_SECTIONS)[number]

export interface ApiGroupConfig {
  readonly name: string
  readonly clientName: string
  readonly tags: ReadonlyArray<string>
  readonly outputPath: string
}

export const API_GROUPS: ReadonlyArray<ApiGroupConfig> = [
  {
    name: 'admin',
    clientName: 'AdminClient',
    tags: ['admin', 'templates'],
    outputPath: 'src/shared/api/admin/generated.ts',
  },
  {
    name: 'auth',
    clientName: 'AuthClient',
    tags: ['auth'],
    outputPath: 'src/shared/api/auth/generated.ts',
  },
]

export interface GenerateApiOptions {
  readonly name: string
  readonly typeOnly?: boolean
  readonly onWarning?: (warning: OpenApiGenerator.OpenApiGeneratorWarning) => void
}

export interface GenerateGroupOptions {
  readonly typeOnly?: boolean
  readonly outDir?: string
  readonly rootDir?: string
  readonly onWarning?: (warning: OpenApiGenerator.OpenApiGeneratorWarning) => void
}

export interface GeneratedGroupResult {
  readonly group: string
  readonly outputPath: string
  readonly source: string
}

export interface CliOptions {
  readonly typeOnly: boolean
  readonly group?: string
  readonly outDir?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isComponentSection(value: string): value is ComponentSection {
  return (COMPONENT_SECTIONS as ReadonlyArray<string>).includes(value)
}

function decodeJsonPointerSegment(segment: string): string {
  return segment.replace(/~1/g, '/').replace(/~0/g, '~')
}

function collectComponentRefs(
  node: unknown,
  found: Array<{ readonly section: ComponentSection; readonly name: string }>,
): void {
  if (Array.isArray(node)) {
    for (const item of node) {
      collectComponentRefs(item, found)
    }
    return
  }

  if (!isRecord(node)) {
    return
  }

  const ref = node.$ref
  if (typeof ref === 'string' && ref.startsWith('#/components/')) {
    const parts = ref.slice('#/components/'.length).split('/')
    const section = parts[0]
    const rawName = parts[1]
    if (section && rawName && isComponentSection(section)) {
      found.push({
        section,
        name: decodeJsonPointerSegment(rawName),
      })
    }
  }

  for (const value of Object.values(node)) {
    collectComponentRefs(value, found)
  }
}

/**
 * Returns a copy of an OpenAPI spec containing only operations matching the
 * given tags, along with transitively referenced component definitions.
 */
export function filterOpenApiSpecByTags(
  spec: OpenAPISpec,
  tags: ReadonlyArray<string>,
): OpenAPISpec {
  const tagSet = new Set(tags)
  const filteredPaths: Record<string, OpenAPISpecPathItem> = {}

  for (const [pathKey, pathItem] of Object.entries(spec.paths)) {
    if (!isRecord(pathItem)) {
      continue
    }

    const nextPathItem: Record<string, unknown> = {}
    let matchedCount = 0

    for (const [key, value] of Object.entries(pathItem as Record<string, unknown>)) {
      if ((HTTP_METHODS as ReadonlyArray<string>).includes(key)) {
        const operationTags = isRecord(value) ? value.tags : undefined
        if (
          Array.isArray(operationTags) &&
          operationTags.some((tag: unknown) => typeof tag === 'string' && tagSet.has(tag))
        ) {
          nextPathItem[key] = value
          matchedCount += 1
        }
      } else {
        nextPathItem[key] = value
      }
    }

    if (matchedCount > 0) {
      // Validated path item preserving non-operation fields and matched operations.
      filteredPaths[pathKey] = nextPathItem as OpenAPISpecPathItem
    }
  }

  const componentsRecord = isRecord(spec.components) ? spec.components : undefined
  const filteredComponents: Record<string, unknown> = {
    schemas: {},
    securitySchemes: spec.components?.securitySchemes ?? {},
  }

  if (componentsRecord) {
    const reachable = new Map<ComponentSection, Set<string>>()
    const queue: Array<{ readonly section: ComponentSection; readonly name: string }> = []
    collectComponentRefs(filteredPaths, queue)

    while (queue.length > 0) {
      const current = queue.shift()
      if (!current) {
        continue
      }

      let sectionSet = reachable.get(current.section)
      if (!sectionSet) {
        sectionSet = new Set<string>()
        reachable.set(current.section, sectionSet)
      }

      if (sectionSet.has(current.name)) {
        continue
      }
      sectionSet.add(current.name)

      const sectionObject = componentsRecord[current.section]
      if (isRecord(sectionObject) && current.name in sectionObject) {
        collectComponentRefs(sectionObject[current.name], queue)
      }
    }

    for (const [sectionKey, sectionValue] of Object.entries(componentsRecord)) {
      if (isComponentSection(sectionKey) && isRecord(sectionValue)) {
        const allowed = reachable.get(sectionKey)
        const kept: Record<string, unknown> = {}
        if (allowed && allowed.size > 0) {
          for (const [name, definition] of Object.entries(sectionValue)) {
            if (allowed.has(name)) {
              kept[name] = definition
            }
          }
        }

        if (sectionKey === 'schemas' || Object.keys(kept).length > 0) {
          filteredComponents[sectionKey] = kept
        }
      } else {
        // Keep securitySchemes and any non-ref-pruned metadata intact.
        filteredComponents[sectionKey] = sectionValue
      }
    }
  }

  const filteredTags = spec.tags?.filter((tag) => tagSet.has(tag.name))

  return {
    ...spec,
    paths: filteredPaths,
    // Constructed with required `schemas` and `securitySchemes` records.
    components: filteredComponents as unknown as OpenAPISpec['components'],
    ...(filteredTags ? { tags: filteredTags } : {}),
  }
}

/**
 * Generates Effect HTTP client TypeScript source from an OpenAPI specification
 * using `@effect/openapi-generator`.
 */
export function generateApiFromSpecEffect(
  spec: OpenAPISpec,
  options: GenerateApiOptions,
): Effect.Effect<string, HttpApiTransformer.HttpApiEndpointNameCollision> {
  const format: OpenApiGenerator.OpenApiGeneratorFormat = options.typeOnly
    ? 'httpclient-type-only'
    : 'httpclient'
  const layer = options.typeOnly
    ? OpenApiGenerator.layerTransformerTs
    : OpenApiGenerator.layerTransformerSchema

  return Effect.gen(function* () {
    const generator = yield* OpenApiGenerator.OpenApiGenerator
    return yield* generator.generate(spec, {
      name: options.name,
      format,
      onWarning: options.onWarning,
    })
  }).pipe(Effect.provide(layer))
}

/**
 * Filters a spec for one configured API group, generates its Effect client,
 * and writes the resulting TypeScript file to disk.
 */
export function generateGroupEffect(
  spec: OpenAPISpec,
  group: ApiGroupConfig,
  options?: GenerateGroupOptions,
): Effect.Effect<
  GeneratedGroupResult,
  HttpApiTransformer.HttpApiEndpointNameCollision | Error,
  FileSystem.FileSystem
> {
  return Effect.gen(function* () {
    const filteredSpec = filterOpenApiSpecByTags(spec, group.tags)
    const source = yield* generateApiFromSpecEffect(filteredSpec, {
      name: group.clientName,
      typeOnly: options?.typeOnly,
      onWarning: options?.onWarning,
    })

    const outputPath = options?.outDir
      ? resolve(options.outDir, group.name, 'generated.ts')
      : resolve(options?.rootDir ?? PROJECT_ROOT, group.outputPath)

    const fs = yield* FileSystem.FileSystem
    yield* fs
      .makeDirectory(dirname(outputPath), { recursive: true })
      .pipe(Effect.mapError((error) => new Error(`Failed to create directory: ${String(error)}`)))
    yield* fs
      .writeFileString(outputPath, source)
      .pipe(
        Effect.mapError((error) => new Error(`Failed to write ${outputPath}: ${String(error)}`)),
      )

    return {
      group: group.name,
      outputPath,
      source,
    }
  })
}

/**
 * Loads an OpenAPI JSON specification from either an HTTP(S) URL or a local
 * file path.
 */
export function loadOpenApiSpecEffect(
  source: string,
): Effect.Effect<OpenAPISpec, Error, FileSystem.FileSystem | HttpClient.HttpClient> {
  return Effect.gen(function* () {
    let rawJson: string

    if (/^https?:\/\//i.test(source)) {
      const client = yield* HttpClient.HttpClient
      const response = yield* client
        .get(source)
        .pipe(Effect.mapError((error) => new Error(`Failed to fetch ${source}: ${String(error)}`)))

      if (response.status < 200 || response.status >= 300) {
        return yield* Effect.fail(new Error(`Failed to fetch ${source}: HTTP ${response.status}`))
      }

      rawJson = yield* response.text.pipe(
        Effect.mapError((error) => new Error(`Failed to read response body: ${String(error)}`)),
      )
    } else {
      const fs = yield* FileSystem.FileSystem
      const filePath = resolve(source)
      rawJson = yield* fs
        .readFileString(filePath)
        .pipe(Effect.mapError((error) => new Error(`Failed to read ${filePath}: ${String(error)}`)))
    }

    const parsed = yield* Effect.try({
      try: () => JSON.parse(rawJson) as unknown,
      catch: (error) => new Error(`Invalid OpenAPI JSON from ${source}: ${String(error)}`),
    })

    if (!isRecord(parsed) || !isRecord(parsed.paths)) {
      return yield* Effect.fail(
        new Error(`OpenAPI specification from ${source} must be an object with a "paths" field`),
      )
    }

    // Validated top-level OpenAPI document shape.
    return parsed as unknown as OpenAPISpec
  })
}

export function parseCliArgs(argv: ReadonlyArray<string>): CliOptions {
  let typeOnly = false
  let group: string | undefined
  let outDir: string | undefined

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--type-only') {
      typeOnly = true
    } else if (arg === '--group' && argv[i + 1]) {
      group = argv[i + 1]
      i += 1
    } else if (arg.startsWith('--group=')) {
      group = arg.slice('--group='.length)
    } else if (arg === '--out' && argv[i + 1]) {
      outDir = argv[i + 1]
      i += 1
    } else if (arg.startsWith('--out=')) {
      outDir = arg.slice('--out='.length)
    }
  }

  return {
    typeOnly,
    ...(group ? { group } : {}),
    ...(outDir ? { outDir } : {}),
  }
}

function formatGeneratedFiles(paths: ReadonlyArray<string>): void {
  if (paths.length === 0) {
    return
  }

  const result = spawnSync('bun', ['fmt', '--no-script', '--write', ...paths], {
    cwd: PROJECT_ROOT,
    stdio: 'inherit',
  })

  if (result.status !== 0) {
    throw new Error(`bun fmt failed with exit code ${String(result.status)}`)
  }
}

const main = Effect.gen(function* () {
  const source = process.env.OPENAPI_URL
  if (!source) {
    return yield* Effect.fail(
      new Error(
        'OPENAPI_URL is required to generate API clients (HTTP(S) URL or local .json path)',
      ),
    )
  }

  const cli = parseCliArgs(process.argv.slice(2))
  const groups = cli.group ? API_GROUPS.filter((item) => item.name === cli.group) : API_GROUPS

  if (groups.length === 0) {
    const available = API_GROUPS.map((item) => item.name).join(', ')
    return yield* Effect.fail(
      new Error(`Unknown group "${cli.group ?? ''}". Available groups: ${available}`),
    )
  }

  const spec = yield* loadOpenApiSpecEffect(source)
  const warnings: Array<OpenApiGenerator.OpenApiGeneratorWarning> = []

  const results = yield* Effect.forEach(groups, (group) =>
    generateGroupEffect(spec, group, {
      typeOnly: cli.typeOnly,
      outDir: cli.outDir,
      onWarning: (warning) => {
        warnings.push(warning)
      },
    }),
  )

  for (const warning of warnings) {
    yield* Console.error(OpenApiGenerator.formatWarning(warning))
  }

  const writtenPaths = results.map((item) => item.outputPath)
  yield* Effect.try({
    try: () => formatGeneratedFiles(writtenPaths),
    catch: (error) => (error instanceof Error ? error : new Error(String(error))),
  })

  for (const result of results) {
    yield* Console.log(`Generated ${result.group} -> ${result.outputPath}`)
  }
}).pipe(Effect.provide(NodeFileSystem.layer), Effect.provide(FetchHttpClient.layer))

if (import.meta.main) {
  Effect.runPromise(main).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
}
