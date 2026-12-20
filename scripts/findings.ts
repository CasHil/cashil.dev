import { z } from "zod";

const finding = z.object({
  filename: z.string(),
  code: z.string(),
  message: z.string(),
  help: z.string().optional(),
  labels: z
    .array(z.object({ span: z.object({ line: z.number(), offset: z.number().optional(), length: z.number().optional() }) }))
    .optional(),
});

export type Finding = z.infer<typeof finding>;

export const oxlintReport = z.object({ diagnostics: z.array(finding) });
