import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import type { UploadedFileInput } from '../common/multipart.js';
import { buildFtsMatch, buildFtsRank } from '../common/search.js';
import { DRIZZLE, type Database } from '../db/database.module.js';
import { files, items } from '../db/schema.js';
import { StorageService } from '../storage/storage.service.js';
import {
  toItemDetailDto,
  toItemDto,
  type ItemDetailDto,
  type ItemDto,
  type PaginatedItemsDto,
} from './items.dto.js';
import type {
  CreateItemDto,
  ListItemsQueryDto,
  UpdateItemDto,
} from './items.schemas.js';

@Injectable()
export class ItemsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly storageService: StorageService,
  ) {}

  async findAll(query: ListItemsQueryDto): Promise<PaginatedItemsDto> {
    const conditions = [];

    if (query.status) {
      conditions.push(eq(items.status, query.status));
    }
    if (query.search) {
      conditions.push(buildFtsMatch(items.searchVector, query.search));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const orderBy = query.search
      ? [desc(buildFtsRank(items.searchVector, query.search)), asc(items.name)]
      : [asc(items.name)];

    const [rows, countResult] = await Promise.all([
      this.db.query.items.findMany({
        where: whereClause,
        orderBy,
        limit: query.limit,
        offset: query.offset,
        with: {
          attachmentFile: true,
        },
      }),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(items)
        .where(whereClause),
    ]);

    return {
      items: rows.map(toItemDetailDto),
      total: countResult[0]?.count ?? 0,
      limit: query.limit,
      offset: query.offset,
    };
  }

  async findById(id: string): Promise<ItemDetailDto> {
    const item = await this.db.query.items.findFirst({
      where: eq(items.id, id),
      with: {
        attachmentFile: true,
      },
    });

    if (!item) {
      throw new NotFoundException(`Item "${id}" not found`);
    }

    return toItemDetailDto(item);
  }

  async create(dto: CreateItemDto): Promise<ItemDto> {
    const existing = await this.db.query.items.findFirst({
      where: eq(items.slug, dto.slug),
    });

    if (existing) {
      throw new ConflictException(
        `Item with slug "${dto.slug}" already exists`,
      );
    }

    const [created] = await this.db
      .insert(items)
      .values({
        name: dto.name,
        slug: dto.slug,
        description: dto.description ?? null,
        status: dto.status,
      })
      .returning();

    return toItemDto(created);
  }

  async update(id: string, dto: UpdateItemDto): Promise<ItemDto> {
    await this.findById(id);

    if (dto.slug !== undefined) {
      const existing = await this.db.query.items.findFirst({
        where: eq(items.slug, dto.slug),
      });
      if (existing && existing.id !== id) {
        throw new ConflictException(
          `Item with slug "${dto.slug}" already exists`,
        );
      }
    }

    const [updated] = await this.db
      .update(items)
      .set({
        ...dto,
        updatedAt: new Date(),
      })
      .where(eq(items.id, id))
      .returning();

    return toItemDto(updated);
  }

  async uploadAttachment(
    id: string,
    file: UploadedFileInput,
  ): Promise<ItemDetailDto> {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    const existing = await this.db.query.items.findFirst({
      where: eq(items.id, id),
      with: { attachmentFile: true },
    });

    if (!existing) {
      throw new NotFoundException(`Item "${id}" not found`);
    }

    const ext = extname(file.originalname).toLowerCase();
    const key = `items/${id}/${randomUUID()}${ext}`;
    const uploaded = await this.storageService.upload(key, file.buffer, {
      contentType: file.mimetype,
    });

    const previousFile = existing.attachmentFile;

    await this.db.transaction(async (tx) => {
      const [fileRecord] = await tx
        .insert(files)
        .values({
          bucket: uploaded.bucket,
          key: uploaded.key,
          originalName: file.originalname,
          mimeType: uploaded.mimeType,
          sizeBytes: uploaded.sizeBytes,
          checksumSha256: uploaded.checksumSha256,
        })
        .returning();

      await tx
        .update(items)
        .set({
          attachmentFileId: fileRecord.id,
          updatedAt: new Date(),
        })
        .where(eq(items.id, id));

      if (previousFile) {
        await tx.delete(files).where(eq(files.id, previousFile.id));
      }
    });

    if (previousFile) {
      await this.storageService.delete(previousFile.key);
    }

    return this.findById(id);
  }

  async remove(id: string): Promise<ItemDto> {
    const [deleted] = await this.db
      .delete(items)
      .where(eq(items.id, id))
      .returning();

    if (!deleted) {
      throw new NotFoundException(`Item "${id}" not found`);
    }

    return toItemDto(deleted);
  }
}
