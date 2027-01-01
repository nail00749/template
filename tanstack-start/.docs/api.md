# API

Use generated OpenAPI clients (`@effect/openapi-generator`) only. Never write manual fetch/XHR clients.
New generated Effect HTTP clients live in `src/shared/api/admin/generated.ts`
and `src/shared/api/auth/generated.ts`, and connect to `AppRuntime` via
`apiHttpClient` / `createApiHttpClientLayer` in `@/shared/api/effect-client`
(`FetchHttpClient` + `HttpClient.mapRequest` with `baseURL` from `env`,
`credentials: 'include'`, and SSR cookie forwarding).

Legacy generated endpoints in `@/shared/api/admin/{endpoints,model}` and
`@/shared/api/auth/{endpoints,model}` continue to route through
`customInstance` / `customInstanceEffect` in `@/shared/api/client`
(Effect `HttpClient` via `FetchHttpClient.layer` for standard requests,
`uploadWithXhrEffect` (`XMLHttpRequest`) automatically when `onUploadProgress` is provided,
and unified `ApiError` (`Data.TaggedError('ApiError')`) from `@/shared/api/errors`,
executed through `AppRuntime` / `runEffect` from `@/shared/lib/effect`).
The handwritten `@/shared/api/admin` and `@/shared/api/auth` modules are
focused facades for those generated clients and types.

Entity query contracts are exposed from `@/entities/session` and
`@/entities/template`. The FSD move preserves existing query-key values; do
not rename key segments while relocating code.

## Transitional Mode (`endpoints/**` vs `generated.ts`)

The codebase is in a controlled transition from legacy generated `endpoints/**`

- `model/**` files to `@effect/openapi-generator` `generated.ts` clients:

* **New / regenerated endpoints**: generated into `src/shared/api/admin/generated.ts`
  and `src/shared/api/auth/generated.ts`, exposed via the `@/shared/api/admin`
  and `@/shared/api/auth` facades, and consumed through `apiHttpClient` +
  `effectQueryFn`/`effectMutationFn`.
* **Existing legacy endpoints**: `src/shared/api/{admin,auth}/{endpoints,model}/**`
  continue to work through `customInstance` / `customInstanceEffect` in
  `@/shared/api/client` until their entity slices are migrated.
* Never import `generated.ts`, `endpoints/**`, or `model/**` directly outside
  `src/shared/api/` (enforced by `scripts/check-architecture.ts`).

## Generating API Clients (`@effect/openapi-generator`)

Generate Effect Schema models and typed Effect `HttpClient` wrappers from an
OpenAPI 3.x / Swagger specification (HTTP(S) URL or local `.json` file):

```bash
OPENAPI_URL=https://mira.localhost/openapi.json bun run generate-api
```

Supported CLI flags (`scripts/generate-api.ts`):

- `--group <admin|auth>` — generate only one tag group (`admin`: `['admin', 'templates']` -> `src/shared/api/admin/generated.ts`; `auth`: `['auth']` -> `src/shared/api/auth/generated.ts`)
- `--type-only` — emit TypeScript types (`layerTransformerTs` / `httpclient-type-only`) instead of runtime Effect `Schema` codecs (`layerTransformerSchema` / `httpclient`, default)
- `--out <dir>` — override output directory (useful for dry-runs or testing)

The generator filters `paths` and transitively referenced `components` per
group and formats generated files with `bun fmt --no-script --write`.

### Using generated Effect clients with `AppRuntime`

Pass `apiHttpClient` from `@/shared/api/effect-client` directly into the
generated `make(client)` factory inside `effectQueryFn` or `effectMutationFn`:

```ts
import { queryOptions, mutationOptions } from '@tanstack/react-query'
import { Effect } from 'effect'
import { makeAdminClient } from '@/shared/api/admin'
import { apiHttpClient } from '@/shared/api/effect-client'
import { effectMutationFn, effectQueryFn } from '@/shared/lib/effect'
import { templateKeys } from './template.keys'

export const templatesQueryOptions = () =>
  queryOptions({
    queryKey: templateKeys.templateList(),
    queryFn: effectQueryFn(() =>
      Effect.gen(function* () {
        const client = makeAdminClient(yield* apiHttpClient)
        return yield* client.listTemplates({})
      }),
    ),
  })

export const createTemplateMutationOptions = () =>
  mutationOptions({
    mutationFn: effectMutationFn((payload: { title: string }) =>
      Effect.gen(function* () {
        const client = makeAdminClient(yield* apiHttpClient)
        return yield* client.createTemplate({ payload })
      }),
    ),
    onSuccess: (_result, _payload, _context, mutationContext) => {
      void mutationContext.client.invalidateQueries({
        queryKey: templateKeys.templatesAll(),
      })
    },
  })
```

For standalone Effect scripts or custom runtimes outside `AppRuntime`, use
`createApiHttpClientLayer({ baseURL })` from `@/shared/api/effect-client`.

## Query Options Pattern

