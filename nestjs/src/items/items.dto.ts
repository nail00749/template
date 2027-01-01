import { z } from 'zod';
import { paginatedDtoSchema } from '../common/pagination.js';
import type { files, items } from '../db/schema.js';
import { itemStatusSchema } from './items.schemas.js';

export const fileDtoSchema = z.object({
  id: z.uuid(),
  originalName: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number().int(),
  checksumSha256: z.string().nullable(),
  createdAt: z.iso.datetime(),
});

export const itemDtoSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  status: itemStatusSchema,
  attachmentFileId: z.uuid().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const itemDetailDtoSchema = itemDtoSchema.extend({
  attachmentFile: fileDtoSchema.nullable(),
});

export const paginatedItemsDtoSchema = paginatedDtoSchema(itemDetailDtoSchema);

export type FileDto = z.infer<typeof fileDtoSchema>;
export type ItemDto = z.infer<typeof itemDtoSchema>;
export type ItemDetailDto = z.infer<typeof itemDetailDtoSchema>;
export type PaginatedItemsDto = z.infer<typeof paginatedItemsDtoSchema>;

type FileRow = typeof files.$inferSelect;
type ItemRow = typeof items.$inferSelect;

export function toFileDto(file: FileRow): FileDto {
  return {
    id: file.id,
    originalName: file.originalName,
    mimeType: file.mimeType,
    sizeBytes: file.sizeBytes,
    checksumSha256: file.checksumSha256,
    createdAt: file.createdAt.toISOString(),
  };
}

export function toItemDto(row: ItemRow): ItemDto {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    status: row.status,
    attachmentFileId: row.attachmentFileId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toItemDetailDto(
  row: ItemRow & { attachmentFile: FileRow | null },
): ItemDetailDto {
  return {
    ...toItemDto(row),
    attachmentFile: row.attachmentFile ? toFileDto(row.attachmentFile) : null,
  };
}
