/**
 * Extract a user-facing message from an API error.
 *
 * FastAPI errors carry a `detail` string (409 conflicts, validation
 * messages); plain Errors keep their own message (e.g. the seed-missing
 * locations hint from the inventory service); anything else (Axios
 * network/timeout errors without a response) falls back to the
 * provided default.
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response
    ?.data?.detail;
  if (typeof detail === "string" && detail.trim() !== "") {
    return detail;
  }
  const isAxios = (error as { isAxiosError?: boolean })?.isAxiosError === true;
  if (!isAxios && error instanceof Error && error.message.trim() !== "") {
    return error.message;
  }
  return fallback;
}