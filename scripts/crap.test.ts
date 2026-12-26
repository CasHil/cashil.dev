import { expect, test } from "vitest";
import { complexityIn } from "./crap.ts";

test.each([
  ["function `App` has a complexity of 12. Maximum allowed is 1.", "App", 12],
  ["async function `load` has a complexity of 3. Maximum allowed is 1.", "load", 3],
  ["private method `p` has a complexity of 2. Maximum allowed is 1.", "p", 2],
  ["constructor `constructor` has a complexity of 2. Maximum allowed is 1.", "constructor", 2],
  ["function has a complexity of 7. Maximum allowed is 1.", "unnamed function", 7],
  ["async function has a complexity of 31. Maximum allowed is 1.", "unnamed function", 31],
  ["class static block has a complexity of 2. Maximum allowed is 1.", "unnamed function", 2],
])("reads the name and the complexity in: %s", (message, name, complexity) => {
  expect(complexityIn(message)).toEqual({ name, complexity });
});

test("stops at a finding it can't read", () => {
  expect(() => complexityIn("`App` is too complex (12)")).toThrow(/new way/);
});
