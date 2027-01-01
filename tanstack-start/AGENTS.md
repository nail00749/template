# MANDATORY INSTRUCTIONS

Before every task:

1. Read this file completely.
2. Load the matching task skill and read the topic documents it lists (see the
   table below).
3. Inspect the affected code and nearby public APIs before creating new code.
4. Preserve unrelated changes and keep the implementation minimal.
5. Run the checks appropriate for the changed behavior before reporting completion.

Failure to follow these rules is a bug.

**Source of truth:** this file is an index. `.docs/*` is authoritative for each
topic. When a rule changes, update its topic document first, then the matching
task skill's steps/checklist, and keep only the short invariant here.

## Project

Frontend for Proback Legal Platform.

Stack: React 19, TanStack Start/Router/Query, Tailwind CSS v4, shadcn/ui,
Base UI, Bun, Nitro, Vite 8.

## Task skills and documentation

Task skills live in `.agents/skills/` (`.claude/skills` is a symlink to it).
Each skill gives the steps and a checklist and links the `.docs/*` contracts;
it never replaces them. Claude Code reads this file through `CLAUDE.md` and runs
the hooks in `.claude/settings.json`: hand edits of generated files are blocked
and edited files are formatted with Bun 1.5's `bun fmt`. The same file allows the read-only
check commands without a prompt. `bun run check` includes `check:skills`, which
validates skill frontmatter and every local link in project skills.

| Task                                  | Skill                                                          | Read                                                                                 |
| ------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| New screen, route, loader, FSD slice  | [new-screen](.agents/skills/new-screen/SKILL.md)               | `.docs/architecture.md`, `.docs/conventions.md`, `.docs/router.md`, `.docs/start.md` |
| Query, mutation, generated endpoint   | [api-query](.agents/skills/api-query/SKILL.md)                 | `.docs/api.md`, `.docs/error-handling.md`                                            |
| Form                                  | [form](.agents/skills/form/SKILL.md)                           | `.docs/forms.md`, `.docs/ui.md`, `.docs/error-handling.md`                           |
| Table/list                            | [datagrid-table](.agents/skills/datagrid-table/SKILL.md)       | `.docs/datagrid.md`, `.docs/router.md`, `.docs/api.md`                               |
| Dialog                                | [dialog](.agents/skills/dialog/SKILL.md)                       | `.docs/dialogs.md`, `.docs/ui.md`                                                    |
| File upload                           | [file-upload](.agents/skills/file-upload/SKILL.md)             | `.docs/files.md`, `.docs/forms.md`, `.docs/api.md`                                   |
| Git operation requested by the user   | [git-workflow](.agents/skills/git-workflow/SKILL.md)           | `.docs/git.md`                                                                       |
| Dependency or runtime update          | [dependency-update](.agents/skills/dependency-update/SKILL.md) | `.docs/dependencies.md`                                                              |
| Writing or fixing tests               | [testing](.agents/skills/testing/SKILL.md)                     | `.docs/testing.md`                                                                   |
| Review before commit/PR or completion | [review](.agents/skills/review/SKILL.md)                       | checklists of the skills above                                                       |
| Authentication/session                | —                                                              | `.docs/auth.md`, `.docs/error-handling.md`, `.docs/start.md`                         |
| User-facing text, localization        | —                                                              | `.docs/i18n.md`                                                                      |
| UI component or styling               | shadcn                                                         | `.docs/ui.md`, `.docs/conventions.md`                                                |
| Any structural change                 | feature-sliced-design (placement questions only)               | `.docs/architecture.md`, `.docs/conventions.md`                                      |

## Upstream skills

- [shadcn](.agents/skills/shadcn/SKILL.md): component APIs, composition,
  registry operations and styling when working on shadcn UI.
- [feature-sliced-design](.agents/skills/feature-sliced-design/SKILL.md):
  placement decisions, public APIs and FSD dependency boundaries.

Use them only for the relevant task. This file and `.docs/*` define the project
contracts when upstream examples differ. Run shadcn commands from this
directory with Bun; inspect `components.json` and the existing wrappers first.
Keep Base UI `render`, TanStack Form, DataGrid, the native Base UI `toast` integration
and documented FSD ownership. Installing or invoking a skill does not authorize
a component-library or architecture migration.

## Architecture invariants

