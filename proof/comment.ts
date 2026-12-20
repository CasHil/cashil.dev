import fs from 'node:fs';
import { z } from 'zod';

const MARKER = '<!-- pr-proof-clips -->';

const options = z.object({
  phone: z.boolean().optional(),
  dark: z.boolean().optional(),
  nl: z.boolean().optional(),
  en: z.boolean().optional(),
  kept: z.boolean().optional(),
});

const result = z.object({
  n: z.number(),
  title: z.string(),
  path: z.string().nullable(),
  options,
  steps: z.array(z.string()),
  ok: z.boolean(),
  error: z.string().nullable(),
  clip: z.string().nullable(),
});

export type CriterionResult = z.infer<typeof result>;

const results = z.object({
  problems: z.array(z.string()).default([]),
  criteria: z.array(result),
  none: z.string().nullable().default(null),
});

interface Results {
  problems?: string[];
  criteria: CriterionResult[];
  none?: string | null;
}

function given(c: CriterionResult): string {
  const set = Object.entries(c.options).filter(([, on]) => on).map(([name]) => name);
  const page = `Given \`${c.path ?? ''}\`${set.length ? ` (${set.join(', ')})` : ''}`;
  return [page, ...c.steps].join(' · ');
}

function criterion(c: CriterionResult, clipBase: string): string[] {
  const lines = ['', `#### ${c.ok ? '✅' : '❌'} ${c.n}. ${c.title}`];
  if (c.path) lines.push(`<sub>${given(c)}</sub>`);
  if (!c.ok && c.error) lines.push('', `> [!CAUTION]\n> ${c.error}`);
  if (c.clip) lines.push('', `<img src="${clipBase}/${c.clip}" width="${c.options.phone ? 320 : 720}" alt="Clip of criterion ${c.n}: ${c.title}">`);
  return lines;
}

function heading(criteria: CriterionResult[], held: number, { none, problems }: { none: string | null; problems: string[] }): string {
  if (none) return '### No criteria';
  if (criteria.length === 0) return '### ❌ Criteria missing';
  return `### ${held === criteria.length && problems.length === 0 ? '✅' : '❌'} ${held} of ${criteria.length} criteria hold`;
}

export function comment({ problems = [], criteria, none = null }: Results, clipBase: string, preview: string, sha: string): { markdown: string; ok: boolean } {
  const held = criteria.filter((c) => c.ok).length;
  const short = sha.slice(0, 7);
  const lines = [MARKER, heading(criteria, held, { none, problems })];
  lines.push(none ? `${none.replace(/^./, (ch) => ch.toUpperCase())} <sub>(\`${short}\`)</sub>` : `<sub>Played on [the preview](${preview}) at \`${short}\`, each step captioned in the clip.</sub>`);
  for (const p of problems) lines.push('', `> [!CAUTION]\n> ${p}`);
  for (const c of criteria) lines.push(...criterion(c, clipBase));
  return { markdown: lines.join('\n') + '\n', ok: held === criteria.length && problems.length === 0 };
}

if (import.meta.main) {
  const [file = '', clipBase = '', preview = '', sha = ''] = process.argv.slice(2);
  const { markdown, ok } = comment(results.parse(JSON.parse(fs.readFileSync(file, 'utf8'))), clipBase, preview, sha);
  process.stdout.write(markdown);
  process.exit(ok ? 0 : 1);
}
