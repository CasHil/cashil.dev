export function allStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value) return Object.values(value).flatMap(allStrings);
  return [];
}
