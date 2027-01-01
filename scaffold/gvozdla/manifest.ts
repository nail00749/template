import { Effect, Schema } from 'effect'
import { lstat, readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { FsError, ManifestError } from '../errors'

export const MANIFEST_PATH = 'template.manifest.json'

const RESERVED_SEGMENTS = new Set(['.git', '.template', '.template.json', 'node_modules'])
const FORBIDDEN_IDENTIFIERS = new Set(['constructor', 'prototype'])
const IDENTIFIER_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export interface GroupDefinition {
  description?: string
  include: string[]
  exclude: string[]
  requires: string[]
  update: 'merge' | 'create-only'
}

export interface TemplateManifest {
  schemaVersion: 1
  id: string
  name?: string
  sourceRoot: string
  renderer: { id: 'gvozdla-files'; version: 1 }
  groups: Record<string, GroupDefinition>
}

export function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function keysEffect(
  value: Record<string, unknown>,
  allowed: ReadonlyArray<string>,
  label: string,
): Effect.Effect<void, ManifestError> {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      return Effect.fail(new ManifestError({ message: `Unsupported ${label} field: ${key}` }))
    }
  }
  return Effect.void
}

export function identifier(value: unknown): value is string {
  return (
    typeof value === 'string' && IDENTIFIER_RE.test(value) && !FORBIDDEN_IDENTIFIERS.has(value)
  )
}

function validateSafePathReason(value: string, label: string, glob: boolean): true | string {
  if (
    !value ||
    value.includes('\\') ||
    Array.from(value).some((character) => {
      const code = character.charCodeAt(0)
      return code < 32 || code === 127
    }) ||
    value.startsWith('/') ||
    /^[a-zA-Z]:/.test(value)
  ) {
    return `${label} must be a safe relative path`
  }
  const parts = value.split('/')
  if (
    parts.some((part) => !part || part === '.' || part === '..') ||
    (!glob && /[*?{}[\]]/.test(value))
  ) {
    return `${label} must be a safe relative path: ${value}`
  }
  if (parts.some((part) => RESERVED_SEGMENTS.has(part.toLowerCase()))) {
    return `${label} uses a reserved path: ${value}`
  }
  return true
}

export const IdentifierSchema = Schema.String.check(
  Schema.makeFilter((value) => identifier(value) || `Invalid identifier: ${value}`),
)

export function makeSafePathSchema(label = 'Path', glob = false) {
  return Schema.String.check(
    Schema.makeFilter((value) => validateSafePathReason(value, label, glob)),
  )
}

export const SafePathSchema = makeSafePathSchema('Path', false)
export const SafeGlobPathSchema = makeSafePathSchema('Path', true)

export const GroupDefinitionSchema = Schema.Struct({
  description: Schema.optionalKey(Schema.String),
  include: Schema.NonEmptyArray(SafeGlobPathSchema),
  exclude: Schema.optionalKey(Schema.Array(SafeGlobPathSchema)),
  requires: Schema.optionalKey(Schema.Array(IdentifierSchema)),
  update: Schema.Literals(['merge', 'create-only']),
})

export const RendererSchema = Schema.Struct({
  id: Schema.Literal('gvozdla-files'),
  version: Schema.Literal(1),
})

export const TemplateManifestSchema = Schema.Struct({
  schemaVersion: Schema.Literal(1),
  id: IdentifierSchema,
  name: Schema.optionalKey(Schema.String),
  sourceRoot: makeSafePathSchema('sourceRoot', false),
  renderer: RendererSchema,
  groups: Schema.Record(IdentifierSchema, GroupDefinitionSchema),
})

export function safePathEffect(
  value: unknown,
  label = 'Path',
  glob = false,
): Effect.Effect<string, ManifestError> {
  if (typeof value !== 'string') {
    return Effect.fail(new ManifestError({ message: `${label} must be a safe relative path` }))
  }
  const check = validateSafePathReason(value, label, glob)
  if (check !== true) {
    return Effect.fail(new ManifestError({ message: check }))
  }
  return Effect.succeed(value)
}

