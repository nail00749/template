import { z } from 'zod';
import { paginationQuerySchema } from '../common/pagination.js';

export const itemStatusSchema = z.enum(['draft', 'active', 'archived']);

export const listItemsQuerySchema = paginationQuerySchema.extend({
  status: itemStatusSchema.optional(),
});

export const createItemSchema = z.object({
  name: z.string().trim().min(1).max(200),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'Slug must contain lowercase letters, numbers, and hyphens only',
    ),
  description: z.string().trim().max(2000).nullish(),
  status: itemStatusSchema.default('draft'),
});

export const updateItemSchema = createItemSchema
  .extend({
    status: itemStatusSchema,
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export type ItemStatus = z.infer<typeof itemStatusSchema>;
export type ListItemsQueryDto = z.infer<typeof listItemsQuerySchema>;
export type CreateItemDto = z.infer<typeof createItemSchema>;
export type UpdateItemDto = z.infer<typeof updateItemSchema>;
