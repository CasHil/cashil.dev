export function reasonFor(error: unknown): string {
  const status = /\(HTTP (\d{3})\)/.exec(String(error))?.[1];
  if (status !== undefined) return `GitHub answered ${status}`;
  return error instanceof Error ? error.name : 'unknown';
}
