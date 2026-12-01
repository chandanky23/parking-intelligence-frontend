import "server-only";

export type ApiErrorCode =
  | "invalid_image"
  | "too_large"
  | "rate_limited"
  | "too_fast"
  | "capacity"
  | "ai_unavailable"
  | "ai_busy"
  | "ai_bad_output"
  | "server_error"
  | "not_found"
  | "bad_request"
  | "unauthorized";

export function apiError(code: ApiErrorCode, status: number) {
  return Response.json({ error: { code } }, { status });
}
