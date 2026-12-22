import { z } from 'zod';
import { prLinks, type Outcome } from './result.ts';

interface Price {
  input: number;
  output: number;
  cached: number;
}

const PRICES: Record<string, Price> = {
  'gemini-3.8-flash': { input: 1.5, output: 7.5, cached: 0.15 },
  'gemini-3.6-flash': { input: 0.75, output: 3.75, cached: 0.075 },
  'gemini-3.5-flash-lite': { input: 0.3, output: 2.5, cached: 0.03 },
  'gemini-3.1-flash-lite': { input: 0.25, output: 1.5, cached: 0.025 },
  'gemini-3.1-pro-preview': { input: 2, output: 12, cached: 0.2 },
};

const UNKNOWN_MODEL: Price = { input: 4, output: 20, cached: 0.4 };

const TokensSchema = z.object({ prompt: z.number(), candidates: z.number(), cached: z.number(), thoughts: z.number() });

const GeminiSchema = z.object({
  response: z.string().optional(),
  stats: z.object({ models: z.record(z.string(), z.object({ tokens: TokensSchema })) }).optional(),
  error: z.object({ message: z.string() }).optional(),
});

const CREDIT_EMPTY = /\b402\b|prepay|insufficient (funds|balance)/i;

export function modelCost(model: string, tokens: z.infer<typeof TokensSchema>): number {
  const price = PRICES[model] ?? UNKNOWN_MODEL;
  const fresh = Math.max(0, tokens.prompt - tokens.cached);
  return (fresh * price.input + tokens.cached * price.cached + (tokens.candidates + tokens.thoughts) * price.output) / 1_000_000;
}

type Gemini = z.infer<typeof GeminiSchema>;

function parsed(stdout: string): Gemini | undefined {
  try {
    const result = GeminiSchema.safeParse(JSON.parse(stdout));
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
}

function costOf(result: Gemini | undefined, budgetUsd: number): number {
  if (!result?.stats) return budgetUsd;
  return Object.entries(result.stats.models).reduce((sum, [model, usage]) => sum + modelCost(model, usage.tokens), 0);
}

function labelOf(result: Gemini | undefined, creditEmpty: boolean): string {
  if (creditEmpty) return 'credit empty';
  if (!result) return 'no result';
  return result.error ? 'error' : 'success';
}

function textOf(result: Gemini | undefined, stdout: string): string {
  if (!result) return stdout;
  return result.error?.message ?? result.response ?? '';
}

export function geminiOutcome(stdout: string, budgetUsd: number): Outcome {
  const result = parsed(stdout);
  const creditEmpty = CREDIT_EMPTY.test(result ? (result.error?.message ?? '') : stdout);
  const costUsd = creditEmpty ? 0 : costOf(result, budgetUsd);
  return { costUsd, label: labelOf(result, creditEmpty), creditEmpty, links: prLinks(result?.response ?? ''), text: textOf(result, stdout) };
}
