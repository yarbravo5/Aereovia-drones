/**
 * Extract a user-facing message from an API error.
 *
 * FastAPI errors carry a `detail` string (409 conflicts, validation
 * messages); anything else falls back to the provided default.
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response
    ?.data?.detail;
  if (typeof detail === "string" && detail.trim() !== "") {
    return detail;
  }
  return fallback;
}