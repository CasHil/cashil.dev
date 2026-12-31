const COUNTED = /^(?<before>.+?) \*\*(?<number>\d+) (?<counted>.+?)\*\*(?<end>.*?[.,]) (?<now>.+)$/;

export function splitHeadline(title: string) {
  const { before, number, counted, end, now } = COUNTED.exec(title)?.groups ?? {};
  if (!before || !number || !counted || !end || !now) {
    throw new Error(`The hero headline has to read "... **<number> <what>**. <what he does now>", not "${title}".`);
  }
  return { before, number, after: `${counted}${end}`, now };
}
