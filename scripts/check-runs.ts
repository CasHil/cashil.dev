interface Run {
  id: number;
  name: string;
  conclusion: string | null;
}

export function latestRuns<T extends Run>(runs: T[]): T[] {
  const newest = new Map<string, T>();
  const ran = (run: T): number => Number(run.conclusion !== 'skipped');
  for (const run of runs.toSorted((a, b) => ran(a) - ran(b) || a.id - b.id)) newest.set(run.name, run);
  return [...newest.values()];
}
