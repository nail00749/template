import { Data } from 'effect'

export class ManifestError extends Data.TaggedError('ManifestError')<{
  readonly message: string
  readonly cause?: unknown
}> {}

export class StateError extends Data.TaggedError('StateError')<{
  readonly message: string
  readonly cause?: unknown
}> {}

export class GitError extends Data.TaggedError('GitError')<{
  readonly message: string
  readonly cause?: unknown
}> {}

export class FsError extends Data.TaggedError('FsError')<{
  readonly message: string
  readonly cause?: unknown
}> {}

export class ScaffoldError extends Data.TaggedError('ScaffoldError')<{
  readonly message: string
  readonly cause?: unknown
}> {}

export class MergeConflictError extends Data.TaggedError('MergeConflictError')<{
  readonly message: string
  readonly conflicts?: ReadonlyArray<{ path: string; group: string; reason: string }>
}> {}

export class CliUsageError extends Data.TaggedError('CliUsageError')<{
  readonly message: string
}> {}

export class PromptCancelledError extends Data.TaggedError('PromptCancelledError')<{
  readonly message: string
}> {}