```ts
// entities/template/api/template.queries.ts
import { queryOptions, mutationOptions } from '@tanstack/react-query'
import { getAdmin } from '@/shared/api/admin'
import type { ListTemplatesApiV1AdminTemplatesGetParams, TemplateUpdate } from '@/shared/api/admin'
import { templateKeys } from './template.keys'

const api = getAdmin()

export const templatesQueryOptions = (params?: ListTemplatesApiV1AdminTemplatesGetParams) =>
  queryOptions({
    queryKey: templateKeys.templateList(params),
    queryFn: () => api.listTemplatesApiV1AdminTemplatesGet(params),
  })

export const updateTemplateMutationOptions = () =>
  mutationOptions({
    mutationFn: ({ templateId, data }: { templateId: string; data: TemplateUpdate }) =>
      api.updateTemplateApiV1AdminTemplatesTemplateIdPut(templateId, data),
    onSuccess: (_result, _payload, _context, mutationContext) => {
      void mutationContext.client.invalidateQueries({
        queryKey: templateKeys.templatesAll(),
      })
    },
  })
```

> Underscore-prefixed args (`_result`, `_payload`) — это контракт с
> `noUnusedParameters`: мы объявляем позицию, но не используем значение.
> Без `_` линтер выдаст ошибку; используй `_` **только** для обязательных
> позиционных параметров callback-функций.

## Query Keys

Keys live in `<domain>.keys.ts` and use a factory pattern:

```ts
// entities/template/api/template.keys.ts (list keys excerpt)
export const templateKeys = {
  all: ['admin'] as const,
  templatesAll: () => [...templateKeys.all, 'templates'] as const,
  templateList: (params?: ListTemplatesApiV1AdminTemplatesGetParams) =>
    [...templateKeys.templatesAll(), 'list', params] as const,
}
```

Rules:

- Never inline query keys — always use the keys factory
- Always invalidate via `*All()` parent key when mutation affects a list
- One `*.keys.ts` file per entity

## Retry and Error Handling

Глобальные настройки QueryClient — в
`src/app/integrations/tanstack-query/root-provider.tsx`:

- **Queries** — `retry` по умолчанию пропускает 4xx (кроме 408, 425, 429) и
  повторяет 5xx/сетевые ошибки с учётом `Retry-After`.
- **Mutations** — `retry: false`, ошибки показываются через глобальный `onError`
  → `toast.error(getMessageFromError(error))`.

Глобальный обработчик уже показывает toast на ошибки mutations. Не дублируй
`toast.error` в `onError`, `catch` формы или обработчике кнопки.

Если UI должен показать специальное сообщение или привязать ошибку к полю:

1. Добавь `meta: { disableToast: true }` в mutation options.
2. Обработай ошибку локально ровно один раз.

Success toast и навигация относятся к пользовательскому flow и остаются в
`use<Feature>`/компоненте, а cache invalidation — в mutation options.

Чтобы **подавить** глобальный toast для отдельной query/mutation, добавь
`meta: { disableToast: true }`:

```ts
queryOptions({
  queryKey: legalKeys.contractTypes(),
  queryFn: ...,
  meta: { disableToast: true },
})
```

## Dependent Queries

Используй `enabled` для запросов, зависящих от данных другого запроса:

```ts
const { data: user } = useQuery(meQueryOptions())
const { data: permissions } = useQuery({
  ...permissionsQueryOptions(user?.id),
  enabled: !!user?.id,
})
```

- Всегда ставь `enabled: !!param` — никогда не вызывай запрос с `undefined`
  в queryFn, даже если queryFn его игнорирует.
- Ключ включает параметр — TanStack Query автоматически дедуплицирует.

## Infinite Queries

Используй `infiniteQueryOptions` для «загрузить ещё»: курсор хранится в
`pageParam`, UI — кнопка «Загрузить ещё» или `IntersectionObserver`. Для всех
новых таблиц предпочитай пагинацию (`page`/`limit`) — она дружелюбнее к URL и
to DataGrid.

## Suspense

Не используем `<Suspense>` + `useSuspenseQuery` по умолчанию. Сначала
рендерим Skeleton (см. `.docs/ui.md`), а данные прилетают из обычного
`useQuery`. Suspense-режим добавляет гонки при SSR-стриминге.

## Rules

- Never duplicate API methods that `@effect/openapi-generator` already generates
- Always use `queryOptions` / `mutationOptions` wrappers — not raw `useQuery` options inline
- Never manually type response shapes — import types/schemas through `@/shared/api/admin`
  or `@/shared/api/auth`
- OpenAPI regeneration: `OPENAPI_URL=... bun run generate-api` — никогда не
  редактируй `shared/api/*/generated.ts` и `shared/api/*/{endpoints,model}/`
- Query/mutation options own API binding and cache consistency; navigation,
  dialogs, forms, and success feedback belong to the calling user flow
- External consumers import query options through the entity's `index.ts`;
  relative deep imports are allowed only inside the same slice
