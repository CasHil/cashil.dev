const APP_FILES = ['/', '/app.js', '/style.css'];

type Fetcher = (file: string, init: RequestInit) => Promise<Response>;

export async function buildId(fetcher: Fetcher, files = APP_FILES): Promise<string> {
  const texts = await Promise.all(files.map(async (file) => {
    const response = await fetcher(file, { cache: 'no-store' });
    if (!response.ok || response.redirected) throw new Error(`${file} answered ${response.status}`);
    return response.text();
  }));
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texts.join('\n')));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function isNewBuild(running: string | null, live: string | null): boolean {
  return Boolean(running && live && running !== live);
}
