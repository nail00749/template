import { createHash } from 'node:crypto';
import { Inject, Injectable, Optional } from '@nestjs/common';

export const S3_CONFIG = Symbol('S3_CONFIG');
export const S3_CLIENT = Symbol('S3_CLIENT');

export interface StorageConfig {
  endpoint?: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export interface UploadObjectOptions {
  contentType?: string;
}

export interface UploadObjectResult {
  bucket: string;
  key: string;
  sizeBytes: number;
  mimeType: string;
  checksumSha256: string;
}

export interface PresignObjectOptions {
  expiresIn?: number;
  method?: 'GET' | 'PUT' | 'DELETE' | 'HEAD';
  contentType?: string;
}

export interface S3ClientLike {
  file(path: string): {
    bytes(): Promise<Uint8Array>;
    stream(): ReadableStream<Uint8Array>;
  };
  write(
    path: string,
    data: string | Uint8Array | ArrayBuffer | Blob,
    options?: { type?: string },
  ): Promise<number>;
  delete(path: string): Promise<void>;
  exists(path: string): Promise<boolean>;
  presign(
    path: string,
    options?: {
      expiresIn?: number;
      method?: 'GET' | 'PUT' | 'DELETE' | 'HEAD';
      type?: string;
    },
  ): string;
}

@Injectable()
export class StorageService {
  private client: S3ClientLike | null;

  constructor(
    @Inject(S3_CONFIG) private readonly config: StorageConfig,
    @Optional() @Inject(S3_CLIENT) client?: S3ClientLike,
  ) {
    this.client = client ?? null;
  }

  get bucket(): string {
    return this.config.bucket;
  }

  private getClient(): S3ClientLike {
    if (this.client) {
      return this.client;
    }

    if (typeof Bun === 'undefined') {
      throw new Error(
        'Bun.S3Client requires the Bun runtime. Start the backend with Bun (e.g. `bun dist/main.js`).',
      );
    }

    this.client = new Bun.S3Client({
      bucket: this.config.bucket,
      region: this.config.region,
      endpoint: this.config.endpoint,
      accessKeyId: this.config.accessKeyId || undefined,
      secretAccessKey: this.config.secretAccessKey || undefined,
    });

    return this.client;
  }

  async upload(
    key: string,
    body: Uint8Array | Buffer | string,
    options?: UploadObjectOptions,
  ): Promise<UploadObjectResult> {
    const bytes =
      typeof body === 'string'
        ? new TextEncoder().encode(body)
        : new Uint8Array(body.buffer, body.byteOffset, body.byteLength);
    const mimeType = options?.contentType ?? 'application/octet-stream';
    const checksumSha256 = createHash('sha256').update(bytes).digest('hex');

    await this.getClient().write(key, bytes, { type: mimeType });

    return {
      bucket: this.config.bucket,
      key,
      sizeBytes: bytes.byteLength,
      mimeType,
      checksumSha256,
    };
  }

  async download(key: string): Promise<Uint8Array> {
    return this.getClient().file(key).bytes();
  }

  downloadStream(key: string): ReadableStream<Uint8Array> {
    return this.getClient().file(key).stream();
  }

  async delete(key: string): Promise<void> {
    await this.getClient().delete(key);
  }

  async exists(key: string): Promise<boolean> {
    return this.getClient().exists(key);
  }

  presign(key: string, options?: PresignObjectOptions): string {
    return this.getClient().presign(key, {
      expiresIn: options?.expiresIn ?? 3600,
      method: options?.method ?? 'GET',
      type: options?.contentType,
    });
  }
}
