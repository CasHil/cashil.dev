import { createHash } from 'node:crypto';
import type { Audience } from './audience.ts';

export const digest = (text: string | null | undefined): string => createHash('sha256').update((text ?? '').replaceAll('\r', '')).digest('hex').slice(0, 12);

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
  title: string;
  files: string[];
  description: string;
  sha: string;
  onto: string | null;
  problems: string[];
  criteria: Criterion[];
  state: State;
  audience: Audience;
}
