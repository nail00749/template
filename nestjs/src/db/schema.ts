import { relations, sql, type SQL } from 'drizzle-orm';
import {
  bigint,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const tsvector = customType<{ data: string }>({
  dataType() {
    return 'tsvector';
  },
});

export const itemStatusEnum = pgEnum('item_status', [
  'draft',
  'active',
  'archived',
]);

export const aiRunStatusEnum = pgEnum('ai_run_status', ['succeeded', 'failed']);

export const backgroundJobStatusEnum = pgEnum('background_job_status', [
  'pending',
  'running',
  'completed',
  'failed',
]);

export const files = pgTable(
  'files',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    bucket: text('bucket').notNull(),
    key: text('key').notNull(),
    originalName: text('original_name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
    checksumSha256: text('checksum_sha256'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex('files_bucket_key_uidx').on(table.bucket, table.key)],
);

export const items = pgTable(
  'items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description'),
    status: itemStatusEnum('status').default('draft').notNull(),
    attachmentFileId: uuid('attachment_file_id').references(() => files.id, {
      onDelete: 'set null',
    }),
    searchVector: tsvector('search_vector').generatedAlwaysAs(
      (): SQL =>
        sql`setweight(to_tsvector('russian', coalesce(${items.name}, '')), 'A') || setweight(to_tsvector('simple', coalesce(${items.slug}, '')), 'A') || setweight(to_tsvector('russian', coalesce(${items.description}, '')), 'B')`,
    ),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('items_status_idx').on(table.status),
    index('items_search_vector_idx').using('gin', table.searchVector),
  ],
);

export const backgroundJobs = pgTable(
  'background_jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    type: text('type').notNull(),
    status: backgroundJobStatusEnum('status').default('pending').notNull(),
    idempotencyKey: text('idempotency_key'),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    result: jsonb('result').$type<Record<string, unknown> | null>(),
    attempts: integer('attempts').default(0).notNull(),
    errorMessage: text('error_message'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('background_jobs_idempotency_key_uidx').on(
      table.idempotencyKey,
    ),
    index('background_jobs_status_idx').on(table.status),
    index('background_jobs_type_idx').on(table.type),
  ],
);

export const aiRunLogs = pgTable(
  'ai_run_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    threadId: text('thread_id').notNull(),
    model: text('model').notNull(),
    status: aiRunStatusEnum('status').notNull(),
    durationMs: integer('duration_ms').notNull(),
    promptChars: integer('prompt_chars').notNull(),
    responseChars: integer('response_chars'),
    toolCount: integer('tool_count').default(0).notNull(),
    errorMessage: text('error_message'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('ai_run_logs_thread_id_idx').on(table.threadId),
    index('ai_run_logs_status_idx').on(table.status),
    index('ai_run_logs_created_at_idx').on(table.createdAt),
  ],
);

export const itemsRelations = relations(items, ({ one }) => ({
  attachmentFile: one(files, {
    fields: [items.attachmentFileId],
    references: [files.id],
  }),
}));
