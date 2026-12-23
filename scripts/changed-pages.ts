import { existsSync, globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PAGE = '**/*.html';
const MOST = 20;

const read = (root: string, file: string): string => (existsSync(join(root, file)) ? readFileSync(join(root, file), 'utf8') : '');

const words = (html: string): string => html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const routeOf = (file: string): string => `/${file.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '')}`;

export function changedPages(before: string, after: string): string[] {
  const files = [...new Set([before, after].flatMap((root) => globSync(PAGE, { cwd: root })))].map((file) => file.replaceAll('\\', '/')).toSorted();
  const changed = files.map((file) => ({ file, sides: [read(before, file), read(after, file)] as const })).filter(({ sides: [old, now] }) => old !== now);
  const reworded = changed.filter(({ sides: [old, now] }) => words(old) !== words(now));
  return [...reworded, ...changed.filter((page) => !reworded.includes(page))].map(({ file }) => routeOf(file));
}

if (import.meta.main) {
  const [before = '', after = ''] = process.argv.slice(2);
  console.log(JSON.stringify(changedPages(before, after).filter((route) => /^[A-Za-z0-9/._-]+$/.test(route)).slice(0, MOST)));
}
