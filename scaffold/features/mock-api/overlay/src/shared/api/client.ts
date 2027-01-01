import { Effect } from "effect";
import type { HttpClient } from "effect/http";
import { runEffect } from "@/shared/lib/effect";
import { ApiError, isAbortError, isApiError, parseDates } from "./errors";
import { executeApiRequest, type ApiRequestConfig, type ApiRequestOptions } from "./http-utils";
import { handleMockRequest } from "./mock-handlers";
import type { ApiResponseType, UploadProgressEvent } from "./upload-xhr";

export { ApiError, isAbortError, isApiError, parseDates };
export type { ApiRequestConfig, ApiRequestOptions, ApiResponseType, UploadProgressEvent };

export function customInstanceEffect<T>(
  config: ApiRequestConfig,
  options?: ApiRequestOptions,
): Effect.Effect<T, ApiError | DOMException, HttpClient.HttpClient> {
  return Effect.gen(function* () {
    const mockResult = yield* Effect.promise(() => handleMockRequest<T>(config));
    if (mockResult.handled) {
      return mockResult.data;
    }

    return yield* executeApiRequest<T>(config, options);
  });
}

export const customInstance = async <T>(
  config: ApiRequestConfig,
  options?: ApiRequestOptions,
): Promise<T> => {
  const signal = options?.signal ?? config.signal;
  return runEffect(customInstanceEffect<T>(config, options), { signal });
};

export type ErrorType<T> = ApiError<T>;

export type BodyType<T> = T;