export function safePath(value: unknown, label = 'Path', glob = false): string {
  return Effect.runSync(safePathEffect(value, label, glob))
}

export function parseGroupEffect(
  value: unknown,
  label: string,
): Effect.Effect<GroupDefinition, ManifestError> {
  return Effect.gen(function* () {
    if (!record(value)) {
      return yield* Effect.fail(new ManifestError({ message: `Invalid group ${label}` }))
    }
    yield* keysEffect(
      value,
      ['description', 'include', 'exclude', 'requires', 'update'],
      `group ${label}`,
    )

    if (value.description !== undefined && typeof value.description !== 'string') {
      return yield* Effect.fail(new ManifestError({ message: `Invalid group description: ${label}` }))
    }

    const validatePatterns = (field: string, required = false): Effect.Effect<string[], ManifestError> =>
      Effect.gen(function* () {
        const input = value[field] ?? (required ? undefined : [])
        if (!Array.isArray(input) || (required && input.length === 0)) {
          return yield* Effect.fail(
            new ManifestError({ message: `Invalid ${field} in group ${label}` }),
          )
        }
        const validated: string[] = []
        for (const path of input) {
          validated.push(yield* safePathEffect(path, `${label}.${field}`, true))
        }
        return validated
      })

    const include = yield* validatePatterns('include', true)
    const exclude = yield* validatePatterns('exclude', false)
    const rawRequires = value.requires ?? []
    if (!Array.isArray(rawRequires) || !rawRequires.every(identifier)) {
      return yield* Effect.fail(new ManifestError({ message: `Invalid requires in group ${label}` }))
    }
    if (value.update !== 'merge' && value.update !== 'create-only') {
      return yield* Effect.fail(
        new ManifestError({ message: `Invalid update policy in group ${label}` }),
      )
    }

    const decoded = yield* Schema.decodeUnknownEffect(GroupDefinitionSchema)(
      {
        ...(typeof value.description === 'string' ? { description: value.description } : {}),
        include,
        exclude,
        requires: [...new Set(rawRequires)],
        update: value.update,
      },
      { onExcessProperty: 'error' },
    ).pipe(
      Effect.mapError((cause) => new ManifestError({ message: `Invalid group ${label}`, cause })),
    )

    return {
      ...(decoded.description !== undefined ? { description: decoded.description } : {}),
      include: [...decoded.include],
      exclude: [...(decoded.exclude ?? [])],
      requires: [...(decoded.requires ?? [])],
      update: decoded.update,
    }
  })
}

export function parseGroup(value: unknown, label: string): GroupDefinition {
  return Effect.runSync(parseGroupEffect(value, label))
}

