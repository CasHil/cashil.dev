import { z } from 'zod';
import type { Account, Fetcher } from './kv.ts';

const API = 'https://api.cloudflare.com/client/v4/accounts';
const TIMEOUT_MS = 20_000;

const project = z.object({
  result: z.object({
    canonical_deployment: z.object({ id: z.string(), deployment_trigger: z.object({ metadata: z.object({ commit_hash: z.string() }) }) }),
  }),
});

export interface Version {
  id: string;
  commit: string;
}

export interface Versions {
  live: (site: string) => Promise<Version>;
  show: (site: string, id: string) => Promise<void>;
}

export function versionsAt({ account, token }: Account, fetcher: Fetcher = fetch): Versions {
  const call = async (path: string, method: 'GET' | 'POST'): Promise<Response> => {
    const response = await fetcher(`${API}/${account}/pages/projects/${path}`, { method, headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`Cloudflare Pages answered ${response.status} to ${method} ${path}. The token needs Account · Cloudflare Pages · Edit.`);
    return response;
  };
  return {
    live: async (site) => {
      const { id, deployment_trigger: { metadata } } = project.parse(await (await call(site, 'GET')).json()).result.canonical_deployment;
      return { id, commit: metadata.commit_hash };
    },
    show: async (site, id) => {
      await call(`${site}/deployments/${id}/rollback`, 'POST');
    },
  };
}
