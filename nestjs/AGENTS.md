# Backend AGENTS.md

Обязательные правила разработки бэкенда на базе шаблона NestJS 12 (`nestjs/`).
Перед изменением кода прочитай этот файл и проверь затрагиваемый модуль.

## Стек и официальные гайды

- **NestJS 12 (ESM + Fastify)** под **Bun**: HTTP-адаптер `@nestjs/platform-fastify` (`FastifyAdapter`), `@fastify/helmet`, `@fastify/multipart` для загрузки файлов (`src/common/multipart.ts`), `@fastify/static` для Swagger UI, CORS с полным списком методов (`GET`, `HEAD`, `PUT`, `PATCH`, `POST`, `DELETE`, `OPTIONS`). Актуальная документация: https://docs.nestjs.com/llms.txt.
- **База данных**: Drizzle ORM (`drizzle-orm`, `drizzle-kit`) + PostgreSQL (`pg`).
- **Валидация и OpenAPI**: Zod v4 + встроенный `StandardSchemaValidationPipe` + `@nestjs/swagger` 12 (`standardSchema`).
- **Файлы / S3**: `Bun.S3Client` через глобальный `StorageModule`.
- **AI**: `@tanstack/ai` + `@tanstack/ai-openrouter` через глобальный `AiModule` со структурированным логированием и таблицей аудита `ai_run_logs`.
- **Очереди и идемпотентность**: `@nestjs/bullmq` + `bullmq` (Redis) через глобальный `QueueModule`, заголовок `Idempotency-Key` + уникальный `idempotency_key` в `background_jobs` и детерминированный `jobId` для дедупликации в BullMQ.
- **Защита и наблюдаемость**: `@nestjs/throttler` (глобальный `ThrottlerGuard`), `DatabaseExceptionFilter` (маппинг PG-ошибок `23505`/`23503`/`22P02`), `HealthModule` (`GET /health`, `GET /health/ready`), встроенный Fastify-логгер + `ConsoleLogger` (`LOG_LEVEL`, JSON в production, проброс `x-request-id`, `redact` секретных заголовков `authorization`/`cookie`).
- **Тесты и линтер**: Vitest (`vi.fn()`, не `jest.fn()`), `oxlint --type-aware`, Prettier.

---

## Архитектура и файловая структура

Проект строится как **модульный монолит (Feature-based NestJS Modules)** с разделением слоёв в духе Clean Architecture внутри каждого доменного модуля.

```text
nestjs/
├── drizzle/                      # Сгенерированные SQL-миграции (не править meta/ вручную)
├── drizzle.config.ts
├── src/
│   ├── main.ts                   # Bootstrap, Fastify, Helmet, Multipart, CORS, enableShutdownHooks(), setupSwagger()
│   ├── app.module.ts             # Корневой модуль + глобальные APP_GUARD, APP_FILTER, APP_PIPE
│   ├── swagger.ts                # createSwaggerDocument() и setupSwagger() (/api/docs, /api/docs-json)
│   ├── common/                   # Переиспользуемые примитивы (pagination, search, multipart, idempotency)
│   │   ├── pagination.ts
│   │   ├── search.ts
│   │   ├── multipart.ts
│   │   └── idempotency.ts
│   ├── config/                   # Валидация env через Zod (единственное место чтения process.env)
│   │   ├── env.ts
│   │   └── env.spec.ts
│   ├── filters/                  # Глобальные фильтры исключений
│   │   └── database-exception.filter.ts
│   ├── db/                       # Глобальный DatabaseModule (DRIZZLE, DATABASE_POOL), schema.ts и seed.ts
│   │   ├── database.module.ts
│   │   ├── schema.ts
│   │   └── seed.ts
│   ├── storage/                  # Глобальный StorageModule на Bun.S3Client
│   │   ├── storage.module.ts
│   │   ├── storage.service.ts
│   │   └── storage.service.spec.ts
│   ├── ai/                       # Глобальный AiModule на @tanstack/ai + OpenRouter
│   │   ├── ai.module.ts
│   │   ├── ai.service.ts
│   │   └── ai.service.spec.ts
│   ├── queue/                    # Глобальный QueueModule на BullMQ + Redis с идемпотентностью
│   │   ├── queue.constants.ts
│   │   ├── queue.module.ts
│   │   ├── queue.service.ts
│   │   ├── queue.processor.ts
│   │   └── queue.service.spec.ts
│   ├── health/                   # HealthModule (GET /health, GET /health/ready)
│   │   ├── health.module.ts
│   │   └── health.controller.ts
│   ├── scripts/
│   │   └── export-openapi.ts     # Офлайн-экспорт openapi.json (завершается через process.exit(0))
│   └── <domain>/                 # Вертикальные доменные модули (эталонный пример: items/)
│       ├── <domain>.module.ts
│       ├── <domain>.controller.ts
│       ├── <domain>.service.ts
│       ├── <domain>.schemas.ts   # Входные Zod-схемы (body, query, params) и типы DTO
│       ├── <domain>.dto.ts       # Выходные Response DTO (Zod-схемы) и чистые мапперы to*Dto()
│       ├── <domain>.dto.spec.ts  # Юнит-тесты схем и мапперов
│       ├── <pure-logic>.ts       # Чистая доменная логика (расчёты, правила, диффы, агрегации)
│       └── <pure-logic>.spec.ts  # Юнит-тесты рядом с кодом
└── test/
    └── app.e2e-spec.ts           # E2E-тесты приложения, валидации и генерации OpenAPI
```

