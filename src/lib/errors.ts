/** A problem the person can fix. The message is shown to them as it is. */
export class UserError extends Error {}

/** Postgres error 23505, which Drizzle wraps in its own error. */
export function isDuplicate(error: unknown) {
  const cause = error instanceof Error ? (error.cause ?? error) : error;
  return (cause as { code?: string } | null)?.code === "23505";
}
