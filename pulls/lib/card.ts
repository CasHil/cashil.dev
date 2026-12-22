import type { Audience } from './audience.ts';

export type State = 'draft' | 'ready' | 'waiting' | 'failing';

export interface Criterion {
  n?: number | undefined;
  title?: string | undefined;
  ok: boolean;
  error: string | null;
}

export interface Card {
  repo: string;
  number: number;
  sha: string;
  onto: string | null;
  problems: string[];
  criteria: Criterion[];
  state: State;
  audience: Audience;
}
