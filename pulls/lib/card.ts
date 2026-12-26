import { createHash } from 'node:crypto';
import type { Audience } from './audience.ts';

const ADDED_BY_TOOL = /^(🤖 )?_?Generated (with|by) \[Claude Code\]\(|^https:\/\/claude\.ai\/code\//;

export function withoutFooter(text: string | null | undefined): string {
  const lines = (text ?? '').split('\n').map((line) => line.trim());
  const last = lines.findLastIndex((line) => line !== '' && !ADDED_BY_TOOL.test(line));
  if (!lines.slice(last + 1).some((line) => ADDED_BY_TOOL.test(line))) return text ?? '';
  const end = lines[last] === '---' ? last : last + 1;
  return (text ?? '').split('\n').slice(0, end).join('\n').trimEnd();
}

export const digest = (text: string | null | undefined): string => createHash('sha256').update(withoutFooter(text).replaceAll('\r', '')).digest('hex').slice(0, 12);

export const readAgainst = (onto: string | null, description: string): string => (onto ? `${onto}\n${description}` : description);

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
  branch?: string;
  problems: string[];
  criteria: Criterion[];
  state: State;
  audience: Audience;
}
