import { describe, expect, it } from "vitest";
import { alertsIn, failsTheCheck, lineFor } from "./vale-alerts.ts";

const reported = (Severity: string) =>
  alertsIn(JSON.stringify({ ".vale-copy/site.nl.md": [{ Check: "CasperNL.DubbelGraag", Line: 7, Span: [4, 9], Message: "Twee keer 'graag'.", Severity }] }));

describe("what Vale reports about the copy", () => {
  it.each(["warning", "error"])("fails the check on a %s", (severity) => {
    expect(reported(severity).map(failsTheCheck)).toEqual([true]);
  });

  it("leaves a suggestion for the author to weigh", () => {
    expect(reported("suggestion").map(failsTheCheck)).toEqual([false]);
  });

  it("finds nothing in an empty report", () => {
    expect(alertsIn("{}")).toEqual([]);
  });

  it("refuses output that isn't a report", () => {
    expect(() => alertsIn("1 warning in 2 files")).toThrow(SyntaxError);
    expect(() => reported("notice")).toThrow("Invalid option");
  });

  it("points at the place in the copy", () => {
    expect(reported("warning").map(lineFor)).toEqual([".vale-copy/site.nl.md:7:4 warning: Twee keer 'graag'. (CasperNL.DubbelGraag)"]);
  });
});
