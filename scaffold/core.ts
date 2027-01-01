import { Effect, Schema } from 'effect'
import { cp, lstat, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import { FsError, GitError, ManifestError, ScaffoldError } from './errors'

const TEMPLATE_PATH = 'tanstack-start'
const FEATURES_PATH = 'scaffold/features'
const FEATURE_MANIFEST = 'feature.json'
const FEATURE_OVERLAY = 'overlay'

export const FEATURE_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const FeatureIdSchema = Schema.String.check(
  Schema.makeFilter((id) => FEATURE_ID_RE.test(id) || `Invalid feature id: ${id}`),
)

export const FeatureManifestSchema = Schema.Struct({
  id: FeatureIdSchema,
  label: Schema.NonEmptyString,
  description: Schema.NonEmptyString,
  overwrites: Schema.Array(Schema.String),
})

export const LegacyTemplateMetadataSchema = Schema.Struct({
  source: Schema.optionalKey(
    Schema.Struct({
      repository: Schema.optionalKey(Schema.String),
      ref: Schema.optionalKey(Schema.String),
      templatePath: Schema.optionalKey(Schema.String),
    }),
  ),
  features: Schema.optionalKey(Schema.Array(Schema.String)),
})

export interface FeatureDefinition {
  id: string
  label: string
  description: string
  overwrites: Array<string>
  directory: string
}

export interface TemplateSource {
  repository: string
  ref: string
}

export interface CheckoutRepositoryOptions extends TemplateSource {
  destination: string
}

export interface ScaffoldProjectOptions {
  checkoutDirectory: string
  targetDirectory: string
  featureIds: Array<string>
  source: TemplateSource
  templatePath?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function fsError(operation: string, targetPath: string, cause: unknown): FsError {
  const details = cause instanceof Error ? cause.message : String(cause)
  return new FsError({ message: `${operation} failed for ${targetPath}: ${details}`, cause })
}

function pathExistsEffect(path: string): Effect.Effect<boolean, FsError> {
  return Effect.tryPromise({
    try: async () => {
      try {
        await lstat(path)
        return true
      } catch (error) {
        if (isRecord(error) && error.code === 'ENOENT') {
          return false
        }
        throw error
      }
    },
    catch: (cause) => fsError('lstat', path, cause),
  })
}

function normalizeRelativePath(path: string): string {
  return path.split(sep).join('/')
}

function validateRelativePathEffect(
  path: string,
  label: string,
): Effect.Effect<string, ScaffoldError> {
  const normalized = normalizeRelativePath(path)
  if (
    normalized.length === 0 ||
    normalized.startsWith('/') ||
    normalized === '..' ||
    normalized.startsWith('../') ||
    normalized.includes('/../')
  ) {
    return Effect.fail(new ScaffoldError({ message: `${label} must be a safe relative path: ${path}` }))
  }
  return Effect.succeed(normalized)
}

function parseFeatureManifestEffect(
  value: unknown,
  directory: string,
): Effect.Effect<FeatureDefinition, ManifestError | ScaffoldError> {
  return Effect.gen(function* () {
    const decoded = yield* Schema.decodeUnknownEffect(FeatureManifestSchema)(value).pipe(
      Effect.mapError(
        (cause) =>
          new ManifestError({
            message: `Invalid feature manifest in ${directory}`,
            cause,
          }),
      ),
    )

    if (decoded.id !== basename(directory)) {
      return yield* Effect.fail(
        new ManifestError({
          message: `Feature id ${decoded.id} must match its directory name ${basename(directory)}`,
        }),
      )
    }

    const overwrites: Array<string> = []
    for (const path of decoded.overwrites) {
      overwrites.push(yield* validateRelativePathEffect(path, `Overwrite in ${decoded.id}`))
    }

    return {
      id: decoded.id,
      label: decoded.label,
      description: decoded.description,
      overwrites,
      directory,
    }
  })
}

export function discoverFeaturesEffect(
  checkoutDirectory: string,
): Effect.Effect<Array<FeatureDefinition>, FsError | ManifestError | ScaffoldError> {
  return Effect.gen(function* () {
    const featuresDirectory = join(checkoutDirectory, FEATURES_PATH)
    const exists = yield* pathExistsEffect(featuresDirectory)
    if (!exists) {
      return []
    }

    const entries = yield* Effect.tryPromise({
      try: () => readdir(featuresDirectory, { withFileTypes: true }),
      catch: (cause) => fsError('readdir', featuresDirectory, cause),
    })

    const directories = entries.filter((entry) => entry.isDirectory())
    const features = yield* Effect.forEach(
      directories,
      (entry) =>
        Effect.gen(function* () {
          const directory = join(featuresDirectory, entry.name)
          const manifestPath = join(directory, FEATURE_MANIFEST)
          const rawText = yield* Effect.tryPromise({
            try: () => readFile(manifestPath, 'utf8'),
            catch: (cause) => fsError('readFile', manifestPath, cause),
          })
          const parsed = yield* Effect.try({
            try: () => JSON.parse(rawText) as unknown,
            catch: (cause) =>
              new ManifestError({
                message: `Invalid JSON in feature manifest ${manifestPath}`,
                cause,
              }),
          })
          return yield* parseFeatureManifestEffect(parsed, directory)
        }),
      { concurrency: 'unbounded' },
    )

    return [...features].sort((left, right) => left.id.localeCompare(right.id))
  })
}

export function discoverFeatures(checkoutDirectory: string): Promise<Array<FeatureDefinition>> {
  return Effect.runPromise(discoverFeaturesEffect(checkoutDirectory))
}

function listOverlayFilesEffect(
  directory: string,
  label: string,
): Effect.Effect<Array<string>, FsError | ScaffoldError> {
  return Effect.gen(function* () {
    const exists = yield* pathExistsEffect(directory)
    if (!exists) {
      return []
    }

    const directoryStats = yield* Effect.tryPromise({
      try: () => lstat(directory),
      catch: (cause) => fsError('lstat', directory, cause),
    })
    if (directoryStats.isSymbolicLink()) {
      return yield* Effect.fail(
        new ScaffoldError({ message: `${label} cannot contain symbolic links: ${directory}` }),
      )
    }
    if (!directoryStats.isDirectory()) {
      return yield* Effect.fail(
        new ScaffoldError({ message: `${label} overlay must be a directory: ${directory}` }),
      )
    }

    const files: Array<string> = []
    const entries = yield* Effect.tryPromise({
      try: () => readdir(directory, { withFileTypes: true }),
      catch: (cause) => fsError('readdir', directory, cause),
    })
    for (const entry of entries) {
      const path = join(directory, entry.name)
      if (entry.isSymbolicLink()) {
        return yield* Effect.fail(
          new ScaffoldError({ message: `${label} cannot contain symbolic links: ${path}` }),
        )
      }
      if (entry.isDirectory()) {
        files.push(...(yield* listOverlayFilesEffect(path, label)))
        continue
      }
      if (entry.isFile()) {
        files.push(path)
      }
    }
    return files
  })
}

function assertNoSymlinksEffect(
  directory: string,
  label: string,
): Effect.Effect<void, FsError | ScaffoldError> {
  return Effect.gen(function* () {
    const directoryStats = yield* Effect.tryPromise({
      try: () => lstat(directory),
      catch: (cause) => fsError('lstat', directory, cause),
    })
    if (directoryStats.isSymbolicLink()) {
      return yield* Effect.fail(
        new ScaffoldError({ message: `${label} cannot contain symbolic links: ${directory}` }),
      )
    }
    if (!directoryStats.isDirectory()) {
      return yield* Effect.fail(
        new ScaffoldError({ message: `${label} must be a directory: ${directory}` }),
      )
    }

    const entries = yield* Effect.tryPromise({
      try: () => readdir(directory, { withFileTypes: true }),
      catch: (cause) => fsError('readdir', directory, cause),
    })
    for (const entry of entries) {
      const path = join(directory, entry.name)
      if (entry.isSymbolicLink()) {
        return yield* Effect.fail(
          new ScaffoldError({ message: `${label} cannot contain symbolic links: ${path}` }),
        )
      }
      if (entry.isDirectory()) {
        yield* assertNoSymlinksEffect(path, label)
      }
    }
  })
}

function applyFeatureEffect(
  feature: FeatureDefinition,
  targetDirectory: string,
  overlayOwners: Map<string, string>,
): Effect.Effect<void, FsError | ScaffoldError> {
  return Effect.gen(function* () {
    const overlayDirectory = join(feature.directory, FEATURE_OVERLAY)
    const overwriteSet = new Set(feature.overwrites)
    const files = yield* listOverlayFilesEffect(overlayDirectory, `Feature ${feature.id}`)

    for (const sourcePath of files) {
      const relativePath = yield* validateRelativePathEffect(
        normalizeRelativePath(relative(overlayDirectory, sourcePath)),
        `Overlay path in ${feature.id}`,
      )
      const targetPath = resolve(targetDirectory, relativePath)
      if (!targetPath.startsWith(`${resolve(targetDirectory)}${sep}`)) {
        return yield* Effect.fail(
          new ScaffoldError({
            message: `Feature ${feature.id} contains an unsafe path: ${relativePath}`,
          }),
        )
      }

      const previousOwner = overlayOwners.get(relativePath)
      if (previousOwner) {
        return yield* Effect.fail(
          new ScaffoldError({
            message: `Feature ${feature.id} conflicts with ${previousOwner} at ${relativePath}`,
          }),
        )
      }

      if ((yield* pathExistsEffect(targetPath)) && !overwriteSet.has(relativePath)) {
        return yield* Effect.fail(
          new ScaffoldError({
            message: `Feature ${feature.id} cannot overwrite ${relativePath}`,
          }),
        )
      }

      yield* Effect.tryPromise({
        try: () => mkdir(dirname(targetPath), { recursive: true }),
        catch: (cause) => fsError('mkdir', dirname(targetPath), cause),
      })
      yield* Effect.tryPromise({
        try: () => cp(sourcePath, targetPath, { force: true }),
        catch: (cause) => fsError('cp', targetPath, cause),
      })
      overlayOwners.set(relativePath, feature.id)
    }
  })
}

export function scaffoldProjectEffect(
  options: ScaffoldProjectOptions,
): Effect.Effect<void, FsError | ManifestError | ScaffoldError> {
  return Effect.gen(function* () {
    const checkoutDirectory = resolve(options.checkoutDirectory)
    const targetDirectory = resolve(options.targetDirectory)
    const templatePath = yield* validateRelativePathEffect(
      options.templatePath ?? TEMPLATE_PATH,
      'Template path',
    )
    const templateDirectory = join(checkoutDirectory, templatePath)

    if (yield* pathExistsEffect(targetDirectory)) {
      return yield* Effect.fail(
        new ScaffoldError({ message: `Target directory already exists: ${targetDirectory}` }),
      )
    }
    if (!(yield* pathExistsEffect(templateDirectory))) {
      return yield* Effect.fail(
        new ScaffoldError({ message: `Template directory is missing: ${templateDirectory}` }),
      )
    }
    yield* assertNoSymlinksEffect(templateDirectory, 'Template')

    const features = yield* discoverFeaturesEffect(checkoutDirectory)
    const featuresById = new Map(features.map((feature) => [feature.id, feature]))
    const selectedFeatures: Array<FeatureDefinition> = []
    for (const id of options.featureIds) {
      const feature = featuresById.get(id)
      if (!feature) {
        return yield* Effect.fail(new ScaffoldError({ message: `Unknown feature: ${id}` }))
      }
      selectedFeatures.push(feature)
    }

    const targetParent = dirname(targetDirectory)
    yield* Effect.tryPromise({
      try: () => mkdir(targetParent, { recursive: true }),
      catch: (cause) => fsError('mkdir', targetParent, cause),
    })
    yield* Effect.tryPromise({
      try: () => mkdir(targetDirectory),
      catch: (cause) => {
        if (isRecord(cause) && cause.code === 'EEXIST') {
          return new ScaffoldError({
            message: `Target directory already exists: ${targetDirectory}`,
            cause,
          })
        }
        return fsError('mkdir', targetDirectory, cause)
      },
    })

    const populate = Effect.gen(function* () {
      yield* Effect.tryPromise({
        try: () => cp(templateDirectory, targetDirectory, { recursive: true, errorOnExist: true }),
        catch: (cause) => fsError('cp', targetDirectory, cause),
      })
      const overlayOwners = new Map<string, string>()
      for (const feature of selectedFeatures) {
        yield* applyFeatureEffect(feature, targetDirectory, overlayOwners)
      }

      const metadataPath = join(targetDirectory, '.template.json')
      yield* Effect.tryPromise({
        try: () =>
          writeFile(
            metadataPath,
            `${JSON.stringify(
              {
                source: {
                  repository: options.source.repository,
                  ref: options.source.ref,
                  templatePath,
                },
                features: selectedFeatures.map((feature) => feature.id),
              },
              null,
              2,
            )}\n`,
          ),
        catch: (cause) => fsError('writeFile', metadataPath, cause),
      })
    })

    yield* populate.pipe(
      Effect.onError(() =>
        Effect.promise(() => rm(targetDirectory, { recursive: true, force: true })),
      ),
    )
  })
}

export function scaffoldProject(options: ScaffoldProjectOptions): Promise<void> {
  return Effect.runPromise(scaffoldProjectEffect(options))
}

export function checkoutRepositoryEffect(
  options: CheckoutRepositoryOptions,
): Effect.Effect<void, GitError> {
  return Effect.gen(function* () {
    if (options.repository.length === 0 || options.repository.startsWith('-')) {
      return yield* Effect.fail(
        new GitError({ message: 'Repository must be a Git URL or local path' }),
      )
    }
    if (options.ref.length === 0 || options.ref.startsWith('-')) {
      return yield* Effect.fail(
        new GitError({ message: 'Git ref must not be empty or start with a dash' }),
      )
    }

    const result = yield* Effect.tryPromise({
      try: async () => {
        const proc = Bun.spawn(
          [
            'git',
            'clone',
            '--depth',
            '1',
            '--branch',
            options.ref,
            '--filter=blob:none',
            '--no-tags',
            options.repository,
            options.destination,
          ],
          { stdout: 'pipe', stderr: 'pipe' },
        )
        const [exitCode, output, error] = await Promise.all([
          proc.exited,
          new Response(proc.stdout).text(),
          new Response(proc.stderr).text(),
        ])
        return { exitCode, output, error }
      },
      catch: (cause) =>
        new GitError({
          message: `Git clone failed: ${cause instanceof Error ? cause.message : String(cause)}`,
          cause,
        }),
    })

    if (result.exitCode !== 0) {
      return yield* Effect.fail(
        new GitError({
          message: `Git clone failed: ${result.error.trim() || result.output.trim()}`,
        }),
      )
    }
  })
}

export function checkoutRepository(options: CheckoutRepositoryOptions): Promise<void> {
  return Effect.runPromise(checkoutRepositoryEffect(options))
}

export function createCheckoutDirectoryEffect(): Effect.Effect<string, FsError> {
  return Effect.tryPromise({
    try: () => mkdtemp(join(tmpdir(), 'tanstack-template-')),
    catch: (cause) => fsError('mkdtemp', tmpdir(), cause),
  })
}

export function createCheckoutDirectory(): Promise<string> {
  return Effect.runPromise(createCheckoutDirectoryEffect())
}
