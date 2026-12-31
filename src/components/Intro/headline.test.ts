import { expect, test } from "vitest";
import { splitHeadline } from "./headline";

test.each([
  ["I taught **500 students**. Now I build.", { before: "I taught", number: "500", after: "students.", now: "Now I build." }],
  ["Ik gaf **500 leerlingen** les, bouw nu.", { before: "Ik gaf", number: "500", after: "leerlingen les,", now: "bouw nu." }],
])("the headline %s is split around its number", (title, parts) => {
  expect(splitHeadline(title)).toEqual(parts);
});

test.each(["I build software.", "I taught students. Now I build.", "I taught **500 students**"])(
  "a headline without a number and a next step is refused: %s",
  (title) => {
    expect(() => splitHeadline(title)).toThrow(title);
  },
);
