import { describe, expect, it, vi } from 'vitest';
import {
  StorageService,
  type S3ClientLike,
  type StorageConfig,
} from './storage.service.js';

describe('StorageService', () => {
  const config: StorageConfig = {
    endpoint: 'http://localhost:9000',
    region: 'us-east-1',
    bucket: 'app-files',
    accessKeyId: 'test-key',
    secretAccessKey: 'test-secret',
  };

  function createMockClient(): S3ClientLike {
    const store = new Map<string, Uint8Array>();
    return {
      file: vi.fn((path: string) => ({
        bytes: vi.fn(async () => store.get(path) ?? new Uint8Array()),
        stream: vi.fn(
          () =>
            new ReadableStream<Uint8Array>({
              start(controller) {
                const data = store.get(path);
                if (data) {
                  controller.enqueue(data);
                }
                controller.close();
              },
            }),
        ),
      })),
      write: vi.fn(async (path: string, data: Uint8Array) => {
        store.set(path, data);
        return data.byteLength;
      }),
      delete: vi.fn(async (path: string) => {
        store.delete(path);
      }),
      exists: vi.fn(async (path: string) => store.has(path)),
      presign: vi.fn(
        (path: string, options?: { method?: string }) =>
          `http://localhost:9000/app-files/${path}?method=${options?.method ?? 'GET'}`,
      ),
    };
  }

  it('uploads bytes, computes sha256, downloads, checks existence, and deletes', async () => {
    const client = createMockClient();
    const service = new StorageService(config, client);

    const result = await service.upload('items/test.txt', 'hello world', {
      contentType: 'text/plain',
    });

    expect(result).toEqual({
      bucket: 'app-files',
      key: 'items/test.txt',
      sizeBytes: 11,
      mimeType: 'text/plain',
      checksumSha256:
        'b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9',
    });
    expect(await service.exists('items/test.txt')).toBe(true);
    expect(
      new TextDecoder().decode(await service.download('items/test.txt')),
    ).toBe('hello world');

    await service.delete('items/test.txt');
    expect(await service.exists('items/test.txt')).toBe(false);
  });

  it('creates presigned URLs with defaults and overrides', () => {
    const client = createMockClient();
    const service = new StorageService(config, client);

    expect(service.presign('items/a.pdf')).toBe(
      'http://localhost:9000/app-files/items/a.pdf?method=GET',
    );
    expect(
      service.presign('items/a.pdf', {
        method: 'PUT',
        expiresIn: 600,
        contentType: 'application/pdf',
      }),
    ).toBe('http://localhost:9000/app-files/items/a.pdf?method=PUT');
  });
});
