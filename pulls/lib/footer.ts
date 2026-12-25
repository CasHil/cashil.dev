import { z } from 'zod';
import { withoutFooter } from './card.ts';
import { openPrs, type Api, type Target } from './feed.ts';

const pull = z.object({ body: z.string().nullish() });

async function cleanOne(api: Api, { repo, number }: Target): Promise<boolean> {
  const { body } = pull.parse((await api(repo, `/pulls/${number}`)).data);
  const cleaned = withoutFooter(body);
  if (cleaned === (body ?? '')) return false;
  return (await api(repo, `/pulls/${number}`, { method: 'PATCH', body: JSON.stringify({ body: cleaned }) })).ok;
}

export async function cleanDescriptions(api: Api): Promise<string> {
  const marked = (await openPrs(api)).filter(({ body }) => withoutFooter(body) !== (body ?? ''));
  const cleaned = await Promise.all(marked.map((target) => cleanOne(api, target)));
  return `Removed the tool footer from ${cleaned.filter(Boolean).length} of ${marked.length} description(s).`;
}
