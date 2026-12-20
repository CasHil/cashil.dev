import { createHash } from 'node:crypto';

export function stamp(html: string, files: Record<string, string>): string {
  return Object.entries(files).reduce((page, [name, content]) => {
    const version = createHash('sha256').update(content).digest('hex').slice(0, 10);
    return page.replaceAll(`"/${name}"`, `"/${name}?v=${version}"`);
  }, html);
}