export function parseManifestEffect(value: unknown): Effect.Effect<TemplateManifest, ManifestError> {
  return Effect.gen(function* () {
    if (!record(value)) {
      return yield* Effect.fail(new ManifestError({ message: 'Invalid template manifest' }))
    }
    yield* keysEffect(
      value,
      ['schemaVersion', 'id', 'name', 'sourceRoot', 'renderer', 'groups'],
      'manifest',
    )
    if (
      value.schemaVersion !== 1 ||
      !identifier(value.id) ||
      (value.name !== undefined && typeof value.name !== 'string')
    ) {
      return yield* Effect.fail(
        new ManifestError({ message: 'Unsupported or invalid template manifest' }),
      )
    }
    if (!record(value.renderer)) {
      return yield* Effect.fail(new ManifestError({ message: 'Invalid renderer' }))
    }
    yield* keysEffect(value.renderer, ['id', 'version'], 'renderer')
    if (value.renderer.id !== 'gvozdla-files' || value.renderer.version !== 1) {
      return yield* Effect.fail(new ManifestError({ message: 'Unsupported renderer' }))
    }
    if (!record(value.groups) || Object.keys(value.groups).length === 0) {
      return yield* Effect.fail(new ManifestError({ message: 'Manifest must define groups' }))
    }

    const groups: Record<string, GroupDefinition> = {}
    for (const [id, group] of Object.entries(value.groups)) {
      if (!identifier(id)) {
        return yield* Effect.fail(new ManifestError({ message: `Invalid group id: ${id}` }))
      }
      groups[id] = yield* parseGroupEffect(group, id)
    }

    const visited = new Set<string>()
    const visit = (id: string, stack = new Set<string>()): Effect.Effect<void, ManifestError> =>
      Effect.gen(function* () {
        if (!groups[id]) {
          return yield* Effect.fail(new ManifestError({ message: `Unknown required group: ${id}` }))
        }
        if (stack.has(id)) {
          return yield* Effect.fail(
            new ManifestError({ message: `Group dependency cycle at ${id}` }),
          )
        }
        if (visited.has(id)) return
        const next = new Set(stack).add(id)
        for (const dependency of groups[id].requires) {
          if (groups[id].update === 'merge' && groups[dependency]?.update === 'create-only') {
            return yield* Effect.fail(
              new ManifestError({
                message: `Merge group ${id} requires create-only group ${dependency}`,
              }),
            )
          }
          yield* visit(dependency, next)
        }
        visited.add(id)
      })

    for (const id of Object.keys(groups)) {
      yield* visit(id)
    }

    const sourceRoot = yield* safePathEffect(value.sourceRoot, 'sourceRoot')
    const candidate = {
      schemaVersion: 1 as const,
      id: value.id,
      ...(typeof value.name === 'string' ? { name: value.name } : {}),
      sourceRoot,
      renderer: { id: 'gvozdla-files' as const, version: 1 as const },
      groups,
    }

    yield* Schema.decodeUnknownEffect(TemplateManifestSchema)(candidate, {
      onExcessProperty: 'error',
    }).pipe(
      Effect.mapError(
        (cause) => new ManifestError({ message: 'Unsupported or invalid template manifest', cause }),
      ),
    )

    return candidate
  })
}

export function parseManifest(value: unknown): TemplateManifest {
  return Effect.runSync(parseManifestEffect(value))
}

export function assertSafePathEffect(
  root: string,
  path: string,
  metadata = false,
): Effect.Effect<void, ManifestError | FsError> {
  return Effect.gen(function* () {
    if (!metadata) {
      yield* safePathEffect(path)
    }
    const parts = path.split('/')
    let current = root
    const rootStats = yield* Effect.tryPromise({
      try: () => lstat(root),
      catch: (cause) =>
        new FsError({
          message: `Failed to stat project root ${root}: ${cause instanceof Error ? cause.message : String(cause)}`,
          cause,
        }),
    })
    if (rootStats.isSymbolicLink() || !rootStats.isDirectory()) {
      return yield* Effect.fail(new ManifestError({ message: `Unsafe project root: ${root}` }))
    }

    for (let i = 0; i < parts.length; i++) {
      current = join(current, parts[i]!)
      const stats = yield* Effect.tryPromise({
        try: async () => {
          try {
            return await lstat(current)
          } catch (error: any) {
            if (error?.code === 'ENOENT') return null
            throw error
          }
        },
        catch: (cause) =>
          new FsError({
            message: `Failed to stat ${current}: ${cause instanceof Error ? cause.message : String(cause)}`,
            cause,
          }),
      })
      if (!stats) return
      if (stats.isSymbolicLink()) {
        return yield* Effect.fail(
          new ManifestError({ message: `Symbolic links are not supported: ${path}` }),
        )
      }
      if (i < parts.length - 1 && !stats.isDirectory()) {
        return yield* Effect.fail(
          new ManifestError({ message: `Path parent is not a directory: ${path}` }),
        )
      }
      if (i === parts.length - 1 && !stats.isFile()) {
        return yield* Effect.fail(
          new ManifestError({ message: `Path is not a regular file: ${path}` }),
        )
      }
    }
  })
}

export function assertSafePath(root: string, path: string, metadata = false): Promise<void> {
  return Effect.runPromise(assertSafePathEffect(root, path, metadata))
}

