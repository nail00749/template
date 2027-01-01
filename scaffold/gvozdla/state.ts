import { Effect, Schema } from 'effect'
import { createHash } from 'node:crypto'
import { lstat, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { FsError, ManifestError, StateError } from '../errors'
import {
  assertSafePathEffect,
  GroupDefinitionSchema,
  identifier,
  IdentifierSchema,
  keysEffect,
  ownerOfEffect,
  parseGroupEffect,
  parseManifestEffect,
  record,
  RendererSchema,
  safePathEffect,
  SafePathSchema,
  type GroupDefinition,
} from './manifest'

export interface ProjectConfig {
  schemaVersion: 1
  template: { id: string; repository: string; ref: string; manifest: 'template.manifest.json' }
  features: string[]
  parameters: Record<string, never>
}

export interface FileBase {
  group: string
  hash: string
  origin: string
  mode: number
}

export interface GroupBase {
  revision: string
  manifestHash: string
  definition: GroupDefinition
}

export interface ProjectLock {
  schemaVersion: 1
  templateId: string
  configurationHash: string
  renderer: { id: 'gvozdla-files'; version: 1 }
  groups: Record<string, GroupBase>
  files: Record<string, FileBase>
}

export interface ProjectState {
  project: ProjectConfig
  lock: ProjectLock
  projectText: string
  lockText: string
}

export const hash = (content: string | Uint8Array): string =>
  createHash('sha256').update(content).digest('hex')

export const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`

const validHash = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)

const validRevision = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-f0-9]{40,64}$/.test(value)

export const Sha256HashSchema = Schema.String.check(
  Schema.makeFilter((value) => validHash(value) || 'Invalid SHA-256 hash'),
)

export const GitRevisionSchema = Schema.String.check(
  Schema.makeFilter((value) => validRevision(value) || 'Invalid Git revision'),
)

export const NonDashStringSchema = Schema.NonEmptyString.check(
  Schema.makeFilter((value) => !value.startsWith('-') || 'Value must not start with a dash'),
)

export const ProjectConfigSchema = Schema.Struct({
  schemaVersion: Schema.Literal(1),
  template: Schema.Struct({
    id: IdentifierSchema,
    repository: NonDashStringSchema,
    ref: NonDashStringSchema,
    manifest: Schema.Literal('template.manifest.json'),
  }),
  features: Schema.Array(IdentifierSchema).check(
    Schema.makeFilter((items) => new Set(items).size === items.length || 'Duplicate features'),
  ),
  parameters: Schema.Record(Schema.String, Schema.Never),
})

export const FileBaseSchema = Schema.Struct({
  group: IdentifierSchema,
  hash: Sha256HashSchema,
  origin: SafePathSchema,
  mode: Schema.Literals([0o644, 0o755]),
})

export const GroupBaseSchema = Schema.Struct({
  revision: GitRevisionSchema,
  manifestHash: Sha256HashSchema,
  definition: GroupDefinitionSchema,
})

export const ProjectLockSchema = Schema.Struct({
  schemaVersion: Schema.Literal(1),
  templateId: IdentifierSchema,
  configurationHash: Sha256HashSchema,
  renderer: RendererSchema,
  groups: Schema.Record(IdentifierSchema, GroupBaseSchema),
  files: Schema.Record(SafePathSchema, FileBaseSchema),
})

function stateKeysEffect(
  value: Record<string, unknown>,
  allowed: ReadonlyArray<string>,
  label: string,
): Effect.Effect<void, StateError> {
  return keysEffect(value, allowed, label).pipe(
    Effect.mapError((error) => new StateError({ message: error.message, cause: error })),
  )
}

export function parseProjectEffect(value: unknown): Effect.Effect<ProjectConfig, StateError> {
  return Effect.gen(function* () {
    if (!record(value)) {
      return yield* Effect.fail(new StateError({ message: 'Invalid gvozdla project config' }))
    }
    yield* stateKeysEffect(
      value,
      ['schemaVersion', 'template', 'features', 'parameters'],
      'project',
    )
    if (value.schemaVersion !== 1 || !record(value.template)) {
      return yield* Effect.fail(new StateError({ message: 'Unsupported project config' }))
    }
    yield* stateKeysEffect(
      value.template,
      ['id', 'repository', 'ref', 'manifest'],
      'template source',
    )
    const template = value.template
    if (
      !identifier(template.id) ||
      typeof template.repository !== 'string' ||
      !template.repository ||
      template.repository.startsWith('-') ||
      typeof template.ref !== 'string' ||
      !template.ref ||
      template.ref.startsWith('-') ||
      template.manifest !== 'template.manifest.json'
    ) {
      return yield* Effect.fail(new StateError({ message: 'Invalid template source' }))
    }
    if (
      !Array.isArray(value.features) ||
      !value.features.every(identifier) ||
      new Set(value.features).size !== value.features.length
    ) {
      return yield* Effect.fail(new StateError({ message: 'Invalid project features' }))
    }
    if (!record(value.parameters) || Object.keys(value.parameters).length) {
      return yield* Effect.fail(
        new StateError({ message: 'Parameters are not supported by renderer version 1' }),
      )
    }

    const decoded = yield* Schema.decodeUnknownEffect(ProjectConfigSchema)(value, {
      onExcessProperty: 'error',
    }).pipe(
      Effect.mapError(
        (cause) => new StateError({ message: 'Invalid gvozdla project config', cause }),
      ),
    )

    return {
      schemaVersion: 1,
      template: { ...decoded.template },
      features: [...decoded.features],
      parameters: {},
    }
  })
}

export function parseProject(value: unknown): ProjectConfig {
  return Effect.runSync(parseProjectEffect(value))
}

export function parseLockEffect(
  value: unknown,
): Effect.Effect<ProjectLock, StateError | ManifestError> {
  return Effect.gen(function* () {
    if (!record(value)) {
      return yield* Effect.fail(new StateError({ message: 'Invalid gvozdla lock' }))
    }
    yield* stateKeysEffect(
      value,
      ['schemaVersion', 'templateId', 'configurationHash', 'renderer', 'groups', 'files'],
      'lock',
    )
    if (
      value.schemaVersion !== 1 ||
      !validHash(value.configurationHash) ||
      !identifier(value.templateId) ||
      !record(value.renderer) ||
      value.renderer.id !== 'gvozdla-files' ||
      value.renderer.version !== 1 ||
      !record(value.groups) ||
      !record(value.files)
    ) {
      return yield* Effect.fail(new StateError({ message: 'Unsupported gvozdla lock' }))
    }
    yield* stateKeysEffect(value.renderer, ['id', 'version'], 'locked renderer')

    const groups: Record<string, GroupBase> = {}
    for (const [id, entry] of Object.entries(value.groups)) {
      if (!identifier(id) || !record(entry)) {
        return yield* Effect.fail(new StateError({ message: `Invalid locked group: ${id}` }))
      }
      yield* stateKeysEffect(entry, ['revision', 'manifestHash', 'definition'], 'locked group')
      if (!validRevision(entry.revision) || !validHash(entry.manifestHash)) {
        return yield* Effect.fail(new StateError({ message: `Invalid version for group ${id}` }))
      }
      const definition = yield* parseGroupEffect(entry.definition, id)
      if (definition.update !== 'merge') {
        return yield* Effect.fail(
          new StateError({ message: `Locked group is not mergeable: ${id}` }),
        )
      }
      groups[id] = {
        revision: entry.revision,
        manifestHash: entry.manifestHash,
        definition,
      }
    }

    const ownership = Object.keys(groups).length
      ? yield* parseManifestEffect({
          schemaVersion: 1,
          id: value.templateId,
          sourceRoot: 'template',
          renderer: value.renderer,
          groups: Object.fromEntries(
            Object.entries(groups).map(([id, group]) => [id, group.definition]),
          ),
        })
      : undefined

    const files: Record<string, FileBase> = Object.create(null)
    for (const [path, entry] of Object.entries(value.files)) {
      yield* safePathEffect(path)
      if (!record(entry)) {
        return yield* Effect.fail(new StateError({ message: `Invalid file base: ${path}` }))
      }
      yield* stateKeysEffect(entry, ['group', 'hash', 'origin', 'mode'], 'file base')
      if (
        !identifier(entry.group) ||
        !groups[entry.group] ||
        !validHash(entry.hash) ||
        ![0o644, 0o755].includes(entry.mode as number)
      ) {
        return yield* Effect.fail(new StateError({ message: `Invalid file base: ${path}` }))
      }
      if (!ownership || (yield* ownerOfEffect(ownership, path)) !== entry.group) {
        return yield* Effect.fail(
          new StateError({ message: `File base does not match group ownership: ${path}` }),
        )
      }
      const origin = yield* safePathEffect(entry.origin, 'Origin')
      files[path] = {
        group: entry.group,
        hash: entry.hash,
        origin,
        mode: entry.mode as number,
      }
    }

    const candidate: ProjectLock = {
      schemaVersion: 1,
      templateId: value.templateId,
      configurationHash: value.configurationHash,
      renderer: { id: 'gvozdla-files', version: 1 },
      groups,
      files,
    }

    yield* Schema.decodeUnknownEffect(ProjectLockSchema)(candidate, {
      onExcessProperty: 'error',
    }).pipe(
      Effect.mapError((cause) => new StateError({ message: 'Invalid gvozdla lock', cause })),
    )

    return candidate
  })
}

export function parseLock(value: unknown): ProjectLock {
  return Effect.runSync(parseLockEffect(value))
}

export function readProjectStateEffect(
  root: string,
): Effect.Effect<ProjectState, StateError | ManifestError | FsError> {
  return Effect.gen(function* () {
    yield* assertSafePathEffect(root, '.template/project.json', true)
    yield* assertSafePathEffect(root, '.template/lock.json', true)

    const projectPath = join(root, '.template/project.json')
    const lockPath = join(root, '.template/lock.json')

    const projectText = yield* Effect.tryPromise({
      try: () => readFile(projectPath, 'utf8'),
      catch: (cause) =>
        new FsError({
          message: `Failed to read ${projectPath}: ${cause instanceof Error ? cause.message : String(cause)}`,
          cause,
        }),
    })
    const lockText = yield* Effect.tryPromise({
      try: () => readFile(lockPath, 'utf8'),
      catch: (cause) =>
        new FsError({
          message: `Failed to read ${lockPath}: ${cause instanceof Error ? cause.message : String(cause)}`,
          cause,
        }),
    })

    const rawProject = yield* Effect.try({
      try: () => JSON.parse(projectText) as unknown,
      catch: (cause) => new StateError({ message: 'Invalid JSON in .template/project.json', cause }),
    })
    const rawLock = yield* Effect.try({
      try: () => JSON.parse(lockText) as unknown,
      catch: (cause) => new StateError({ message: 'Invalid JSON in .template/lock.json', cause }),
    })

    const project = yield* parseProjectEffect(rawProject)
    const lock = yield* parseLockEffect(rawLock)

    if (project.template.id !== lock.templateId) {
      return yield* Effect.fail(
        new StateError({ message: 'Project and lock template IDs differ' }),
      )
    }
    if (hash(json(project)) !== lock.configurationHash) {
      return yield* Effect.fail(
        new StateError({
          message:
            'Project configuration differs from the locked generation; migration is required',
        }),
      )
    }

    return { project, lock, projectText, lockText }
  })
}

export function readProjectState(root: string): Promise<ProjectState> {
  return Effect.runPromise(readProjectStateEffect(root))
}

export function readObjectEffect(
  root: string,
  digest: string,
): Effect.Effect<Buffer, StateError | ManifestError | FsError> {
  return Effect.gen(function* () {
    if (!validHash(digest)) {
      return yield* Effect.fail(new StateError({ message: 'Invalid object hash' }))
    }
    const path = `.template/objects/${digest}`
    yield* assertSafePathEffect(root, path, true)
    const fullPath = join(root, path)
    const content = yield* Effect.tryPromise({
      try: () => readFile(fullPath),
      catch: (cause) =>
        new FsError({
          message: `Failed to read baseline object ${digest}: ${cause instanceof Error ? cause.message : String(cause)}`,
          cause,
        }),
    })
    if (hash(content) !== digest) {
      return yield* Effect.fail(new StateError({ message: `Corrupt baseline object: ${digest}` }))
    }
    return content
  })
}

export function readObject(root: string, digest: string): Promise<Buffer> {
  return Effect.runPromise(readObjectEffect(root, digest))
}

export function writeObjectEffect(
  root: string,
  digest: string,
  content: Buffer,
): Effect.Effect<void, StateError | ManifestError | FsError> {
  return Effect.gen(function* () {
    if (!validHash(digest) || hash(content) !== digest) {
      return yield* Effect.fail(
        new StateError({ message: 'Object content does not match its hash' }),
      )
    }
    const path = `.template/objects/${digest}`
    yield* assertSafePathEffect(root, path, true)
    const objectsDir = join(root, '.template/objects')
    yield* Effect.tryPromise({
      try: () => mkdir(objectsDir, { recursive: true }),
      catch: (cause) =>
        new FsError({
          message: `Failed to create ${objectsDir}: ${cause instanceof Error ? cause.message : String(cause)}`,
          cause,
        }),
    })

    const fullPath = join(root, path)
    const existed = yield* Effect.tryPromise({
      try: async () => {
        try {
          await writeFile(fullPath, content, { flag: 'wx' })
          return false
        } catch (error: any) {
          if (error?.code === 'EEXIST') return true
          throw error
        }
      },
      catch: (cause) =>
        new FsError({
          message: `Failed to write object ${digest}: ${cause instanceof Error ? cause.message : String(cause)}`,
          cause,
        }),
    })

    if (existed) {
      yield* readObjectEffect(root, digest)
    }
  })
}

export function writeObject(root: string, digest: string, content: Buffer): Promise<void> {
  return Effect.runPromise(writeObjectEffect(root, digest, content))
}

export function readWorkingFileEffect(
  root: string,
  path: string,
): Effect.Effect<{ content: Buffer; mode: number } | null, ManifestError | FsError> {
  return Effect.gen(function* () {
    yield* assertSafePathEffect(root, path)
    const fullPath = join(root, path)
    return yield* Effect.tryPromise({
      try: async () => {
        try {
          const stats = await lstat(fullPath)
          return {
            content: await readFile(fullPath),
            mode: stats.mode & 0o111 ? 0o755 : 0o644,
          }
        } catch (error: any) {
          if (error?.code === 'ENOENT') return null
          throw error
        }
      },
      catch: (cause) =>
        new FsError({
          message: `Failed to read working file ${path}: ${cause instanceof Error ? cause.message : String(cause)}`,
          cause,
        }),
    })
  })
}

export function readWorkingFile(
  root: string,
  path: string,
): Promise<{ content: Buffer; mode: number } | null> {
  return Effect.runPromise(readWorkingFileEffect(root, path))
}
