const FOLDER = 'public/images/highlights';
const RAW = 'https://raw.githubusercontent.com/CasHil/cashil.dev';

export function description(files: string[], before: string, after: string): string {
  const criteria = files.slice(0, 3).map((file, i) => [
    `${i + 1}. **The home page shows ${file}**`,
    `   Given / (${file.endsWith('-dark') ? 'kept, dark' : 'kept'})`,
    '   - When scroll to "Things I work on"',
    '   - And wait 3s',
    `   - Then see picture "${file}.webp"`,
  ].join('\n'));
  const rows = files.map((file) => `| ${[before, after].map((ref) => `![${file}](${RAW}/${ref}/${FOLDER}/${file}.webp)`).join(' | ')} |`);
  return `## Summary

The home page shows my projects as they look now. The pictures come from the newest release of Doubletake and from the live sites.

## Criteria

${criteria.join('\n\n')}

## Evidence

| Before | After |
| --- | --- |
${rows.join('\n')}

## Merge Danger

**Door:** two-way; merging deploys to production

**Blast Radius:** small
`;
}

if (import.meta.main) {
  const [before = '', after = '', ...files] = process.argv.slice(2);
  console.log(description(files, before, after));
}
