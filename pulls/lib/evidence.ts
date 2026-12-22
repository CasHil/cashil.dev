type CheckState = 'pass' | 'fail' | 'running';

export interface Check {
  name: string;
  state: CheckState;
}

export interface Area {
  area: string;
  added: number;
  removed: number;
}

interface ChangedFile {
  filename: string;
  additions?: number | undefined;
  deletions?: number | undefined;
}

interface WorkflowRun {
  id?: number | undefined;
  workflow_id?: number | undefined;
  name?: string | undefined;
  status: string;
  conclusion: string | null;
}

const MAX_AREAS = 4;
const PASSED = new Set(['success', 'skipped', 'neutral']);

export function areaOf(file: string): string {
  const parts = file.split('/');
  return parts.length > 2 ? `${parts.slice(0, 2).join('/')}/` : (parts.length === 2 ? `${parts[0]}/` : file);
}

export function areasOf(files: ChangedFile[]): Area[] {
  const sums = new Map<string, Area>();
  for (const f of files) {
    const key = areaOf(f.filename);
    const now = sums.get(key) ?? { area: key, added: 0, removed: 0 };
    sums.set(key, { area: key, added: now.added + (f.additions ?? 0), removed: now.removed + (f.deletions ?? 0) });
  }
  const sorted = [...sums.values()].toSorted((a, b) => b.added + b.removed - (a.added + a.removed));
  if (sorted.length <= MAX_AREAS) return sorted;
  const rest = sorted.slice(MAX_AREAS - 1);
  return [...sorted.slice(0, MAX_AREAS - 1), { area: `${rest.length} more`, added: rest.reduce((n, a) => n + a.added, 0), removed: rest.reduce((n, a) => n + a.removed, 0) }];
}

function stateOf(run: WorkflowRun): CheckState {
  if (run.status !== 'completed') return 'running';
  return PASSED.has(run.conclusion ?? '') ? 'pass' : 'fail';
}

export function checksOf(list: WorkflowRun[] | undefined): Check[] {
  const latest = new Map<number, WorkflowRun>();
  for (const run of list ?? []) {
    const seen = latest.get(run.workflow_id ?? 0);
    if (!seen || (run.id ?? 0) > (seen.id ?? 0)) latest.set(run.workflow_id ?? 0, run);
  }
  return [...latest.values()].map((run) => ({ name: run.name ?? 'Check', state: stateOf(run) })).toSorted((a, b) => a.name.localeCompare(b.name));
}
