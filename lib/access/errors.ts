import {
  type ApiErrorCode,
  type ApiErrorDetails,
  type ApiErrorResponse,
  type ApiFieldError,
} from "@/lib/contracts";

export const API_ERROR_HTTP_STATUS: Readonly<Record<ApiErrorCode, number>> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  CATEGORY_NOT_SHARED: 403,
  NOT_FOUND: 404,
  VALIDATION_ERROR: 400,
  DEPENDENCY_VIOLATION: 400,
  STALE_REVISION: 409,
  DUPLICATE_SUBMISSION: 409,
  INVALID_STATE_TRANSITION: 409,
  DATA_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
};

export interface HorizonApiErrorOptions {
  readonly retryable?: boolean;
  readonly fieldErrors?: readonly ApiFieldError[];
  readonly details?: ApiErrorDetails;
}

export class HorizonApiError extends Error {
  readonly code: ApiErrorCode;
  readonly httpStatus: number;
  readonly retryable: boolean;
  readonly fieldErrors: readonly ApiFieldError[] | undefined;
  readonly details: ApiErrorDetails | undefined;

  constructor(
    code: ApiErrorCode,
    message: string,
    options: HorizonApiErrorOptions = {},
  ) {
    super(message);
    this.name = "HorizonApiError";
    this.code = code;
    this.httpStatus = API_ERROR_HTTP_STATUS[code];
    this.retryable =
      options.retryable ??
      (code === "DATA_UNAVAILABLE" || code === "STALE_REVISION");
    this.fieldErrors = options.fieldErrors;
    this.details = options.details;
  }

  toResponse(): ApiErrorResponse {
    return {
      ok: false,
      error: {
        code: this.code,
        message: this.message,
        retryable: this.retryable,
        ...(this.fieldErrors && this.fieldErrors.length > 0
          ? { fieldErrors: [...this.fieldErrors] }
          : {}),
        ...(this.details ? { details: { ...this.details } } : {}),
      },
    };
  }
}

export function isHorizonApiError(error: unknown): error is HorizonApiError {
  return error instanceof HorizonApiError;
}

/**
 * Converts any thrown error into a safe API error envelope without ever
 * leaking stack traces, provider keys, or private raw payloads.
 */
export function toSafeApiErrorResponse(error: unknown): {
  readonly httpStatus: number;
  readonly body: ApiErrorResponse;
} {
  if (isHorizonApiError(error)) {
    return {
      httpStatus: error.httpStatus,
      body: error.toResponse(),
    };
  }

  return {
    httpStatus: 500,
    body: {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred.",
        retryable: false,
      },
    },
  };
}
