import type { AccessEnv } from './gate.ts';

interface PushStore {
  get: (key: string) => Promise<string | null>;
  put: (key: string, value: string) => Promise<void>;
  delete: (key: string) => Promise<void>;
}

interface Env extends AccessEnv {
  GITHUB_TOKEN?: string;
  PUSH?: PushStore;
}

export interface Context {
  request: Request;
  env: Env;
  params: Record<string, string | string[] | undefined>;
  next: () => Promise<Response>;
}
