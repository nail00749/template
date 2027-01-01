import { describe, expect, it } from 'vitest';
import { itemDetailDtoSchema, toItemDetailDto } from './items.dto.js';
import {
  createItemSchema,
  listItemsQuerySchema,
  updateItemSchema,
} from './items.schemas.js';

describe('items schemas and mappers', () => {
  it('applies pagination defaults and validates filters', () => {
    const query = listItemsQuerySchema.parse({ status: 'active' });
    expect(query).toEqual({ limit: 20, offset: 0, status: 'active' });
  });

  it('validates slug format on createItemSchema', () => {
    expect(() =>
      createItemSchema.parse({ name: 'Test', slug: 'INVALID SLUG!' }),
    ).toThrow();

    const parsed = createItemSchema.parse({
      name: '  Example Item  ',
      slug: 'example-item',
    });
    expect(parsed).toEqual({
      name: 'Example Item',
      slug: 'example-item',
      status: 'draft',
    });
  });

  it('rejects empty patch payloads', () => {
    expect(() => updateItemSchema.parse({})).toThrow();
  });

  it('maps database row to ItemDetailDto without leaking S3 bucket or key', () => {
    const now = new Date('2026-01-01T12:00:00.000Z');
    const dto = toItemDetailDto({
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Example',
      slug: 'example',
      description: 'Desc',
      status: 'active',
      attachmentFileId: '22222222-2222-4222-8222-222222222222',
      searchVector: '',
      createdAt: now,
      updatedAt: now,
      attachmentFile: {
        id: '22222222-2222-4222-8222-222222222222',
        bucket: 'secret-bucket',
        key: 'internal/key.pdf',
        originalName: 'spec.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1024,
        checksumSha256: 'abc123',
        createdAt: now,
      },
    });

    expect(itemDetailDtoSchema.parse(dto)).toEqual(dto);
    expect(dto.attachmentFile).not.toHaveProperty('bucket');
    expect(dto.attachmentFile).not.toHaveProperty('key');
  });
});
