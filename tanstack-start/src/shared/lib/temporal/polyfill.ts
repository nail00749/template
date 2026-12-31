import { Temporal as PolyfillTemporal } from 'temporal-polyfill'

export type TemporalNamespace = typeof PolyfillTemporal
export type PlainDate = PolyfillTemporal.PlainDate
export type Instant = PolyfillTemporal.Instant
export type ZonedDateTime = PolyfillTemporal.ZonedDateTime

/**
 * Returns the native `globalThis.Temporal` when available in the runtime,
 * falling back to `temporal-polyfill` transparently.
 */
export function getTemporal(): TemporalNamespace {
  const native = (globalThis as { Temporal?: TemporalNamespace }).Temporal
  return native ?? PolyfillTemporal
}

/**
 * Installs `temporal-polyfill` onto `globalThis.Temporal` only if missing.
 * Safe to call multiple times in both SSR and browser runtimes.
 */
export function installTemporalPolyfill(): TemporalNamespace {
  const globalTarget = globalThis as { Temporal?: TemporalNamespace }
  if (!globalTarget.Temporal) {
    globalTarget.Temporal = PolyfillTemporal
  }
  return globalTarget.Temporal
}
