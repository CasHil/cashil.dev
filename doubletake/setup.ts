import type { Page } from 'playwright';

interface Setup {
  page: Page;
  origin: string;
  options: { dark?: boolean; locale?: string };
}

export default async function setup({ page, origin, options }: Setup): Promise<void> {
  const settings = {
    theme: options.dark ? 'dark' : 'light',
    lang: options.locale?.startsWith('nl') ? 'nl' : 'en',
  };
  await page.goto(origin);
  await page.evaluate((values) => {
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
  }, settings);
}
