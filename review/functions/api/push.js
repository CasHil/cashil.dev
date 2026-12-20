import { subscription, subscriptionKey } from '../../lib/push.ts';

export async function onRequestGet({ env }) {
  const key = await env.PUSH?.get('vapid:public');
  return key ? Response.json({ key }) : Response.json({ message: 'Notifications are not set up yet.' }, { status: 503 });
}

export async function onRequestPost({ request, env }) {
  const sub = subscription(await request.json().catch(() => null));
  if (!sub || !env.PUSH) return Response.json({ ok: false, message: 'Could not turn on notifications.' }, { status: 400 });
  await env.PUSH.put(await subscriptionKey(sub.endpoint), JSON.stringify(sub));
  return Response.json({ ok: true, message: 'You get a notification when a PR is ready.' });
}
