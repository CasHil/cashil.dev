import { allStrings } from "./all-strings";

test("finds every text, however deep it sits in lists and objects", () => {
  const copy = {
    title: "Work",
    roles: [{ name: "Engineer", bullets: ["First", "Second"] }, "Teacher"],
    contact: { button: { label: "Send" } },
  };
  expect(allStrings(copy)).toEqual(["Work", "Engineer", "First", "Second", "Teacher", "Send"]);
});

test("skips what isn't text", () => {
  expect(allStrings({ year: 2026, shown: true, missing: null, later: undefined, text: "Kept" })).toEqual(["Kept"]);
});
