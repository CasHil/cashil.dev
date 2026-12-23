import { commentsIn, mayStay } from "../.github/actions/no-new-comments/comments.ts";

interface Position {
  line: number;
  column: number;
}

interface RuleContext {
  filename: string;
  sourceCode: { text: string };
  report(problem: { loc: { start: Position; end: Position }; messageId: string }): void;
}

function positionAt(text: string, offset: number): Position {
  const before = text.slice(0, offset).split("\n");
  return { line: before.length, column: before.at(-1)?.length ?? 0 };
}

const noComments = {
  meta: {
    type: "suggestion",
    docs: { description: "Code explains itself through names, types and tests, not comments." },
    messages: {
      comment:
        "No comments. WHY: comments go stale and give an agent a place to justify a shortcut instead of fixing it. FIX: say it in a name (extract a function or constant), a type or a test. Only a comment about something outside this code (a vendor, platform or protocol) may stay, with a link to the docs, issue or RFC that shows it.",
    },
  },
  create(context: RuleContext) {
    return {
      Program() {
        const { filename, sourceCode } = context;
        for (const comment of commentsIn(filename, sourceCode.text)) {
          if (mayStay(filename, comment)) continue;
          const [start, end] = [comment.start, comment.end].map((offset) => positionAt(sourceCode.text, offset));
          if (start && end) context.report({ loc: { start, end }, messageId: "comment" });
        }
      },
    };
  },
};

export default {
  meta: { name: "guardrails" },
  rules: { "no-comments": noComments },
};