### Границы слоёв и зависимости

Направление зависимостей:
`controller (HTTP) -> service (application) -> pure domain helpers / infrastructure (db, storage, ai, queue)`

1. **Контроллеры (`*.controller.ts`) — тонкий HTTP-адаптер**:
   - Отвечают только за роутинг, `ParseUUIDPipe`, `@Body({ schema })`, `@Query({ schema })`, загрузку файлов через `extractMultipartPayload(req)` и Swagger-декораторы.
   - Никакого SQL/Drizzle, бизнес-логики или прямых вызовов S3/LLM/очередей в контроллерах.
   - Всегда объявляют явный возвращаемый тип `Promise<...Dto>` и `@ApiOkResponse({ standardSchema })` / `@ApiCreatedResponse({ standardSchema })`.
2. **Схемы входа (`*.schemas.ts`)**:
   - Содержат Zod v4 схемы для `body`, `query`, `params` и экспортируют типы через `z.infer<typeof ...>`.
3. **Response DTO и мапперы (`*.dto.ts`)**:
   - **Контроллеры и сервисы никогда не возвращают сырые записи Drizzle.**
   - Для каждого ответа описывается Zod-схема (`*DtoSchema`) и чистая функция-маппер `to*Dto(...)`.
   - Внутренние поля (например, S3 `bucket` / `key`, `searchVector`, технические детали хранения) наружу не отдаются; `Date` сериализуются в ISO-строки (`toISOString()`).
4. **Сервисы (`*.service.ts`) — оркестрация сценариев**:
   - Координируют транзакции БД, вызовы `StorageService`, `AiService`, `QueueService` и чистых доменных функций, возвращают DTO.
   - Бросают стандартные HTTP-исключения NestJS (`NotFoundException`, `BadRequestException`, `ConflictException`) на доменные ошибки.
5. **Чистая доменная логика (`*.ts` + `*.spec.ts`)**:
   - Выноси расчёты, промпты, диффы, агрегации статусов и правила валидации в чистые функции без зависимостей от NestJS/HTTP/Drizzle — их просто тестировать юнит-тестами.
6. **Инфраструктурные модули (`config`, `db`, `storage`, `ai`, `queue`)**:
   - Помечены `@Global()` и никогда не импортируют доменные модули.

---

## Валидация и Swagger (Single Source of Truth на Zod v4)

- Глобальный пайп `StandardSchemaValidationPipe({ transform: true })` зарегистрирован через `APP_PIPE` в `src/app.module.ts`.
- **Не пиши** самописные Zod-пайпы и **не добавляй** `class-validator` / `class-transformer`.
- Входные параметры валидируются нативно:
  - `@Body({ schema: createExampleSchema }) dto: CreateExampleDto`
  - `@Query({ schema: listExampleQuerySchema }) query: ListExampleQueryDto`
  - `@Param('id', ParseUUIDPipe) id: string`
- Ответы документируются через `standardSchema`:
  - `@ApiOkResponse({ standardSchema: exampleDtoSchema })` (для массивов: `isArray: true`)
  - `@ApiCreatedResponse({ standardSchema: exampleDtoSchema })`
- Для `multipart/form-data` добавляй `@ApiConsumes('multipart/form-data')`, `@ApiBody({ schema: ... })` и читай файл/поля через `extractMultipartPayload(req)` (`src/common/multipart.ts`).
- Swagger UI доступен на `/api/docs`, OpenAPI JSON — на `/api/docs-json`, а для офлайн-экспорта под генерацию фронтенд-клиента (Orval и др.) есть команда `bun run openapi:export` (генерирует `openapi.json` в `NODE_ENV=test` и завершает процесс через `process.exit(0)`).

### Списки и пагинация (обязательный контракт)

Любой списочный эндпоинт **обязан** использовать базовые схемы из `src/common/pagination.ts`:

- **Входные query-параметры**: расширяй `paginationQuerySchema` (`limit` по умолчанию `20`, max `100`; `offset` по умолчанию `0`; опциональный `search`) через `.extend({ ... })` для доменных фильтров:
  ```ts
  export const listItemsQuerySchema = paginationQuerySchema.extend({
    status: itemStatusSchema.optional(),
  });
  ```
