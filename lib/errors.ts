// Supabase (PostgREST/Auth) errors are plain objects with a `message`
// string, not `Error` instances — a bare `err instanceof Error` check misses
// them and falls through to a generic fallback, hiding the actual cause
// (e.g. a missing column, an RLS denial, a network failure).
export function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'object' && err !== null && 'message' in err && typeof (err as { message: unknown }).message === 'string') {
    return (err as { message: string }).message;
  }
  return fallback;
}
