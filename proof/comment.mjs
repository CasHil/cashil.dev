// Turns results.json from proof/record.mjs into the PR comment: one line per
// criterion with its clip. Minimal on purpose: the clip is the evidence.
//
//   node proof/comment.mjs <results.json> <clip-base-url> <preview-url> <sha>
//
// Prints the Markdown. Exits 1 when a criterion doesn't hold, after printing.
import fs from 'fs';

export const MARKER = '<!-- pr-proof-clips -->';

export function comment({ warnings, criteria }, clipBase, preview, sha) {
  const held = criteria.filter((c) => c.ok).length;
  const lines = [MARKER];
  lines.push(
    criteria.length === 0
      ? `**Criteria** (${sha.slice(0, 7)}): none in the description.`
      : `**Criteria** (${sha.slice(0, 7)} on [the preview](${preview})): ${held} of ${criteria.length} hold.`,
  );
  for (const w of warnings) lines.push('', `> [!WARNING]\n> ${w}`);
  for (const c of criteria) {
    lines.push('', `**${c.n}. ${c.title}** ${c.ok ? '✅' : '❌'}`);
    if (c.path) lines.push(`\`${c.path}\`${c.steps.length ? ': ' + c.steps.join(', then ') : ''}`);
    if (!c.ok && c.error) lines.push(`${c.error}`);
    if (c.clip) lines.push('', `<img src="${clipBase}/${c.clip}" width="${c.options?.phone ? 300 : 560}" alt="Clip of criterion ${c.n}">`);
  }
  return { markdown: lines.join('\n') + '\n', ok: held === criteria.length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [file, clipBase, preview, sha = ''] = process.argv.slice(2);
  const { markdown, ok } = comment(JSON.parse(fs.readFileSync(file, 'utf8')), clipBase, preview, sha);
  process.stdout.write(markdown);
  process.exit(ok ? 0 : 1);
}
