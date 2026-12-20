export interface PrRef {
  repo: string;
  number: number;
}

export interface Outcome {
  ok: boolean;
  message: string;
}

interface Sending<Body> {
  pr: PrRef;
  body: Body;
  bringBack: () => void;
}

interface Channel<Body> {
  post: (pr: PrRef, body: Body) => Promise<Outcome>;
  say: (result: Outcome) => void;
  pending: Set<string>;
}

export const keyOf = (pr: PrRef): string => `${pr.repo}#${pr.number}`;

export async function inBackground<Body>({ pr, body, bringBack }: Sending<Body>, { post, say, pending }: Channel<Body>): Promise<Outcome> {
  pending.add(keyOf(pr));
  const result = await post(pr, body).catch(() => ({ ok: false, message: 'No connection. Try again.' }));
  pending.delete(keyOf(pr));
  say(result);
  if (!result.ok) bringBack();
  return result;
}

export function sendAway(setAside: () => () => void, run: (bringBack: () => void) => Promise<unknown>): () => void {
  const bringBack = setAside();
  void run(bringBack);
  return bringBack;
}
