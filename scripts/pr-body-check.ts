import { readFileSync } from 'node:fs';
import { bodyProblems, SITE_REPO, SUMMARY_WORDS, summaryWords } from './pr-body.ts';

const [file = '-'] = process.argv.slice(2);
const body = readFileSync(file === '-' ? 0 : file, 'utf8');
const problems = bodyProblems(body, process.env['GITHUB_REPOSITORY'] ?? SITE_REPO);
for (const problem of problems) console.error(`- ${problem}`);
if (problems.length) {
  console.error(`The PR description breaks ${problems.length} rule(s). Edit the description to fix them; this check runs again on every edit.`);
  process.exit(1);
}
console.log(`PR description OK (summary ${summaryWords(body)} of ${SUMMARY_WORDS} words).`);
