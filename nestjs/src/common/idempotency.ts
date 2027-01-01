import { createHash } from 'node:crypto';

export function normalizeIdempotencyKey(
  rawKey: string | undefined,
): string | null {
  if (!rawKey) {
    return null;
  }
  const trimmed = rawKey.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 255) : null;
}

export function buildDeterministicJobId(
  prefix: string,
  uniqueKey: string,
): string {
  const digest = createHash('sha256')
    .update(`${prefix}:${uniqueKey}`)
    .digest('hex')
    .slice(0, 24);
  return `${prefix}-${digest}`;
}

export function isPgUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const err = error as { code?: unknown; cause?: { code?: unknown } };
  return err.code === '23505' || err.cause?.code === '23505';
}
