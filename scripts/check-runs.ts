export function latestRuns<T extends { id: number; name: string }>(runs: T[]): T[] {
  const newest = new Map<string, T>();
  for (const run of runs) if ((newest.get(run.name)?.id ?? -1) < run.id) newest.set(run.name, run);
  return [...newest.values()];
}
