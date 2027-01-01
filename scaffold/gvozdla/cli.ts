#!/usr/bin/env bun

import { Effect, Option, Schema } from 'effect'
import { readFile, rm } from 'node:fs/promises'
import { isAbsolute, resolve } from 'node:path'
import { version } from '../../package.json'
import { runCliEffect as runCreateCliEffect } from '../cli'
import {
  checkoutRepositoryEffect,
  createCheckoutDirectoryEffect,
  FEATURE_ID_RE,
} from '../core'
import { CliUsageError, ManifestError } from '../errors'
import { readManifestEffect } from './manifest'
import { readProjectStateEffect } from './state'
import {
  adoptProjectEffect,
  applyUpdateEffect,
  createProjectEffect,
  getStatusEffect,
  planUpdateEffect,
  summarizePlan,
} from './sync'

const DEFAULT_REPOSITORY = 'https://github.com/nail00749/template.git'
const DEFAULT_REF = 'main'

const HELP = `gvozdla — create and maintain projects from Git templates.

Usage:
  gvozdla --version
  gvozdla create [target] [--template tanstack] [create options]
  gvozdla adopt [--project path] [--repo url-or-path] [--ref branch-or-tag]
                [--feature id[,id...]] [--force] [--json]
  gvozdla status [--project path] [--remote] [--ref branch-or-tag] [--json]
  gvozdla update [--project path] [--only ui,utils,tooling] [--ref branch-or-tag]
                 [--dry-run] [--json]

Create options:
  --repo <url-or-path>       Source Git repository (default: public TanStack template)
  --ref <branch-or-tag>      Source ref (default: main)
  --feature <id[,id...]>     Select feature overlays (repeatable)
  --install | --no-install   Install dependencies with Bun (may run lifecycle scripts)
  --init-git | --no-init-git Initialize a fresh Git repository

Status is offline unless --remote is supplied. Update fetches the saved source.
--ref overrides the source for this operation; the saved tracking ref stays unchanged.
Updates require a clean, committed Git repository rooted at the project directory.
Conflicts abort without changing project files. No template hooks run on update.
Commit .template/ with your project. Run project checks after applying an update.

Exit codes: 0 success, 1 error, 2 update conflicts.
This MVP does not implement contribute, migration or conflict continuation.
`

export interface AdoptCliOptions {
  project: string
  repo?: string
  ref?: string
  features?: string[]
  force: boolean
  json: boolean
}

export function parseAdoptArgsEffect(args: string[]): Effect.Effect<AdoptCliOptions, CliUsageError> {
  return Effect.gen(function* () {
    const options: AdoptCliOptions = { project: '.', force: false, json: false }
    for (let index = 0; index < args.length; index++) {
      const argument = args[index]!
      const separator = argument.indexOf('=')
      const key = separator < 0 ? argument : argument.slice(0, separator)
      const inline = separator < 0 ? undefined : argument.slice(separator + 1)
      if (['--project', '--repo', '--ref', '--feature'].includes(key)) {
        const value = inline ?? args[++index]
        if (!value || value.startsWith('-')) {
          return yield* Effect.fail(new CliUsageError({ message: `${key} requires a value` }))
        }
        if (key === '--project') options.project = value
        if (key === '--repo') options.repo = value
        if (key === '--ref') options.ref = value
        if (key === '--feature') {
          const ids = value.split(',')
          if (!ids.every((id) => FEATURE_ID_RE.test(id))) {
            return yield* Effect.fail(new CliUsageError({ message: 'Invalid feature list' }))
          }
          options.features = [...new Set([...(options.features ?? []), ...ids])]
        }
      } else if (key === '--force' && inline === undefined) {
        options.force = true
      } else if (key === '--json' && inline === undefined) {
        options.json = true
      } else {
        return yield* Effect.fail(new CliUsageError({ message: `Unknown option: ${argument}` }))
      }
    }
    return options
  })
}

export function parseAdoptArgs(args: string[]): AdoptCliOptions {
  return Effect.runSync(parseAdoptArgsEffect(args))
}

const UnknownRecordSchema = Schema.Record(Schema.String, Schema.Unknown)
const StringArraySchema = Schema.Array(Schema.String)

