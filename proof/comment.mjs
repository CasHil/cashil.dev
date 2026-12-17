import fs from 'fs';

const MARKER = '<!-- pr-proof-clips -->';
const CLIP_WIDTH = { phone: 320, desktop: 720 };

function given(c) {
  const options = Object.keys(c.options ?? {}).filter((k) => c.options[k]);
  const page = `Given \`${c.path}\`${options.length ? ` (${options.join(', ')})` : ''}`;
  return [page, ...c.steps].join(' · ');
}

function criterion(c, clipBase) {
  const lines = ['', `#### ${c.ok ? '✅' : '❌'} ${c.n}. ${c.title}`];
  if (c.path) lines.push(`<sub>${given(c)}</sub>`);
  if (!c.ok && c.error) lines.push('', `> [!CAUTION]\n> ${c.error}`);
  const width = c.options?.phone ? CLIP_WIDTH.phone : CLIP_WIDTH.desktop;
  if (c.clip) lines.push('', `<img src="${clipBase}/${c.clip}" width="${width}" alt="Clip of criterion ${c.n}: ${c.title}">`);
  return lines;
}

function heading(criteria, held, { none, problems }) {
  if (none) return '### No criteria';
  if (criteria.length === 0) return '### ❌ Criteria missing';
  return `### ${held === criteria.length && problems.length === 0 ? '✅' : '❌'} ${held} of ${criteria.length} criteria hold`;
}

export function comment({ problems = [], criteria, none = null }, clipBase, preview, sha) {
  const held = criteria.filter((c) => c.ok).length;
  const short = sha.slice(0, 7);
  const lines = [MARKER, heading(criteria, held, { none, problems })];
  lines.push(none ? `${String(none)} <sub>(\`${short}\`)</sub>` : `<sub>Played on [the preview](${preview}) at \`${short}\`, each step captioned in the clip.</sub>`);
  for (const p of problems) lines.push('', `> [!CAUTION]\n> ${p}`);
  for (const c of criteria) lines.push(...criterion(c, clipBase));
  return { markdown: lines.join('\n') + '\n', ok: held === criteria.length && problems.length === 0 };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [file, clipBase, preview, sha = ''] = process.argv.slice(2);
  const { markdown, ok } = comment(JSON.parse(fs.readFileSync(file, 'utf8')), clipBase, preview, sha);
  process.stdout.write(markdown);
  process.exit(ok ? 0 : 1);
}
