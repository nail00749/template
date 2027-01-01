import { describe, expect, it } from 'vitest';
import { AiService } from './ai.service.js';

describe('AiService', () => {
  it('exposes configured defaultModel', () => {
    const service = new AiService({
      openRouterApiKey: '',
      defaultModel: 'deepseek/deepseek-v4.1-flash-1214',
    });

    expect(service.defaultModel).toBe('deepseek/deepseek-v4.1-flash-1214');
  });

  it('throws a clear error when OPENROUTER_API_KEY is missing', () => {
    const service = new AiService({
      openRouterApiKey: '',
      defaultModel: 'deepseek/deepseek-v4.1-flash-1214',
    });

    expect(() => service.createTextAdapter()).toThrow(
      'OPENROUTER_API_KEY is not configured',
    );
  });
});