export function readLegacyTemplateMetadataEffect(root: string): Effect.Effect<{
  repository?: string
  ref?: string
  features?: string[]
}> {
  return Effect.gen(function* () {
    const raw = yield* Effect.tryPromise(() => readFile(resolve(root, '.template.json'), 'utf8'))
    const parsed = yield* Effect.try(() => JSON.parse(raw) as unknown)
    const rootRecord = Schema.decodeUnknownOption(UnknownRecordSchema)(parsed)
    if (Option.isNone(rootRecord)) {
      return {}
    }

    const sourceRecord = Schema.decodeUnknownOption(UnknownRecordSchema)(rootRecord.value.source)
    const repository = Option.getOrUndefined(
      Option.flatMap(sourceRecord, (source) =>
        Schema.decodeUnknownOption(Schema.String)(source.repository),
      ),
    )
    const ref = Option.getOrUndefined(
      Option.flatMap(sourceRecord, (source) =>
        Schema.decodeUnknownOption(Schema.String)(source.ref),
      ),
    )
    const features = Option.getOrUndefined(
      Option.map(Schema.decodeUnknownOption(StringArraySchema)(rootRecord.value.features), (list) => [
        ...list,
      ]),
    )

    return {
      ...(repository !== undefined ? { repository } : {}),
      ...(ref !== undefined ? { ref } : {}),
      ...(features !== undefined ? { features } : {}),
    }
  }).pipe(Effect.catch(() => Effect.succeed({})))
}

export interface SyncOptions {
  project: string
  remote: boolean
  json: boolean
  dryRun: boolean
  only?: string[]
  ref?: string
}

export function parseSyncArgsEffect(
  command: 'status' | 'update',
  args: string[],
): Effect.Effect<SyncOptions, CliUsageError> {
  return Effect.gen(function* () {
    const options: SyncOptions = { project: '.', remote: false, json: false, dryRun: false }
    for (let index = 0; index < args.length; index++) {
      const argument = args[index]!
      const separator = argument.indexOf('=')
      const key = separator < 0 ? argument : argument.slice(0, separator)
      const inline = separator < 0 ? undefined : argument.slice(separator + 1)
      if (['--project', '--only', '--ref'].includes(key)) {
        const value = inline ?? args[++index]
        if (!value || value.startsWith('-')) {
          return yield* Effect.fail(new CliUsageError({ message: `${key} requires a value` }))
        }
        if (key === '--project') options.project = value
        if (key === '--ref') options.ref = value
        if (key === '--only') {
          if (command !== 'update') {
            return yield* Effect.fail(
              new CliUsageError({ message: '--only is available for update' }),
            )
          }
          const groups = value.split(',')
          if (!groups.every((id) => FEATURE_ID_RE.test(id))) {
            return yield* Effect.fail(new CliUsageError({ message: 'Invalid group list' }))
          }
          options.only = [...new Set([...(options.only ?? []), ...groups])]
        }
      } else if (key === '--json' && inline === undefined) {
        options.json = true
      } else if (key === '--remote' && inline === undefined && command === 'status') {
        options.remote = true
      } else if (key === '--dry-run' && inline === undefined && command === 'update') {
        options.dryRun = true
      } else {
        return yield* Effect.fail(new CliUsageError({ message: `Unknown option: ${argument}` }))
      }
    }
    if (command === 'status' && options.ref && !options.remote) {
      return yield* Effect.fail(
        new CliUsageError({ message: '--ref requires --remote for status' }),
      )
    }
    return options
  })
}

export function parseSyncArgs(command: 'status' | 'update', args: string[]): SyncOptions {
  return Effect.runSync(parseSyncArgsEffect(command, args))
}

// Convert local repositories before changing the command's working directory.
function normalizeRepository(repository: string): string {
  if (isAbsolute(repository)) return repository
  if (repository.startsWith('.') || (!repository.includes(':') && !repository.includes('@'))) {
    return resolve(repository)
  }
  return repository
}

