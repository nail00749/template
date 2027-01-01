import { Effect } from 'effect'
import { randomUUID } from 'node:crypto'
import {
  chmod,
  lstat,
  mkdir,
  mkdtemp,
  readdir,
  realpath,
  rm,
  rmdir,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { discoverFeaturesEffect, scaffoldProjectEffect, type ScaffoldProjectOptions } from '../core'
import {
  FsError,
  GitError,
  ManifestError,
  MergeConflictError,
  ScaffoldError,
  StateError,
} from '../errors'
import {
  assertSafeDirectoryEffect,
  assertSafePathEffect,
  listFilesEffect,
  MANIFEST_PATH,
  ownerOfEffect,
  readManifestEffect,
  safePathEffect,
  type TemplateManifest,
} from './manifest'
import {
  hash,
  json,
  parseLockEffect,
  parseProjectEffect,
  readObjectEffect,
  readProjectStateEffect,
  readWorkingFileEffect,
  writeObjectEffect,
  type ProjectConfig,
  type ProjectLock,
} from './state'

type SyncError = FsError | GitError | ManifestError | StateError | ScaffoldError | MergeConflictError

function fsErr(operation: string, target: string, cause: unknown): FsError {
  return new FsError({
    message: `${operation} failed for ${target}: ${cause instanceof Error ? cause.message : String(cause)}`,
    cause,
  })
}

function gitEffect(root: string, args: string[], trim = true): Effect.Effect<string, GitError> {
  return Effect.gen(function* () {
    const result = yield* Effect.tryPromise({
      try: async () => {
        const proc = Bun.spawn(['git', ...args], {
          cwd: root,
          stdin: 'ignore',
          stdout: 'pipe',
          stderr: 'pipe',
        })
        const [code, stdout, stderr] = await Promise.all([
          proc.exited,
          new Response(proc.stdout).text(),
          new Response(proc.stderr).text(),
        ])
        return { code, stdout, stderr }
      },
      catch: (cause) =>
        new GitError({
          message: `git ${args[0]} failed: ${cause instanceof Error ? cause.message : String(cause)}`,
          cause,
        }),
    })
    if (result.code) {
      return yield* Effect.fail(
        new GitError({ message: `git ${args[0]} failed: ${result.stderr.trim()}` }),
      )
    }
    return trim ? result.stdout.trim() : result.stdout
  })
}

function checkoutRevisionEffect(root: string): Effect.Effect<string, GitError | FsError> {
  return Effect.gen(function* () {
    const toplevel = yield* gitEffect(root, ['rev-parse', '--show-toplevel'])
    const realRoot = yield* Effect.tryPromise({
      try: () => realpath(root),
      catch: (cause) => fsErr('realpath', root, cause),
    })
    const realToplevel = yield* Effect.tryPromise({
      try: () => realpath(toplevel),
      catch: (cause) => fsErr('realpath', toplevel, cause),
    })
    if (realRoot !== realToplevel) {
      return yield* Effect.fail(
        new GitError({ message: 'Template checkout must be a Git repository root' }),
      )
    }
    const status = yield* gitEffect(root, ['status', '--porcelain', '--untracked-files=all'])
    if (status) {
      return yield* Effect.fail(
        new GitError({ message: 'Template checkout must be clean to record an exact revision' }),
      )
    }
    return yield* gitEffect(root, ['rev-parse', 'HEAD'])
  })
}

interface Rendered {
  files: Map<string, { content: Buffer; mode: number; origin: string; group?: string }>
  manifest: TemplateManifest
  manifestHash: string
  revision: string
}

function renderEffect(
  checkout: string,
  features: string[],
  source: { repository: string; ref: string },
): Effect.Effect<Rendered, FsError | GitError | ManifestError | ScaffoldError> {
  return Effect.gen(function* () {
    const { manifest, text } = yield* readManifestEffect(checkout)
    const revision = yield* checkoutRevisionEffect(checkout)
    const trackedRaw = yield* gitEffect(checkout, ['ls-files', '-z'], false)
    const tracked = new Set(trackedRaw.split('\0').filter(Boolean))

    const requireTracked = (path: string): Effect.Effect<void, GitError> =>
      tracked.has(path)
        ? Effect.void
        : Effect.fail(new GitError({ message: `Template input is not tracked by Git: ${path}` }))

    yield* requireTracked(MANIFEST_PATH)

    const pathExistsEffect = (targetPath: string): Effect.Effect<boolean, FsError> =>
      Effect.tryPromise({
        try: async () => {
          try {
            await lstat(targetPath)
            return true
          } catch (error: any) {
            if (error?.code === 'ENOENT') return false
            throw error
          }
        },
        catch: (cause) => fsErr('lstat', targetPath, cause),
      })

    const featuresPath = join(checkout, 'scaffold/features')
    const hasFeatures = yield* pathExistsEffect(featuresPath)

    if (hasFeatures) {
      yield* assertSafeDirectoryEffect(checkout, 'scaffold/features')
      // Validate feature manifests before discovery reads them, including their ancestors.
      const featureEntries = yield* Effect.tryPromise({
        try: () => readdir(featuresPath, { withFileTypes: true }),
        catch: (cause) => fsErr('readdir', featuresPath, cause),
      })
      for (const entry of featureEntries) {
        if (!entry.isDirectory()) continue
        const path = `scaffold/features/${entry.name}/feature.json`
        yield* assertSafePathEffect(checkout, path)
        yield* requireTracked(path)
      }
    }

    const temp = yield* Effect.tryPromise({
      try: () => mkdtemp(join(tmpdir(), 'gvozdla-render-')),
      catch: (cause) => fsErr('mkdtemp', tmpdir(), cause),
    })
    const target = join(temp, 'project')

    const runRender = Effect.gen(function* () {
      // Validate all generated paths, not merely currently managed paths.
      for (const path of yield* listFilesEffect(join(checkout, manifest.sourceRoot))) {
        yield* safePathEffect(path)
        yield* requireTracked(`${manifest.sourceRoot}/${path}`)
      }
      const discovered = yield* discoverFeaturesEffect(checkout)
      for (const feature of discovered) {
        if (!features.includes(feature.id)) continue
        const overlayDirectory = join(feature.directory, 'overlay')
        if (!(yield* pathExistsEffect(overlayDirectory))) continue
        yield* assertSafeDirectoryEffect(checkout, `scaffold/features/${feature.id}/overlay`)
        for (const path of yield* listFilesEffect(overlayDirectory)) {
          yield* safePathEffect(path)
          yield* requireTracked(`scaffold/features/${feature.id}/overlay/${path}`)
        }
      }

      yield* scaffoldProjectEffect({
        checkoutDirectory: checkout,
        targetDirectory: target,
        featureIds: features,
        source,
        templatePath: manifest.sourceRoot,
      })

      const overlays = new Map<string, string>()
      for (const feature of discovered) {
        if (!features.includes(feature.id)) continue
        const directory = join(feature.directory, 'overlay')
        if (!(yield* pathExistsEffect(directory))) continue
        for (const path of yield* listFilesEffect(directory)) {
          yield* safePathEffect(path)
          overlays.set(path, relative(checkout, join(directory, path)).split('\\').join('/'))
        }
      }

      const files: Rendered['files'] = new Map()
      for (const path of yield* listFilesEffect(target)) {
        if (path === '.template.json') continue // Legacy provenance is never a sync input.
        yield* safePathEffect(path)
        if (
          /(^|\/)\.env(?:\.[^/]+)?$/.test(path) &&
          !/\.env\.(?:example|sample|template)$/.test(path)
        ) {
          return yield* Effect.fail(
            new ManifestError({
              message: `Secret environment files cannot be shipped by templates: ${path}`,
            }),
          )
        }
        const local = (yield* readWorkingFileEffect(target, path))!
        const origin = overlays.get(path) ?? `${manifest.sourceRoot}/${path}`
        yield* requireTracked(origin)
        const group = yield* ownerOfEffect(manifest, path)
        files.set(path, { ...local, origin, group })
      }

      if ((yield* checkoutRevisionEffect(checkout)) !== revision) {
        return yield* Effect.fail(
          new GitError({ message: 'Template checkout changed while rendering' }),
        )
      }
      return { files, manifest, manifestHash: hash(text), revision }
    })

    return yield* runRender.pipe(
      Effect.ensuring(Effect.promise(() => rm(temp, { recursive: true, force: true }))),
    )
  })
}

function freshLock(project: ProjectConfig): ProjectLock {
  return {
    schemaVersion: 1,
    templateId: project.template.id,
    configurationHash: hash(json(project)),
    renderer: { id: 'gvozdla-files', version: 1 },
    groups: {},
    files: Object.create(null),
  }
}

export function createProjectEffect(
  options: ScaffoldProjectOptions,
): Effect.Effect<void, FsError | GitError | ManifestError | StateError | ScaffoldError> {
  return Effect.gen(function* () {
    const checkout = resolve(options.checkoutDirectory)
    const root = resolve(options.targetDirectory)
    const rendered = yield* renderEffect(checkout, options.featureIds, options.source)
    const project: ProjectConfig = {
      schemaVersion: 1,
      template: {
        id: rendered.manifest.id,
        repository: options.source.repository,
        ref: options.source.ref,
        manifest: MANIFEST_PATH,
      },
      features: [...options.featureIds],
      parameters: {},
    }
    yield* parseProjectEffect(project)
    const lock = freshLock(project)

    // Render once, then copy exactly those immutable bytes into a newly reserved target.
    yield* Effect.tryPromise({
      try: () => mkdir(dirname(root), { recursive: true }),
      catch: (cause) => fsErr('mkdir', dirname(root), cause),
    })
    yield* Effect.tryPromise({
      try: () => mkdir(root),
      catch: (cause) => fsErr('mkdir', root, cause),
    })

    const populate = Effect.gen(function* () {
      for (const [path, file] of rendered.files) {
        const dest = join(root, path)
        yield* Effect.tryPromise({
          try: () => mkdir(dirname(dest), { recursive: true }),
          catch: (cause) => fsErr('mkdir', dirname(dest), cause),
        })
        yield* Effect.tryPromise({
          try: () => writeFile(dest, file.content),
          catch: (cause) => fsErr('writeFile', dest, cause),
        })
        yield* Effect.tryPromise({
          try: () => chmod(dest, file.mode),
          catch: (cause) => fsErr('chmod', dest, cause),
        })
      }

      yield* Effect.tryPromise({
        try: () =>
          writeFile(
            join(root, '.template.json'),
            json({
              source: { ...options.source, templatePath: rendered.manifest.sourceRoot },
              features: options.featureIds,
            }),
          ),
        catch: (cause) => fsErr('writeFile', join(root, '.template.json'), cause),
      })

      for (const [id, definition] of Object.entries(rendered.manifest.groups)) {
        if (definition.update === 'merge') {
          lock.groups[id] = {
            revision: rendered.revision,
            manifestHash: rendered.manifestHash,
            definition,
          }
        }
      }

      for (const [path, file] of rendered.files) {
        if (!file.group || !lock.groups[file.group]) continue
        const digest = hash(file.content)
        lock.files[path] = {
          group: file.group,
          hash: digest,
          origin: file.origin,
          mode: file.mode,
        }
        yield* writeObjectEffect(root, digest, file.content)
      }

      yield* Effect.tryPromise({
        try: () => mkdir(join(root, '.template'), { recursive: true }),
        catch: (cause) => fsErr('mkdir', join(root, '.template'), cause),
      })
      yield* Effect.tryPromise({
        try: () => writeFile(join(root, '.template/project.json'), json(project)),
        catch: (cause) => fsErr('writeFile', join(root, '.template/project.json'), cause),
      })
      yield* Effect.tryPromise({
        try: () => writeFile(join(root, '.template/lock.json'), json(lock)),
        catch: (cause) => fsErr('writeFile', join(root, '.template/lock.json'), cause),
      })
    })

    yield* populate.pipe(
      Effect.onError(() => Effect.promise(() => rm(root, { recursive: true, force: true }))),
    )
  })
}

export function createProject(options: ScaffoldProjectOptions): Promise<void> {
  return Effect.runPromise(createProjectEffect(options))
}

export interface AdoptProjectOptions {
  projectDirectory: string
  checkoutDirectory: string
  featureIds: string[]
  source: { repository: string; ref: string }
  force?: boolean
}

export interface AdoptResult {
  templateId: string
  revision: string
  groups: string[]
  trackedFiles: number
  matchingFiles: number
  modifiedFiles: number
  missingFiles: number
}

export function adoptProjectEffect(
  options: AdoptProjectOptions,
): Effect.Effect<AdoptResult, FsError | GitError | ManifestError | StateError | ScaffoldError> {
  return Effect.gen(function* () {
    const checkout = resolve(options.checkoutDirectory)
    const root = resolve(options.projectDirectory)
    const rootStat = yield* Effect.promise(() => lstat(root).catch(() => null))
    if (!rootStat || !rootStat.isDirectory() || rootStat.isSymbolicLink()) {
      return yield* Effect.fail(
        new StateError({ message: `Project directory does not exist: ${root}` }),
      )
    }

    const existingProjectConfig = yield* Effect.promise(() =>
      lstat(join(root, '.template/project.json')).catch(() => null),
    )
    if (existingProjectConfig && !options.force) {
      return yield* Effect.fail(
        new StateError({
          message:
            'Project is already adopted (.template/project.json exists). Pass --force to re-adopt.',
        }),
      )
    }

    const rendered = yield* renderEffect(checkout, options.featureIds, options.source)
    const project: ProjectConfig = {
      schemaVersion: 1,
      template: {
        id: rendered.manifest.id,
        repository: options.source.repository,
        ref: options.source.ref,
        manifest: MANIFEST_PATH,
      },
      features: [...options.featureIds],
      parameters: {},
    }
    yield* parseProjectEffect(project)
    const lock = freshLock(project)

    for (const [id, definition] of Object.entries(rendered.manifest.groups)) {
      if (definition.update === 'merge') {
        lock.groups[id] = {
          revision: rendered.revision,
          manifestHash: rendered.manifestHash,
          definition,
        }
      }
    }

    let trackedFiles = 0
    let matchingFiles = 0
    let modifiedFiles = 0
    let missingFiles = 0

    for (const [path, file] of rendered.files) {
      if (!file.group || !lock.groups[file.group]) continue
      const digest = hash(file.content)
      lock.files[path] = { group: file.group, hash: digest, origin: file.origin, mode: file.mode }
      yield* writeObjectEffect(root, digest, file.content)
      trackedFiles += 1

      const local = yield* readWorkingFileEffect(root, path)
      if (!local) {
        missingFiles += 1
      } else if (hash(local.content) === digest && local.mode === file.mode) {
        matchingFiles += 1
      } else {
        modifiedFiles += 1
      }
    }

    yield* Effect.tryPromise({
      try: () => mkdir(join(root, '.template'), { recursive: true }),
      catch: (cause) => fsErr('mkdir', join(root, '.template'), cause),
    })
    yield* assertSafeDirectoryEffect(root, '.template')
    yield* assertSafePathEffect(root, '.template/project.json', true)
    yield* assertSafePathEffect(root, '.template/lock.json', true)
    yield* Effect.tryPromise({
      try: () => writeFile(join(root, '.template/project.json'), json(project)),
      catch: (cause) => fsErr('writeFile', join(root, '.template/project.json'), cause),
    })
    yield* Effect.tryPromise({
      try: () => writeFile(join(root, '.template/lock.json'), json(lock)),
      catch: (cause) => fsErr('writeFile', join(root, '.template/lock.json'), cause),
    })

    return {
      templateId: rendered.manifest.id,
      revision: rendered.revision,
      groups: Object.keys(lock.groups),
      trackedFiles,
      matchingFiles,
      modifiedFiles,
      missingFiles,
    }
  })
}

export function adoptProject(options: AdoptProjectOptions): Promise<AdoptResult> {
  return Effect.runPromise(adoptProjectEffect(options))
}

export interface StatusChange {
  path: string
  group: string
  status: 'modified' | 'deleted'
}

export function getStatusEffect(root: string) {
  return Effect.gen(function* () {
    const state = yield* readProjectStateEffect(root)
    const changes: StatusChange[] = []
    for (const [path, base] of Object.entries(state.lock.files)) {
      yield* readObjectEffect(root, base.hash)
      const local = yield* readWorkingFileEffect(root, path)
      if (!local) changes.push({ path, group: base.group, status: 'deleted' })
      else if (hash(local.content) !== base.hash || local.mode !== base.mode)
        changes.push({ path, group: base.group, status: 'modified' })
    }
    return {
      templateId: state.project.template.id,
      source: state.project.template,
      groups: Object.entries(state.lock.groups).map(([id, group]) => ({
        id,
        revision: group.revision,
        files: Object.values(state.lock.files).filter((file) => file.group === id).length,
        modified: changes.filter((file) => file.group === id && file.status === 'modified').length,
        deleted: changes.filter((file) => file.group === id && file.status === 'deleted').length,
      })),
      changes,
    }
  })
}

export function getStatus(root: string) {
  return Effect.runPromise(getStatusEffect(root))
}

export interface UpdateAction {
  path: string
  group: string
  kind: 'add' | 'update' | 'delete' | 'keep'
  beforeHash: string | null
  beforeMode: number | null
  afterHash: string | null
  afterMode: number | null
}

export interface UpdatePlan {
  templateId: string
  root: string
  revision: string
  groups: string[]
  actions: UpdateAction[]
  conflicts: { path: string; group: string; reason: string }[]
  changed: boolean
  objects: Record<string, string>
  expected: { projectText: string; lockText: string }
  nextLock: ProjectLock
}

function same(a: Buffer | null, b: Buffer | null): boolean {
  return a === null ? b === null : b !== null && a.equals(b)
}

function mergeTextEffect(
  local: Buffer,
  base: Buffer,
  next: Buffer,
): Effect.Effect<Buffer | null, GitError | FsError> {
  return Effect.gen(function* () {
    // git merge-file expects text. Invalid UTF-8 and NUL-containing files are opaque.
    if (
      [local, base, next].some(
        (content) => content.includes(0) || !Buffer.from(content.toString('utf8')).equals(content),
      )
    ) {
      return null
    }
    const temp = yield* Effect.tryPromise({
      try: () => mkdtemp(join(tmpdir(), 'gvozdla-merge-')),
      catch: (cause) => fsErr('mkdtemp', tmpdir(), cause),
    })

    const runMerge = Effect.gen(function* () {
      const paths = ['local', 'base', 'next'].map((name) => join(temp, name))
      yield* Effect.tryPromise({
        try: () => Promise.all(paths.map((path, index) => writeFile(path, [local, base, next][index]!))),
        catch: (cause) => fsErr('writeFile', temp, cause),
      })
      const result = yield* Effect.tryPromise({
        try: async () => {
          const proc = Bun.spawn(['git', 'merge-file', '--stdout', '--', ...paths], {
            stdin: 'ignore',
            stdout: 'pipe',
            stderr: 'pipe',
          })
          const [code, output, stderr] = await Promise.all([
            proc.exited,
            new Response(proc.stdout).arrayBuffer(),
            new Response(proc.stderr).text(),
          ])
          return { code, output, stderr }
        },
        catch: (cause) =>
          new GitError({
            message: `Text merge failed: ${cause instanceof Error ? cause.message : String(cause)}`,
            cause,
          }),
      })
      if (result.code === 0) return Buffer.from(result.output)
      if (result.code >= 1 && result.code <= 127) return null
      return yield* Effect.fail(new GitError({ message: `Text merge failed: ${result.stderr.trim()}` }))
    })

    return yield* runMerge.pipe(
      Effect.ensuring(Effect.promise(() => rm(temp, { recursive: true, force: true }))),
    )
  })
}

export function planUpdateEffect(
  rootInput: string,
  options: { checkoutDirectory: string; only?: string[]; ref?: string },
): Effect.Effect<UpdatePlan, FsError | GitError | ManifestError | StateError | ScaffoldError> {
  return Effect.gen(function* () {
    const root = resolve(rootInput)
    const state = yield* readProjectStateEffect(root)
    const rendered = yield* renderEffect(resolve(options.checkoutDirectory), state.project.features, {
      repository: state.project.template.repository,
      ref: options.ref ?? state.project.template.ref,
    })
    if (rendered.manifest.id !== state.project.template.id) {
      return yield* Effect.fail(
        new StateError({ message: 'Source template ID differs from this project' }),
      )
    }

    const selected = new Set<string>()
    const select = (id: string): Effect.Effect<void, ManifestError> =>
      Effect.gen(function* () {
        const group = rendered.manifest.groups[id]
        if (!group) {
          return yield* Effect.fail(
            new ManifestError({ message: `Unknown or removed group: ${id}; migration required` }),
          )
        }
        if (group.update !== 'merge') {
          return yield* Effect.fail(new ManifestError({ message: `Group ${id} is create-only` }))
        }
        if (selected.has(id)) return
        selected.add(id)
        for (const dependency of group.requires) {
          yield* select(dependency)
        }
      })

    const requested = options.only ?? [
      ...new Set([
        ...Object.keys(state.lock.groups),
        ...Object.keys(rendered.manifest.groups).filter(
          (id) => rendered.manifest.groups[id]!.update === 'merge',
        ),
      ]),
    ]
    if (requested.length === 0) {
      return yield* Effect.fail(new ManifestError({ message: 'No update groups selected' }))
    }
    for (const id of requested) {
      yield* select(id)
    }

    const nextLock = structuredClone(state.lock)
    nextLock.files = Object.assign(Object.create(null), state.lock.files)
    const plan: UpdatePlan = {
      templateId: rendered.manifest.id,
      root,
      revision: rendered.revision,
      groups: [...selected].sort(),
      actions: [],
      conflicts: [],
      changed: false,
      objects: {},
      expected: { projectText: state.projectText, lockText: state.lockText },
      nextLock,
    }
    for (const id of plan.groups) {
      nextLock.groups[id] = {
        revision: rendered.revision,
        manifestHash: rendered.manifestHash,
        definition: rendered.manifest.groups[id]!,
      }
    }

    const paths = new Set([
      ...Object.keys(state.lock.files).filter((path) => selected.has(state.lock.files[path]!.group)),
      ...[...rendered.files.entries()]
        .filter(([, file]) => file.group && selected.has(file.group))
        .map(([path]) => path),
    ])

    for (const path of [...paths].sort()) {
      const oldBase = state.lock.files[path]
      const next = rendered.files.get(path)
      const group = oldBase?.group ?? next!.group!
      if (oldBase && !selected.has(oldBase.group)) {
        return yield* Effect.fail(
          new StateError({ message: `File ownership changed for ${path}; migration required` }),
        )
      }
      if (oldBase && next && next.group !== oldBase.group) {
        return yield* Effect.fail(
          new StateError({
            message: `File ownership changed or removed for ${path}; migration required`,
          }),
        )
      }
      if (!oldBase && next?.group && !selected.has(next.group)) {
        return yield* Effect.fail(
          new StateError({ message: `Invalid group selection for ${path}` }),
        )
      }

      const base = oldBase ? yield* readObjectEffect(root, oldBase.hash) : null
      const localFile = yield* readWorkingFileEffect(root, path)
      const local = localFile?.content ?? null
      const incoming = next?.content ?? null
      let merged: Buffer | null = null
      let conflict: string | undefined

      if (same(local, incoming)) merged = local
      else if (same(local, base) && (localFile?.mode ?? null) === (oldBase?.mode ?? null))
        merged = incoming
      else if (same(incoming, base) && (next?.mode ?? null) === (oldBase?.mode ?? null))
        merged = local
      else if (local && base && incoming) {
        merged = yield* mergeTextEffect(local, base, incoming)
        if (!merged) conflict = 'Overlapping text changes or divergent binary changes'
      } else {
        conflict = !base
          ? 'New template file collides with a project file'
          : !incoming
            ? 'Template deleted a locally modified file'
            : 'Project deleted a file changed by the template'
      }

      let mode: number | null = null
      if (merged) {
        const b = oldBase?.mode ?? null
        const l = localFile?.mode ?? null
        const n = next?.mode ?? null
        if (l === n) mode = l
        else if (l === b) mode = n
        else if (n === b) mode = l
        else if (l === null) mode = n
        else if (n === null) mode = l
        else conflict = 'File mode changed differently in project and template'
      }

      const beforeHash = local === null ? null : hash(local)
      if (conflict) {
        plan.conflicts.push({ path, group, reason: conflict })
        // Capture every examined path for optimistic revalidation, even conflicts.
        plan.actions.push({
          path,
          group,
          kind: 'keep',
          beforeHash,
          beforeMode: localFile?.mode ?? null,
          afterHash: beforeHash,
          afterMode: localFile?.mode ?? null,
        })
        continue
      }

      const afterHash = merged === null ? null : hash(merged)
      if (merged) plan.objects[afterHash!] = merged.toString('base64')
      plan.actions.push({
        path,
        group,
        kind:
          beforeHash === afterHash && (localFile?.mode ?? null) === mode
            ? 'keep'
            : merged === null
              ? 'delete'
              : local === null
                ? 'add'
                : 'update',
        beforeHash,
        beforeMode: localFile?.mode ?? null,
        afterHash,
        afterMode: mode,
      })
      if (next) {
        const digest = hash(next.content)
        nextLock.files[path] = { group, hash: digest, origin: next.origin, mode: next.mode }
        plan.objects[digest] = next.content.toString('base64')
      } else {
        delete nextLock.files[path]
      }
    }

    if (!plan.conflicts.length) {
      yield* parseLockEffect(nextLock)
    }
    plan.changed =
      json(nextLock) !== state.lockText || plan.actions.some((action) => action.kind !== 'keep')
    return plan
  })
}

export function planUpdate(
  rootInput: string,
  options: { checkoutDirectory: string; only?: string[]; ref?: string },
): Promise<UpdatePlan> {
  return Effect.runPromise(planUpdateEffect(rootInput, options))
}

export function summarizePlan(plan: UpdatePlan) {
  return {
    templateId: plan.templateId,
    revision: plan.revision,
    groups: plan.groups,
    actions: plan.actions.map(({ path, group, kind }) => ({ path, group, kind })),
    conflicts: plan.conflicts,
    changed: plan.changed,
  }
}

function requireCleanProjectEffect(root: string): Effect.Effect<void, GitError | FsError> {
  return Effect.gen(function* () {
    const toplevel = yield* gitEffect(root, ['rev-parse', '--show-toplevel'])
    const realRoot = yield* Effect.tryPromise({
      try: () => realpath(root),
      catch: (cause) => fsErr('realpath', root, cause),
    })
    const realToplevel = yield* Effect.tryPromise({
      try: () => realpath(toplevel),
      catch: (cause) => fsErr('realpath', toplevel, cause),
    })
    if (realRoot !== realToplevel) {
      return yield* Effect.fail(
        new GitError({ message: 'Update requires a dedicated Git repository at the project root' }),
      )
    }
    yield* gitEffect(root, ['rev-parse', '--verify', 'HEAD'])
    const status = yield* gitEffect(root, ['status', '--porcelain', '--untracked-files=all'])
    if (status) {
      return yield* Effect.fail(
        new GitError({
          message: 'Update requires a clean Git working tree; commit or stash changes first',
        }),
      )
    }
  })
}

export function applyUpdateEffect(
  rootInput: string,
  plan: UpdatePlan,
): Effect.Effect<{ branch: string | null }, SyncError> {
  return Effect.gen(function* () {
    const root = resolve(rootInput)
    if (root !== plan.root) {
      return yield* Effect.fail(
        new StateError({ message: 'Update plan belongs to another project' }),
      )
    }
    if (plan.conflicts.length) {
      return yield* Effect.fail(
        new MergeConflictError({
          message: `Update has ${plan.conflicts.length} conflict(s); no files were changed`,
          conflicts: plan.conflicts,
        }),
      )
    }

    const state = yield* readProjectStateEffect(root)
    if (
      state.projectText !== plan.expected.projectText ||
      state.lockText !== plan.expected.lockText
    ) {
      return yield* Effect.fail(
        new StateError({ message: 'Project metadata changed after planning; rerun update' }),
      )
    }
    for (const action of plan.actions) {
      const local = yield* readWorkingFileEffect(root, action.path)
      if (
        (local ? hash(local.content) : null) !== action.beforeHash ||
        (local?.mode ?? null) !== action.beforeMode
      ) {
        return yield* Effect.fail(
          new StateError({ message: `Project file changed after planning: ${action.path}` }),
        )
      }
    }
    if (!plan.changed) return { branch: null }

    yield* requireCleanProjectEffect(root)
    const previousBranch = yield* gitEffect(root, ['symbolic-ref', '--short', 'HEAD']).pipe(
      Effect.catchTag('GitError', () => Effect.succeed('')),
    )
    const previousHead = yield* gitEffect(root, ['rev-parse', 'HEAD'])
    const branch = `feat/gvozdla-update-${randomUUID().slice(0, 8)}`
    const backups = new Map<string, { content: Buffer; mode: number } | null>()
    const createdDirectories: string[] = []
    const createdObjects: string[] = []

    const ensureDirectoryEffect = (
      directory: string,
    ): Effect.Effect<void, FsError | ManifestError> =>
      Effect.gen(function* () {
        if (directory === root) return
        const stat = yield* Effect.tryPromise({
          try: async () => {
            try {
              return await lstat(directory)
            } catch (error: any) {
              if (error?.code === 'ENOENT') return null
              throw error
            }
          },
          catch: (cause) => fsErr('lstat', directory, cause),
        })
        if (stat) {
          if (!stat.isDirectory() || stat.isSymbolicLink()) {
            return yield* Effect.fail(
              new ManifestError({ message: `Unsafe directory: ${directory}` }),
            )
          }
          return
        }
        yield* ensureDirectoryEffect(dirname(directory))
        yield* Effect.tryPromise({
          try: () => mkdir(directory),
          catch: (cause) => fsErr('mkdir', directory, cause),
        })
        createdDirectories.push(directory)
      })

    yield* gitEffect(root, ['-c', 'core.hooksPath=/dev/null', 'switch', '-c', branch])

    const applyActions = Effect.gen(function* () {
      for (const action of plan.actions) {
        if (action.kind === 'keep') continue
        yield* assertSafePathEffect(root, action.path)
        backups.set(action.path, yield* readWorkingFileEffect(root, action.path))
        if (action.afterHash === null) {
          yield* Effect.tryPromise({
            try: () => rm(join(root, action.path)),
            catch: (cause) => fsErr('rm', join(root, action.path), cause),
          })
        } else {
          const encoded = plan.objects[action.afterHash]
          if (typeof encoded !== 'string') {
            return yield* Effect.fail(
              new StateError({ message: `Missing planned object: ${action.path}` }),
            )
          }
          const content = Buffer.from(encoded, 'base64')
          if (hash(content) !== action.afterHash) {
            return yield* Effect.fail(
              new StateError({ message: `Corrupt planned object: ${action.path}` }),
            )
          }
          yield* ensureDirectoryEffect(dirname(join(root, action.path)))
          yield* Effect.tryPromise({
            try: () => writeFile(join(root, action.path), content),
            catch: (cause) => fsErr('writeFile', join(root, action.path), cause),
          })
          yield* Effect.tryPromise({
            try: () => chmod(join(root, action.path), action.afterMode!),
            catch: (cause) => fsErr('chmod', join(root, action.path), cause),
          })
        }
      }

      for (const file of Object.values(plan.nextLock.files)) {
        const encoded = plan.objects[file.hash]
        if (encoded === undefined) continue
        const objectPath = `.template/objects/${file.hash}`
        yield* assertSafePathEffect(root, objectPath, true)
        const existed = yield* Effect.tryPromise({
          try: async () => {
            try {
              await lstat(join(root, objectPath))
              return true
            } catch (error: any) {
              if (error?.code === 'ENOENT') return false
              throw error
            }
          },
          catch: (cause) => fsErr('lstat', join(root, objectPath), cause),
        })
        yield* ensureDirectoryEffect(join(root, '.template/objects'))
        yield* writeObjectEffect(root, file.hash, Buffer.from(encoded, 'base64'))
        if (!existed) createdObjects.push(join(root, objectPath))
      }

      yield* assertSafePathEffect(root, '.template/lock.json', true)
      yield* Effect.tryPromise({
        try: () => writeFile(join(root, '.template/lock.json'), json(plan.nextLock)),
        catch: (cause) => fsErr('writeFile', join(root, '.template/lock.json'), cause),
      })
      return { branch }
    })

    const rollback = Effect.promise(async () => {
      // Roll back this operation only; unrelated project paths are never reset.
      for (const [path, backup] of [...backups].reverse()) {
        if (backup) {
          await writeFile(join(root, path), backup.content)
          await chmod(join(root, path), backup.mode)
        } else {
          await rm(join(root, path), { force: true })
        }
      }
      await writeFile(join(root, '.template/lock.json'), state.lockText)
      for (const path of createdObjects) await rm(path, { force: true })
      for (const directory of [...createdDirectories].reverse()) await rmdir(directory)
      await Effect.runPromise(
        gitEffect(root, [
          '-c',
          'core.hooksPath=/dev/null',
          'switch',
          ...(previousBranch ? [previousBranch] : ['--detach', previousHead]),
        ]),
      )
      await Effect.runPromise(gitEffect(root, ['branch', '-D', branch]))
    })

    return yield* applyActions.pipe(Effect.onError(() => rollback))
  })
}

export function applyUpdate(
  rootInput: string,
  plan: UpdatePlan,
): Promise<{ branch: string | null }> {
  return Effect.runPromise(applyUpdateEffect(rootInput, plan))
}
