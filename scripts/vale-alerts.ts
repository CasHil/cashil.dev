import { z } from "zod";

const alert = z.object({
  Check: z.string(),
  Line: z.number(),
  Span: z.array(z.number()),
  Message: z.string(),
  Severity: z.enum(["suggestion", "warning", "error"]),
});
const report = z.record(z.string(), z.array(alert));

export type Alert = z.infer<typeof alert> & { file: string };

export const alertsIn = (json: string): Alert[] =>
  Object.entries(report.parse(JSON.parse(json))).flatMap(([file, alerts]) => alerts.map((found) => ({ ...found, file })));

export const failsTheCheck = ({ Severity }: Alert): boolean => Severity !== "suggestion";

export const lineFor = ({ file, Line, Span, Severity, Message, Check }: Alert): string =>
  `${file}:${Line}:${Span[0] ?? 1} ${Severity}: ${Message} (${Check})`;
