type AnyFn = (...args: never[]) => unknown

interface IsomorphicFn {
  (...args: never[]): unknown
  server: (fn: AnyFn) => IsomorphicFn
  client: (fn: AnyFn) => IsomorphicFn
}

export function createIsomorphicFn(): IsomorphicFn {
  let clientImpl: AnyFn | undefined
  let serverImpl: AnyFn | undefined

  const fn = ((...args: never[]) => {
    if (clientImpl) {
      return clientImpl(...args)
    }
    return serverImpl?.(...args)
  }) as IsomorphicFn

  fn.server = (impl: AnyFn) => {
    serverImpl = impl
    return fn
  }

  fn.client = (impl: AnyFn) => {
    clientImpl = impl
    return fn
  }

  return fn
}

export function createServerFn(_options?: unknown) {
  const builder = {
    validator(_validator: unknown) {
      return builder
    },
    inputValidator(_validator: unknown) {
      return builder
    },
    middleware(_middleware: unknown) {
      return builder
    },
    handler(_fn: AnyFn) {
      return async () => undefined
    },
  }

  return builder
}

export function getCookie(_name: string): string | undefined {
  return undefined
}

export function setCookie(_name: string, _value: string, _options?: unknown): void {}

export function getRequestProtocol(): string {
  return 'http'
}