- The project uses FSD; follow the exact layers and public APIs in
  `.docs/architecture.md`, not assumptions from another FSD variant.
- Dependency direction: `app + routes -> pages -> widgets -> features -> entities -> shared`.
- Keep Start entries and `routes/` at their default paths under `src/`; treat them as App.
- Lower layers never import higher layers; same-layer slices never import one another.
- Compose user actions and entities in a page or widget.
- External consumers import a page/widget/feature/entity through its `index.ts`; direct
  imports into another slice's internals are forbidden.
- Routes are adapters only: guards, loaders, search/params validation, metadata,
  and rendering a page/widget entry point. The root route owns the document shell.
- Pages own screen orchestration; reusable actions belong in feature slices.
- Reuse existing shared UI, forms, dialogs, hooks, and utilities before adding
  another abstraction.

## Runtime invariants

- Loaders populate Query cache with `queryClient.ensureQueryData(...)`; never
  call API clients directly from a loader.
- Auth guards use the freshness contract from `.docs/auth.md`; a frontend guard
  never replaces backend authorization.
- Use `linkOptions` for reusable/dynamic links; never interpolate route paths.
- Use `createIsomorphicFn` or a `*.server.ts` module for server/client boundaries.
- Read environment variables only through `@/shared/config/env`.
- Use generated API clients (`@effect/openapi-generator`) and `queryOptions`/`mutationOptions` wrappers (`effectQueryFn`/`effectMutationFn` with `apiHttpClient`) for new endpoints; existing transitional `endpoints/**` clients continue to route through `customInstance` via the `@/shared/api/admin` and `@/shared/api/auth` facades until migrated.
- Mutation errors have one owner: the global handler by default. A local custom
  toast must first disable the global toast via query/mutation metadata.
- Use `useAppForm` with one Effect `Schema` (`Schema.toStandardSchemaV1`) and the shared `<Form form={form}>`
  wrapper; do not duplicate native submit boilerplate.
- Use DataGrid for API-backed tables and Skeleton for page/content loading.
- Use Base UI's `render` prop, never Radix's `asChild` pattern.

## TypeScript and code style

- No `any`; prefer `unknown`, generics, type guards, and `satisfies`.
- Avoid type assertions. At validated/generated boundaries, keep an unavoidable
  assertion local and explain the guarantee.
- Use `import type` for type-only imports.
- Infer schema-backed types with `typeof schema.Type`.
- No nested ternaries; always use braces for conditionals and loops.
- Use named component exports and interfaces for exported component props.
- Use relative imports inside one slice and `@/` imports across slices/layers.
- Prefix deliberately floating promises with `void`.

## Generated files

Never edit these by hand:

- `src/routeTree.gen.ts`
- `src/shared/api/admin/generated.ts`
- `src/shared/api/auth/generated.ts`
- `src/shared/api/admin/endpoints/**`
- `src/shared/api/admin/model/**`
- `src/shared/api/auth/endpoints/**`
- `src/shared/api/auth/model/**`

Regenerate API files with `OPENAPI_URL=... bun run generate-api` (powered by
`@effect/openapi-generator`, outputting `generated.ts`). Legacy `endpoints/**`
and `model/**` files remain in transitional read-only mode until each slice is
migrated to `generated.ts`. External consumers must import through the
`@/shared/api/admin` or `@/shared/api/auth` facades, never directly from
generated files. Generated output is not a place for handwritten query wrappers,
hooks, or business logic.

## Tests

How to write tests: `.docs/testing.md`.

- Always run existing tests relevant to changed behavior.
- Add a regression test for a bug fix when the behavior can be tested reliably.
- Add focused tests for non-trivial schemas, mappers, cache logic, and domain
  calculations. Do not add low-value snapshot tests for simple UI composition.
- If a non-trivial change has no test, state the concrete reason.

## Definition of Done

Use Bun commands only (`bun run`, `bunx`; never `npx`).

For code changes, run:

```bash
bun run check       # read-only format + lint verification
bun run typecheck
bun run test        # when tests exist for the affected behavior
```

Run `bun run build` for runtime, routing, SSR, dependency, or configuration
changes. Documentation-only changes do not require typecheck or build.

`bun run fix` modifies files. Use it only intentionally, review its scope, and
never let it rewrite unrelated work.
