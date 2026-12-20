import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'vite';
import { stamp } from './lib/stamp.ts';

const site = join(import.meta.dirname, 'site');
const out = join(import.meta.dirname, 'public');
const CODE = /\.(ts|js)$|tsconfig\.json$|\/worker$/;

async function bundle(entry: string, file: string, format: 'es' | 'iife'): Promise<void> {
  await build({
    configFile: false,
    root: site,
    logLevel: 'warn',
    publicDir: false,
    build: {
      outDir: out,
      emptyOutDir: false,
      lib: { entry: join(site, entry), name: 'review', formats: [format], fileName: () => file },
    },
  });
}

rmSync(out, { recursive: true, force: true });
cpSync(site, out, { recursive: true, filter: (path) => !CODE.test(path) });
await bundle('app.ts', 'app.js', 'es');
await bundle('worker/sw.ts', 'sw.js', 'iife');
const read = (file: string): string => readFileSync(join(out, file), 'utf8');
writeFileSync(join(out, 'index.html'), stamp(read('index.html'), { 'app.js': read('app.js'), 'style.css': read('style.css') }));
console.log(`Built the review site into ${out}.`);
