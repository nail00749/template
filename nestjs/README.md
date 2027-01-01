# NestJS 12 Backend Template

Universal backend template built with **NestJS 12**, **Fastify**, **Bun**, **Drizzle ORM (PostgreSQL)**, **Zod v4 (Standard Schema)**, **OpenAPI/Swagger**, **BullMQ (Redis)**, **Bun S3**, and **TanStack AI (OpenRouter)**.

Engineering rules and architecture contracts live in [`AGENTS.md`](./AGENTS.md).

## Stack

- **HTTP & Runtime**: NestJS 12 + `@nestjs/platform-fastify`, `@fastify/helmet`, `@fastify/multipart`, CORS, structured logging with `x-request-id` and header redaction, running on **Bun**.
- **Config**: Strict Zod v4 env validation in `src/config/env.ts` (`.env.example`).
- **Validation & OpenAPI**: Native NestJS 12 `StandardSchemaValidationPipe` + `@Body({ schema })` / `@Query({ schema })` + `@nestjs/swagger` `standardSchema` + offline `openapi:export` for Orval/client generation.
- **Lists & Search**: Standard `{ items, total, limit, offset }` pagination (`src/common/pagination.ts`) and PostgreSQL `tsvector` + GIN full-text search (`src/common/search.ts`).
- **Database**: Drizzle ORM + PostgreSQL (`src/db/`), migrations via `drizzle-kit`.
- **Object Storage**: Global `StorageModule` wrapping `Bun.S3Client` (`src/storage/`).
- **Background Jobs**: BullMQ + Redis with `Idempotency-Key` + deterministic `jobId` deduplication (`src/queue/`).
- **AI**: Global `AiModule` wrapping `@tanstack/ai` + `@tanstack/ai-openrouter` with structured logging and `ai_run_logs` audit table (`src/ai/`).
- **Observability**: `HealthModule` (`GET /health`, `GET /health/ready`), `DatabaseExceptionFilter`, global `ThrottlerGuard`.
- **Reference CRUD Module**: `src/items/` demonstrates CRUD, pagination, FTS, DTO mappers, and multipart S3 upload.

## Quick Start

```bash
cp .env.example .env
bun install
bun run db:generate
bun run db:migrate
bun run db:seed
bun run dev
```

Swagger UI: `http://localhost:3001/api/docs`  
OpenAPI JSON: `http://localhost:3001/api/docs-json`

## Scripts

```bash
bun run dev             # NestJS watch mode
bun run build           # Compile TypeScript to dist/
bun run start:bun       # Run compiled app on Bun (required for Bun.S3Client)
bun run lint            # oxlint --type-aware
bun run format          # prettier --write
bun run format:check    # prettier --check
bun run test            # Vitest unit tests
bun run test:e2e        # Vitest E2E + OpenAPI smoke tests
bun run openapi:export  # Build and export openapi.json in NODE_ENV=test
bun run db:generate     # Generate Drizzle SQL migrations
bun run db:migrate      # Apply Drizzle migrations
bun run db:seed         # Run seed script
```