- **Выходной DTO**: оборачивай DTO элемента в `paginatedDtoSchema(itemDtoSchema)`, чтобы каждый список отдавал единый формат:
  ```json
  { "items": [...], "total": 42, "limit": 20, "offset": 0 }
  ```
- Не отдавай «голые» массивы для пагинируемых коллекций и не изобретай отдельные имена полей (`page`/`perPage`/`data`) — везде строго `items`, `total`, `limit`, `offset`.

### Полнотекстовый поиск (`tsvector` + GIN)

Для параметра `search` в списочных эндпоинтах **не используй** `ILIKE '%...%'` по текстовым колонкам (full-table scan без индекса). Вместо этого:

1. В `src/db/schema.ts` добавляй в таблицу generated stored колонку `searchVector: tsvector('search_vector').generatedAlwaysAs(...)` с `GIN`-индексом (`index('..._search_vector_idx').using('gin', table.searchVector)`).
2. Используй словарь `'russian'` (или язык контента) для человекочитаемого текста (`name`, `title`, `description`) и `'simple'` для кодов/слагов (`code`, `slug`) с весами `setweight(..., 'A' | 'B' | 'C')`.
3. В сервисах строй условие и сортировку по релевантности через общие хелперы из `src/common/search.ts`:
   - `buildFtsMatch(table.searchVector, query.search)` (`websearch_to_tsquery`)
   - `desc(buildFtsRank(table.searchVector, query.search))` (`ts_rank_cd`)
4. Префиксный `ilike(col, `${query}%`)` допустим **только** в дополнение к FTS для точных кодовых идентификаторов с B-tree индексом.

---

## База данных (Drizzle ORM + PostgreSQL)

- Вся схема, `pgEnum`, индексы и `relations` лежат в `src/db/schema.ts` (при росте допускается разбиение на `src/db/schema/*.ts` с реэкспортом).
- Инжект БД в сервисах: `@Inject(DRIZZLE) private readonly db: Database`.
- После любого изменения схемы обязательно сгенерируй миграцию (`bun run db:generate`) и проверь сгенерированный SQL. Не редактируй `drizzle/meta/` вручную.
- Все операции, изменяющие несколько таблиц, оборачивай в `this.db.transaction(async (tx) => ...)`.

---

## Конфигурация, S3, Очереди и AI

- **Переменные окружения**: читай только через `src/config/env.ts` (валидируется Zod при старте). Новые переменные добавляй в `envSchema`, покрывай в `src/config/env.spec.ts` и документируй в `.env.example`. Не используй `process.env` в сервисах/контроллерах.
- **S3 (`StorageModule`)**: все операции с файлами только через `StorageService` (`upload`, `download`, `downloadStream`, `delete`, `exists`, `presign`). Для реального взаимодействия с `Bun.S3Client` запускай собранный бэкенд в рантайме Bun (`bun dist/main.js`).
- **Очереди (`QueueModule`)**: фоновые задачи ставь через BullMQ с явной поддержкой идемпотентности (`Idempotency-Key` + уникальное ограничение в БД + детерминированный `jobId` в BullMQ), экспоненциальным backoff и ограниченным `concurrency` из `env`.
- **AI (`AiModule`)**: все вызовы LLM только через `AiService` (`generateStructured` с Zod `outputSchema` и `threadId`). Не создавай адаптеры OpenRouter напрямую в доменных сервисах; каждый вызов должен логироваться структурированно (модель, длительность, объём, статус) и писаться в `ai_run_logs`.

---

## TypeScript, ESM и стиль кода

- Проект строго **ESM** (`"type": "module"`, `moduleResolution: "nodenext"`):
  - Все локальные импорты заканчиваются на `.js` (даже для `.ts`-файлов).
  - Используй `import type` для импорта типов.
  - Вместо `__dirname` используй `import.meta.dirname`.
- Запрещён `any` — используй `unknown`, дженерики, Zod-схемы и type guards.
- Не используй `as` кроме строго локальных границ сторонних библиотек с понятной гарантией.

---

## Обязательные проверки перед завершением задачи

Запускай из директории проекта:

```bash
bun run lint              # oxlint --type-aware (0 warnings, 0 errors)
bun run format:check      # prettier --check
bun run build             # nest build
bun run test              # vitest run (юнит-тесты *.spec.ts)
bun run test:e2e          # e2e + валидация + генерация OpenAPI
bun run openapi:export    # экспорт openapi.json в NODE_ENV=test
```

- Покрывай новую чистую доменную логику, мапперы и критичные сценарии сфокусированными юнит-тестами рядом с кодом (`*.spec.ts`).
- При добавлении новых роутов проверяй, что `test/app.e2e-spec.ts` успешно собирает OpenAPI-документ.
