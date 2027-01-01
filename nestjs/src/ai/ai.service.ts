import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import {
  chat,
  streamToText,
  toHttpStream,
  toServerSentEventsStream,
  type AnyServerTool,
  type AnyTextAdapter,
  type SchemaInput,
  type StreamChunk,
} from '@tanstack/ai';
import { createOpenRouterText } from '@tanstack/ai-openrouter';
import type { ZodType } from 'zod';
import { DRIZZLE, type Database } from '../db/database.module.js';
import { aiRunLogs } from '../db/schema.js';

export const AI_CONFIG = Symbol('AI_CONFIG');

type OpenRouterModelId = Parameters<typeof createOpenRouterText>[0];

export interface AiConfig {
  openRouterApiKey: string;
  defaultModel: string;
}

export interface GenerateStructuredOptions<TOutput> {
  model?: string;
  threadId?: string;
  systemPrompts?: string[];
  prompt: string;
  tools?: AnyServerTool[];
  outputSchema: SchemaInput & ZodType<TOutput>;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  readonly chat = chat;
  readonly streamToText = streamToText;

  constructor(
    @Inject(AI_CONFIG) private readonly config: AiConfig,
    @Optional() @Inject(DRIZZLE) private readonly db?: Database,
  ) {}

  get defaultModel(): string {
    return this.config.defaultModel;
  }

  createTextAdapter(model?: string): AnyTextAdapter {
    if (!this.config.openRouterApiKey) {
      throw new Error(
        'OPENROUTER_API_KEY is not configured. Set it in your environment to call AI models.',
      );
    }

    const resolvedModel = (model ??
      this.config.defaultModel) as OpenRouterModelId;
    return createOpenRouterText(resolvedModel, this.config.openRouterApiKey);
  }

  async generateStructured<TOutput>(
    options: GenerateStructuredOptions<TOutput>,
  ): Promise<TOutput> {
    const resolvedModel = options.model ?? this.config.defaultModel;
    const threadId = options.threadId ?? randomUUID();
    const promptChars =
      options.prompt.length +
      (options.systemPrompts?.reduce((acc, s) => acc + s.length, 0) ?? 0);
    const toolCount = options.tools?.length ?? 0;
    const startedAt = Date.now();

    this.logger.log({
      event: 'ai.request.started',
      model: resolvedModel,
      threadId,
      promptChars,
      toolCount,
    });

    try {
      const adapter = this.createTextAdapter(resolvedModel);
      const result = await chat<AnyTextAdapter, SchemaInput>({
        adapter,
        threadId,
        systemPrompts: options.systemPrompts,
        messages: [{ role: 'user', content: options.prompt }],
        tools: options.tools,
        outputSchema: options.outputSchema,
      });

      const parsed = options.outputSchema.parse(result);
      const durationMs = Date.now() - startedAt;
      const responseChars = JSON.stringify(parsed).length;

      this.logger.log({
        event: 'ai.request.succeeded',
        model: resolvedModel,
        threadId,
        status: 'succeeded',
        durationMs,
        promptChars,
        responseChars,
        toolCount,
      });

      await this.recordAuditLog({
        threadId,
        model: resolvedModel,
        status: 'succeeded',
        durationMs,
        promptChars,
        responseChars,
        toolCount,
        errorMessage: null,
      });

      return parsed;
    } catch (error) {
      const durationMs = Date.now() - startedAt;
      const errorMessage =
        error instanceof Error ? error.message : String(error);

      this.logger.error({
        event: 'ai.request.failed',
        model: resolvedModel,
        threadId,
        status: 'failed',
        durationMs,
        promptChars,
        toolCount,
        error: errorMessage,
      });

      await this.recordAuditLog({
        threadId,
        model: resolvedModel,
        status: 'failed',
        durationMs,
        promptChars,
        responseChars: null,
        toolCount,
        errorMessage,
      });

      throw error;
    }
  }

  toSseStream(
    stream: AsyncIterable<StreamChunk>,
    abortController?: AbortController,
  ): ReadableStream<Uint8Array> {
    return toServerSentEventsStream(stream, abortController);
  }

  toNdjsonStream(
    stream: AsyncIterable<StreamChunk>,
    abortController?: AbortController,
  ): ReadableStream<Uint8Array> {
    return toHttpStream(stream, abortController);
  }

  private async recordAuditLog(entry: {
    threadId: string;
    model: string;
    status: 'succeeded' | 'failed';
    durationMs: number;
    promptChars: number;
    responseChars: number | null;
    toolCount: number;
    errorMessage: string | null;
  }): Promise<void> {
    if (!this.db) {
      return;
    }

    try {
      await this.db.insert(aiRunLogs).values(entry);
    } catch (logError) {
      this.logger.warn(
        `Failed to persist ai_run_logs entry for threadId=${entry.threadId}: ${
          logError instanceof Error ? logError.message : String(logError)
        }`,
      );
    }
  }
}
