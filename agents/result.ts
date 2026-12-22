import { z } from 'zod';

const ResultSchema = z.object({
  subtype: z.string(),
  is_error: z.boolean(),
  total_cost_usd: z.number().nonnegative(),
  result: z.string().optional(),
});

export interface Outcome {
  costUsd: number;
  label: string;
  creditEmpty: boolean;
  links: string[];
  text: string;
}

const PR_LINK = /https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+/g;
const CREDIT_EMPTY = /credit balance is too low/i;

export function prLinks(text: string): string[] {
  return [...new Set(text.match(PR_LINK) ?? [])];
}

function parsed(stdout: string): z.infer<typeof ResultSchema> | undefined {
  try {
    const result = ResultSchema.safeParse(JSON.parse(stdout));
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
}

export function claudeOutcome(stdout: string, budgetUsd: number): Outcome {
  const result = parsed(stdout);
  const creditEmpty = result ? result.is_error && CREDIT_EMPTY.test(result.result ?? '') : CREDIT_EMPTY.test(stdout);
  if (!result) {
    return { costUsd: creditEmpty ? 0 : budgetUsd, label: creditEmpty ? 'credit empty' : 'no result', creditEmpty, links: [], text: stdout };
  }
  const text = result.result ?? '';
  return {
    costUsd: result.total_cost_usd,
    label: creditEmpty ? 'credit empty' : result.subtype,
    creditEmpty,
    links: prLinks(text),
    text,
  };
}
