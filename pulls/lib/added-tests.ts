export interface TestRules {
  files: RegExp;
  modules?: RegExp;
  site: boolean;
}

export const TEST_RULES: Partial<Record<string, TestRules>> = {
  'CasHil/blog': { files: /^test\/([\w-]+\/)*[\w-]+\.test\.ts$/, site: true },
  'CasHil/informatica': { files: /^test\/([\w-]+\/)*[\w-]+\.test\.(ts|mts|mjs)$/, site: true },
  'CasHil/olaf-rs': { files: /^rust\/(olaf|cli)\/tests\/\w+\.rs$/, modules: /^rust\/(olaf|cli)\/src\/([\w-]+\/)*\w+\.rs$/, site: false },
};

export interface FileChange {
  filename: string;
  status?: string | undefined;
  deletions?: number | undefined;
}

export interface Sides {
  before: string | null;
  after: string | null;
}

const IMPORT = /^import .+ from '[^']+';?$/;
const STOPS_OR_SKIPS = /process\.(exit|kill|abort|reallyExit)|\.only\b|\bonly:|rustfmt::skip|rustfmt_skip/;
const TEST_MODULE = '\n#[cfg(test)]\nmod tests {\n';
const MODULE_END = '\n}\n';

interface Split {
  imports: string[];
  rest: string;
}

function split(text: string): Split {
  const lines = text.split('\n');
  return { imports: lines.filter((line) => IMPORT.test(line)), rest: lines.filter((line) => !IMPORT.test(line)).join('\n') };
}

function growsAtTheEnd(before: string, after: string): boolean {
  if (!before.endsWith('\n')) return false;
  const [old, now] = [split(before), split(after)];
  return now.rest.startsWith(old.rest) && old.imports.every((line) => now.imports.includes(line)) && !STOPS_OR_SKIPS.test(now.rest.slice(old.rest.length));
}

function endsInTestModule(text: string): boolean {
  const start = text.lastIndexOf(TEST_MODULE);
  if (start < 0 || !text.endsWith(MODULE_END)) return false;
  return !/^\S/m.test(text.slice(start + TEST_MODULE.length, -MODULE_END.length));
}

function testModuleGrows(before: string, after: string): boolean {
  const kept = before.slice(0, 1 - MODULE_END.length);
  return endsInTestModule(before) && endsInTestModule(after) && after.startsWith(kept) && !STOPS_OR_SKIPS.test(after.slice(kept.length));
}

function testFileGrows(status: string | undefined, before: string | null, after: string): boolean {
  if (status === 'added') return !STOPS_OR_SKIPS.test(after);
  return status === 'modified' && before !== null && growsAtTheEnd(before, after);
}

export function onlyAddsTests(rules: TestRules, { filename, status, deletions }: FileChange, { before, after }: Sides): boolean {
  if (deletions !== 0 || !after) return false;
  if (rules.files.test(filename)) return testFileGrows(status, before, after);
  if (!rules.modules?.test(filename)) return false;
  return status === 'modified' && before !== null && testModuleGrows(before, after);
}