export function assertSafeDirectoryEffect(
  root: string,
  path: string,
): Effect.Effect<void, ManifestError | FsError> {
  return Effect.gen(function* () {
    let current = root
    for (const part of path.split('/')) {
      current = join(current, part)
      const stats = yield* Effect.tryPromise({
        try: () => lstat(current),
        catch: (cause) =>
          new FsError({
            message: `Failed to stat directory ${current}: ${cause instanceof Error ? cause.message : String(cause)}`,
            cause,
          }),
      })
      if (stats.isSymbolicLink() || !stats.isDirectory()) {
        return yield* Effect.fail(new ManifestError({ message: `Unsafe directory: ${path}` }))
      }
    }
  })
}

export function assertSafeDirectory(root: string, path: string): Promise<void> {
  return Effect.runPromise(assertSafeDirectoryEffect(root, path))
}

export function readManifestEffect(
  checkout: string,
): Effect.Effect<{ manifest: TemplateManifest; text: string }, ManifestError | FsError> {
  return Effect.gen(function* () {
    yield* assertSafePathEffect(checkout, MANIFEST_PATH)
    const manifestFullPath = join(checkout, MANIFEST_PATH)
    const text = yield* Effect.tryPromise({
      try: () => readFile(manifestFullPath, 'utf8'),
      catch: (cause) =>
        new FsError({
          message: `Failed to read ${manifestFullPath}: ${cause instanceof Error ? cause.message : String(cause)}`,
          cause,
        }),
    })
    const parsed = yield* Effect.try({
      try: () => JSON.parse(text) as unknown,
      catch: (cause) =>
        new ManifestError({ message: `Invalid JSON in ${MANIFEST_PATH}`, cause }),
    })
    const manifest = yield* parseManifestEffect(parsed)
    // Ancestors of sourceRoot must not redirect rendering outside the checkout.
    yield* assertSafeDirectoryEffect(checkout, manifest.sourceRoot)
    return { manifest, text }
  })
}

export function readManifest(
  checkout: string,
): Promise<{ manifest: TemplateManifest; text: string }> {
  return Effect.runPromise(readManifestEffect(checkout))
}

export function listFilesEffect(
  root: string,
  prefix = '',
): Effect.Effect<string[], ManifestError | FsError> {
  return Effect.gen(function* () {
    const results: string[] = []
    const dir = join(root, prefix)
    const entries = yield* Effect.tryPromise({
      try: () => readdir(dir, { withFileTypes: true }),
      catch: (cause) =>
        new FsError({
          message: `Failed to read directory ${dir}: ${cause instanceof Error ? cause.message : String(cause)}`,
          cause,
        }),
    })
    for (const entry of entries) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name
      if (entry.isSymbolicLink()) {
        return yield* Effect.fail(
          new ManifestError({ message: `Symbolic links are not supported: ${path}` }),
        )
      }
      if (entry.isDirectory()) {
        results.push(...(yield* listFilesEffect(root, path)))
      } else if (entry.isFile()) {
        results.push(path)
      } else {
        return yield* Effect.fail(new ManifestError({ message: `Unsupported file: ${path}` }))
      }
    }
    return results.sort()
  })
}

export function listFiles(root: string, prefix = ''): Promise<string[]> {
  return Effect.runPromise(listFilesEffect(root, prefix))
}

export function ownerOfEffect(
  manifest: TemplateManifest,
  path: string,
): Effect.Effect<string | undefined, ManifestError> {
  const owners = Object.entries(manifest.groups)
    .filter(
      ([, group]) =>
        group.include.some((pattern) => new Bun.Glob(pattern).match(path)) &&
        !group.exclude.some((pattern) => new Bun.Glob(pattern).match(path)),
    )
    .map(([id]) => id)
  if (owners.length > 1) {
    return Effect.fail(
      new ManifestError({ message: `Overlapping groups for ${path}: ${owners.join(', ')}` }),
    )
  }
  return Effect.succeed(owners[0])
}

export function ownerOf(manifest: TemplateManifest, path: string): string | undefined {
  return Effect.runSync(ownerOfEffect(manifest, path))
}
