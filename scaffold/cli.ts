#!/usr/bin/env bun

import {
  cancel,
  confirm,
  intro,
  isCancel,
  multiselect,
  note,
  outro,
  spinner,
  text,
} from '@clack/prompts'
import { Effect } from 'effect'
import { rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import {
  checkoutRepositoryEffect,
  createCheckoutDirectoryEffect,
  discoverFeaturesEffect,
  FEATURE_ID_RE,
  scaffoldProjectEffect,
  type ScaffoldProjectOptions,
} from './core'
import {
  CliUsageError,
  FsError,
  GitError,
  ManifestError,
  PromptCancelledError,
  ScaffoldError,
} from './errors'

const DEFAULT_REPOSITORY = 'https://github.com/nail00749/template.git'
const DEFAULT_REF = 'main'

export interface CliOptions {
  target?: string
  repository: string
  ref: string
  featureIds?: Array<string>
  install?: boolean
  initGit?: boolean
  help?: boolean
}

function splitOption(argument: string): [string, string | undefined] {
  const separator = argument.indexOf('=')
  if (separator === -1) {
    return [argument, undefined]
  }
  return [argument.slice(0, separator), argument.slice(separator + 1)]
}

function requireOptionValueEffect(
  option: string,
  inlineValue: string | undefined,
  args: Array<string>,
  index: number,
): Effect.Effect<[string, number], CliUsageError> {
  if (inlineValue !== undefined) {
    if (inlineValue.length === 0) {
      return Effect.fail(new CliUsageError({ message: `${option} requires a value` }))
    }
    return Effect.succeed([inlineValue, index])
  }

  const value = args[index + 1]
  if (!value || value.startsWith('-')) {
    return Effect.fail(new CliUsageError({ message: `${option} requires a value` }))
  }
  return Effect.succeed([value, index + 1])
}

function setBooleanOptionEffect(
  current: boolean | undefined,
  next: boolean,
  positiveOption: string,
  negativeOption: string,
): Effect.Effect<boolean, CliUsageError> {
  if (current !== undefined && current !== next) {
    return Effect.fail(
      new CliUsageError({ message: `Cannot combine ${positiveOption} and ${negativeOption}` }),
    )
  }
  return Effect.succeed(next)
}

export function parseCliArgsEffect(args: Array<string>): Effect.Effect<CliOptions, CliUsageError> {
  return Effect.gen(function* () {
    const options: CliOptions = {
      repository: DEFAULT_REPOSITORY,
      ref: DEFAULT_REF,
    }
    const featureIds: Array<string> = []
    let parseOptions = true

    for (let index = 0; index < args.length; index += 1) {
      const argument = args[index]!

      if (argument === '--' && parseOptions) {
        parseOptions = false
        continue
      }

      if (!parseOptions || !argument.startsWith('-')) {
        if (options.target !== undefined) {
          return yield* Effect.fail(
            new CliUsageError({ message: `Unexpected positional argument: ${argument}` }),
          )
        }
        options.target = argument
        continue
      }

      const [option, inlineValue] = splitOption(argument)
      switch (option) {
        case '--repo': {
          const [value, nextIndex] = yield* requireOptionValueEffect(
            option,
            inlineValue,
            args,
            index,
          )
          options.repository = value
          index = nextIndex
          break
        }
        case '--ref': {
          const [value, nextIndex] = yield* requireOptionValueEffect(
            option,
            inlineValue,
            args,
            index,
          )
          options.ref = value
          index = nextIndex
          break
        }
        case '--feature': {
          const [value, nextIndex] = yield* requireOptionValueEffect(
            option,
            inlineValue,
            args,
            index,
          )
          for (const id of value.split(',').map((part) => part.trim())) {
            if (!FEATURE_ID_RE.test(id)) {
              return yield* Effect.fail(new CliUsageError({ message: `Invalid feature id: ${id}` }))
            }
            if (!featureIds.includes(id)) {
              featureIds.push(id)
            }
          }
          index = nextIndex
          break
        }
        case '--install':
          if (inlineValue !== undefined) {
            return yield* Effect.fail(new CliUsageError({ message: `Unknown option: ${argument}` }))
          }
          options.install = yield* setBooleanOptionEffect(
            options.install,
            true,
            '--install',
            '--no-install',
          )
          break
        case '--no-install':
          if (inlineValue !== undefined) {
            return yield* Effect.fail(new CliUsageError({ message: `Unknown option: ${argument}` }))
          }
          options.install = yield* setBooleanOptionEffect(
            options.install,
            false,
            '--install',
            '--no-install',
          )
          break
        case '--init-git':
          if (inlineValue !== undefined) {
            return yield* Effect.fail(new CliUsageError({ message: `Unknown option: ${argument}` }))
          }
          options.initGit = yield* setBooleanOptionEffect(
            options.initGit,
            true,
            '--init-git',
            '--no-init-git',
          )
          break
        case '--no-init-git':
          if (inlineValue !== undefined) {
            return yield* Effect.fail(new CliUsageError({ message: `Unknown option: ${argument}` }))
          }
          options.initGit = yield* setBooleanOptionEffect(
            options.initGit,
            false,
            '--init-git',
            '--no-init-git',
          )
          break
        case '--help':
        case '-h':
          if (inlineValue !== undefined) {
            return yield* Effect.fail(new CliUsageError({ message: `Unknown option: ${argument}` }))
          }
          options.help = true
          break
        default:
          return yield* Effect.fail(new CliUsageError({ message: `Unknown option: ${argument}` }))
      }
    }

    if (featureIds.length > 0) {
      options.featureIds = featureIds
    }
    return options
  })
}

export function parseCliArgs(args: Array<string>): CliOptions {
  return Effect.runSync(parseCliArgsEffect(args))
}

function printHelp(): void {
  console.log(`Create a TanStack Start project from the shared template.

Usage:
  create-tanstack [target] [options]

Options:
  --repo <url-or-path>       Source Git repository
  --ref <branch-or-tag>      Source ref (default: main)
  --feature <id[,id...]>     Apply one or more feature overlays
  --install | --no-install   Run bun install or skip it
  --init-git | --no-init-git Initialize a fresh Git repository or skip it
  -h, --help                 Show this help

Interactive feature selection uses ↑/↓ to move, Space to toggle, and Enter to confirm.`)
}

function unwrapPromptEffect<T>(
  promptPromise: Promise<T | symbol>,
): Effect.Effect<T, PromptCancelledError | ScaffoldError> {
  return Effect.gen(function* () {
    const value = yield* Effect.tryPromise({
      try: () => promptPromise,
      catch: (cause) =>
        new ScaffoldError({
          message: cause instanceof Error ? cause.message : String(cause),
          cause,
        }),
    })
    if (isCancel(value)) {
      return yield* Effect.fail(new PromptCancelledError({ message: 'Operation cancelled' }))
    }
    if (typeof value === 'symbol') {
      return yield* Effect.fail(new ScaffoldError({ message: 'Unexpected prompt result' }))
    }
    return value
  })
}

function runCommandEffect(
  command: string,
  args: Array<string>,
  cwd: string,
  quiet: boolean,
): Effect.Effect<void, ScaffoldError> {
  return Effect.gen(function* () {
    if (quiet) {
      const result = yield* Effect.tryPromise({
        try: async () => {
          const proc = Bun.spawn([command, ...args], {
            cwd,
            stdin: 'ignore',
            stdout: 'pipe',
            stderr: 'pipe',
          })
          const [exitCode, stdout, stderr] = await Promise.all([
            proc.exited,
            new Response(proc.stdout).text(),
            new Response(proc.stderr).text(),
          ])
          return { exitCode, stdout, stderr }
        },
        catch: (cause) =>
          new ScaffoldError({
            message: `${command} ${args.join(' ')} failed: ${cause instanceof Error ? cause.message : String(cause)}`,
            cause,
          }),
      })
      if (result.exitCode !== 0) {
        const details = result.stderr.trim() || result.stdout.trim()
        return yield* Effect.fail(
          new ScaffoldError({
            message: `${command} ${args.join(' ')} exited with code ${result.exitCode}${details ? `: ${details}` : ''}`,
          }),
        )
      }
      return
    }

    const exitCode = yield* Effect.tryPromise({
      try: async () => {
        const proc = Bun.spawn([command, ...args], {
          cwd,
          stdin: 'inherit',
          stdout: 'inherit',
          stderr: 'inherit',
        })
        return proc.exited
      },
      catch: (cause) =>
        new ScaffoldError({
          message: `${command} ${args.join(' ')} failed: ${cause instanceof Error ? cause.message : String(cause)}`,
          cause,
        }),
    })
    if (exitCode !== 0) {
      return yield* Effect.fail(
        new ScaffoldError({
          message: `${command} ${args.join(' ')} exited with code ${exitCode}`,
        }),
      )
    }
  })
}

function runWithSpinnerEffect<A, E>(
  enabled: boolean,
  pendingMessage: string,
  successMessage: string,
  task: Effect.Effect<A, E>,
): Effect.Effect<A, E> {
  if (!enabled) {
    return task
  }

  return Effect.gen(function* () {
    const progress = spinner()
    progress.start(pendingMessage)
    return yield* task.pipe(
      Effect.tap(() => Effect.sync(() => progress.stop(successMessage))),
      Effect.tapError(() => Effect.sync(() => progress.error(`${pendingMessage} failed`))),
    )
  })
}

export type ScaffoldGenerator = (options: ScaffoldProjectOptions) => Promise<void>
export type ScaffoldGeneratorEffect<E = FsError | ManifestError | ScaffoldError> = (
  options: ScaffoldProjectOptions,
) => Effect.Effect<void, E>

export function runCliEffect<E = FsError | ManifestError | ScaffoldError>(
  args: Array<string>,
  generate: ScaffoldGeneratorEffect<E> = scaffoldProjectEffect as ScaffoldGeneratorEffect<E>,
  label = 'create-tanstack',
): Effect.Effect<
  void,
  CliUsageError | FsError | GitError | ManifestError | ScaffoldError | E
> {
  return Effect.gen(function* () {
    const options = yield* parseCliArgsEffect(args)
    if (options.help) {
      printHelp()
      return
    }

    const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY)
    if (interactive) {
      intro(label)
    }

    const workflow = Effect.gen(function* () {
      if (options.target === undefined) {
        if (!interactive) {
          return yield* Effect.fail(
            new CliUsageError({
              message: 'Target directory is required in non-interactive mode',
            }),
          )
        }
        options.target = yield* unwrapPromptEffect<string>(
          text({
            message: 'Where should the project be created?',
            placeholder: './tanstack-app',
            defaultValue: './tanstack-app',
          }),
        )
      }

      const targetDirectory = resolve(options.target)
      const checkoutRoot = yield* createCheckoutDirectoryEffect()
      const checkoutDirectory = resolve(checkoutRoot, 'repository')

      const runInCheckout = Effect.gen(function* () {
        if (!interactive) {
          console.log(`Fetching ${options.repository}#${options.ref}...`)
        }
        yield* runWithSpinnerEffect(
          interactive,
          `Fetching ${options.repository}#${options.ref}`,
          'Template fetched',
          checkoutRepositoryEffect({
            repository: options.repository,
            ref: options.ref,
            destination: checkoutDirectory,
          }),
        )

        const features = yield* discoverFeaturesEffect(checkoutDirectory)
        if (options.featureIds === undefined && interactive && features.length > 0) {
          options.featureIds = yield* unwrapPromptEffect<Array<string>>(
            multiselect({
              message: 'Select features',
              options: features.map((feature) => ({
                value: feature.id,
                label: feature.label,
                hint: feature.description,
              })),
              required: false,
              maxItems: 8,
            }),
          )
        }

        options.featureIds ??= []
        const knownFeatureIds = new Set(features.map((feature) => feature.id))
        for (const id of options.featureIds) {
          if (!knownFeatureIds.has(id)) {
            return yield* Effect.fail(new ScaffoldError({ message: `Unknown feature: ${id}` }))
          }
        }

        if (options.install === undefined) {
          options.install = interactive
            ? yield* unwrapPromptEffect<boolean>(
                confirm({
                  message: 'Install dependencies with Bun?',
                  initialValue: true,
                }),
              )
            : false
        }
        if (options.initGit === undefined) {
          options.initGit = interactive
            ? yield* unwrapPromptEffect<boolean>(
                confirm({
                  message: 'Initialize a fresh Git repository?',
                  initialValue: true,
                }),
              )
            : false
        }

        yield* runWithSpinnerEffect(
          interactive,
          'Creating project',
          'Project files created',
          generate({
            checkoutDirectory,
            targetDirectory,
            featureIds: options.featureIds,
            source: { repository: options.repository, ref: options.ref },
          }),
        )

        if (options.install) {
          if (!interactive) {
            console.log('\nInstalling dependencies...')
          }
          yield* runWithSpinnerEffect(
            interactive,
            'Installing dependencies',
            'Dependencies installed',
            runCommandEffect('bun', ['install'], targetDirectory, interactive),
          )
        }
        if (options.initGit) {
          yield* runWithSpinnerEffect(
            interactive,
            'Initializing Git',
            'Git repository initialized',
            runCommandEffect('git', ['init', '--initial-branch=main'], targetDirectory, interactive),
          )
        }

        if (interactive) {
          note(
            [
              `Project: ${targetDirectory}`,
              ...(!options.install ? ['Install dependencies with bun install.'] : []),
              'Start development with bun run dev.',
            ].join('\n'),
            'Next steps',
          )
          outro('Project ready')
        } else {
          console.log(`\nCreated ${targetDirectory}`)
          if (!options.install) {
            console.log('Next: open the new project directory and run bun install')
          }
        }
      })

      yield* runInCheckout.pipe(
        Effect.ensuring(
          Effect.ignore(Effect.tryPromise(() => rm(checkoutRoot, { recursive: true, force: true }))),
        ),
      )
    })

    yield* workflow.pipe(
      Effect.catchTag('PromptCancelledError', () =>
        Effect.sync(() => {
          cancel('Operation cancelled')
        }),
      ),
    )
  })
}

export async function runCli(
  args: Array<string>,
  generate?: ScaffoldGenerator,
  label = 'create-tanstack',
): Promise<void> {
  const generatorEffect: ScaffoldGeneratorEffect = generate
    ? (options) =>
        Effect.tryPromise({
          try: () => generate(options),
          catch: (cause) =>
            new ScaffoldError({
              message: cause instanceof Error ? cause.message : String(cause),
              cause,
            }),
        })
    : scaffoldProjectEffect
  return Effect.runPromise(runCliEffect(args, generatorEffect, label))
}

if (import.meta.main) {
  try {
    await Effect.runPromise(runCliEffect(Bun.argv.slice(2)))
  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  }
}
