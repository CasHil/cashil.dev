export const keyOf = (pr) => `${pr.repo}#${pr.number}`;

export async function inBackground({ pr, body, bringBack }, { post, say, pending }) {
  pending.add(keyOf(pr));
  const result = await post(pr, body).catch(() => ({ ok: false, message: 'No connection. Try again.' }));
  pending.delete(keyOf(pr));
  say(result);
  if (!result.ok) bringBack();
  return result;
}

export function sendAway(setAside, run) {
  const bringBack = setAside();
  void run(bringBack);
  return bringBack;
}