export function runGvozdlaEffect(args: string[]) {
  return Effect.gen(function* () {
    const [command, ...rest] = args
    if (command === '--version' || command === '-v') {
      console.log(version)
      return 0
    }
    if (!command || command === '--help' || command === '-h' || command === 'help') {
      console.log(HELP)
      return 0
    }
    if (!['create', 'adopt', 'status', 'update'].includes(command)) {
      return yield* Effect.fail(
        new CliUsageError({ message: `Unknown command: ${command}. Run gvozdla --help.` }),
      )
    }
    if (rest.includes('--help') || rest.includes('-h')) {
      console.log(HELP)
      return 0
    }

    if (command === 'create') {
      let template: string | undefined
      const forwarded: string[] = []
      for (let index = 0; index < rest.length; index++) {
        const value = rest[index]!
        if (value === '--template' || value.startsWith('--template=')) {
          template = value === '--template' ? rest[++index] : value.slice('--template='.length)
          if (!template || template.startsWith('-')) {
            return yield* Effect.fail(new CliUsageError({ message: '--template requires a value' }))
          }
          if (template !== 'tanstack') {
            return yield* Effect.fail(new CliUsageError({ message: `Unknown template: ${template}` }))
          }
        } else {
          forwarded.push(value)
        }
      }
      yield* runCreateCliEffect(
        forwarded,
        (options) =>
          Effect.gen(function* () {
            if (template) {
              const { manifest } = yield* readManifestEffect(options.checkoutDirectory)
              if (manifest.id !== template) {
                return yield* Effect.fail(
                  new ManifestError({
                    message: `Source repository does not provide template: ${template}`,
                  }),
                )
              }
            }
            yield* createProjectEffect({
              ...options,
              source: {
                ...options.source,
                repository: normalizeRepository(options.source.repository),
              },
            })
          }),
        'gvozdla',
      )
      return 0
    }

    if (command === 'adopt') {
      const options = yield* parseAdoptArgsEffect(rest)
      const root = resolve(options.project)
      const legacy = yield* readLegacyTemplateMetadataEffect(root)
      const repository = normalizeRepository(
        options.repo ?? legacy.repository ?? DEFAULT_REPOSITORY,
      )
      const ref = options.ref ?? legacy.ref ?? DEFAULT_REF
      const featureIds = options.features ?? legacy.features ?? []

      const checkoutRoot = yield* createCheckoutDirectoryEffect()
      return yield* Effect.gen(function* () {
        const checkoutDirectory = resolve(checkoutRoot, 'repository')
        yield* checkoutRepositoryEffect({
          repository,
          ref,
          destination: checkoutDirectory,
        })
        const result = yield* adoptProjectEffect({
          projectDirectory: root,
          checkoutDirectory,
          featureIds,
          source: { repository, ref },
          force: options.force,
        })
        if (options.json) {
          console.log(JSON.stringify(result, null, 2))
        } else {
          console.log(`Adopted ${result.templateId} @ ${result.revision.slice(0, 12)}`)
          console.log(`Groups: ${result.groups.join(', ')}`)
          console.log(
            `Tracked ${result.trackedFiles} files (${result.matchingFiles} matching, ${result.modifiedFiles} modified, ${result.missingFiles} missing).`,
          )
          console.log('Commit .template/ before running gvozdla update.')
        }
        return 0
      }).pipe(
        Effect.ensuring(Effect.promise(() => rm(checkoutRoot, { recursive: true, force: true }))),
      )
    }

    const options = yield* parseSyncArgsEffect(command as 'status' | 'update', rest)
    const root = resolve(options.project)
    if (command === 'status' && !options.remote) {
      const status = yield* getStatusEffect(root)
      if (options.json) console.log(JSON.stringify(status, null, 2))
      else {
        console.log(`Template: ${status.templateId}`)
        for (const group of status.groups) {
          console.log(
            `${group.id}: ${group.revision.slice(0, 12)}, ${group.modified} modified, ${group.deleted} deleted`,
          )
        }
        for (const change of status.changes) console.log(`  ${change.status} ${change.path}`)
      }
      return 0
    }

    const { project } = yield* readProjectStateEffect(root)
    const checkoutRoot = yield* createCheckoutDirectoryEffect()
    return yield* Effect.gen(function* () {
      const checkoutDirectory = resolve(checkoutRoot, 'repository')
      yield* checkoutRepositoryEffect({
        repository: project.template.repository,
        ref: options.ref ?? project.template.ref,
        destination: checkoutDirectory,
      })
      const plan = yield* planUpdateEffect(root, {
        checkoutDirectory,
        only: options.only,
        ref: options.ref,
      })
      const summary = summarizePlan(plan)
      if (command === 'status' || options.dryRun || plan.conflicts.length) {
        if (options.json) console.log(JSON.stringify(summary, null, 2))
        else printPlan(summary)
        return plan.conflicts.length ? 2 : 0
      }
      const result = yield* applyUpdateEffect(root, plan)
      if (options.json) {
        console.log(JSON.stringify({ ...summary, branch: result.branch, applied: true }, null, 2))
      } else {
        printPlan(summary)
        console.log(
          result.branch
            ? `Applied on ${result.branch}. Run project checks, review and commit the diff.`
            : 'Already up to date.',
        )
      }
      return 0
    }).pipe(
      Effect.ensuring(Effect.promise(() => rm(checkoutRoot, { recursive: true, force: true }))),
    )
  })
}

export function runGvozdla(args: string[]): Promise<number> {
  return Effect.runPromise(runGvozdlaEffect(args))
}

function printPlan(plan: ReturnType<typeof summarizePlan>): void {
  console.log(`Template: ${plan.templateId} → ${plan.revision.slice(0, 12)}`)
  console.log(`Groups: ${plan.groups.join(', ')}`)
  for (const action of plan.actions) {
    if (action.kind !== 'keep') console.log(`  ${action.kind} ${action.path}`)
  }
  for (const conflict of plan.conflicts) {
    console.log(`  conflict ${conflict.path}: ${conflict.reason}`)
  }
  if (plan.conflicts.length) {
    console.log('Nothing applied. Resolve local differences or defer these groups, then retry.')
  }
}

if (import.meta.main) {
  try {
    process.exitCode = await Effect.runPromise(runGvozdlaEffect(Bun.argv.slice(2)))
  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  }
}
