import { Global, Module } from '@nestjs/common';
import { env } from '../config/env.js';
import { AI_CONFIG, AiService, type AiConfig } from './ai.service.js';

@Global()
@Module({
  providers: [
    {
      provide: AI_CONFIG,
      useFactory: (): AiConfig => ({
        openRouterApiKey: env.OPENROUTER_API_KEY,
        defaultModel: env.OPENROUTER_DEFAULT_MODEL,
      }),
    },
    AiService,
  ],
  exports: [AI_CONFIG, AiService],
})
export class AiModule {}
