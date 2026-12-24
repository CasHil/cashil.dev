import { z } from 'zod';
import { TITLE } from './issue.ts';

const issues = z.array(z.object({ number: z.number(), title: z.string() }));
const user = z.object({ login: z.string() });

export type Gh = (args: string[]) => string;

function openIssue(gh: Gh, path: string): number | undefined {
  const { login } = user.parse(JSON.parse(gh(['user'])));
  const mine = issues.parse(JSON.parse(gh([`${path}?state=open&creator=${login}&per_page=100`])));
  return mine.find(({ title }) => title === TITLE)?.number;
}

export function saveIssue(gh: Gh, repo: string, body: string | null): void {
  const path = `repos/${repo}/issues`;
  const number = openIssue(gh, path);
  if (number !== undefined) gh(['-X', 'PATCH', `${path}/${number}`, '-f', body === null ? 'state=closed' : `body=${body}`]);
  else if (body !== null) gh([path, '-f', `title=${TITLE}`, '-f', `body=${body}`]);
}
